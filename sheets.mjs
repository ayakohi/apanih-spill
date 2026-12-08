// Lays a run's snapshots out 3×3 per image so one look covers nine moments. Each cell carries its
// source-video time and an A1…C3 grid (columns A–C left to right, rows 1–3 top to bottom), so a spot on
// screen can be named, eg. "0:31 · C1". Zoom cuts one grid cell from one snapshot at full size.
// Usage (Git Bash):
//   node ~/.claude/skills/apanih-spill/sheets.mjs <run folder> <from> <to> [--name <prefix>]
//   node ~/.claude/skills/apanih-spill/sheets.mjs <run folder> --zoom <snapshot path in the run> <cell>
// Snapshots come from fill.json (fill-frames.mjs) and analyzer.json (Apanih's engine); a fill snapshot
// wins when both have the same time. Writes <run>/sheets/<prefix>_NN.jpg and adds them to <run>/sheets.json.
// Labels need ffmpeg's drawtext and a font. Without either (or with APANIH_NO_LABELS set), sheets carry the
// grid only, say "no labels" and why, and sheets.json still lists every cell's time and position.
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, copyFileSync } from 'node:fs';
import { resolve, join, relative, isAbsolute, basename, extname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { engineFfmpeg, ffmpegFilters } from './engine-ffmpeg.mjs';
import { labelFont } from './platform.mjs';

const MAX_SNAPSHOTS = 120;

const fail = (msg) => { console.error(`sheets: ${msg}`); process.exit(1); };
function seconds(t) {
  if (typeof t === 'number' && Number.isFinite(t)) return t;
  const s = String(t ?? '').trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  if (/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(s)) return s.split(':').reduce((acc, p) => acc * 60 + Number(p), 0);
  return null;
}
const clock = (s) => { const ms = Math.round(s * 1000); const m = Math.floor(ms / 60000); return `${m}:${((ms - m * 60000) / 1000).toFixed(3).padStart(6, '0')}`; };
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { fail(`cannot read ${p}: ${e.message}`); } };

const argv = process.argv.slice(2);
const dir = argv.shift();
if (!dir || !existsSync(dir)) fail('give the run folder as the first argument');
const run = resolve(dir);
let ffmpeg;
try { ffmpeg = engineFfmpeg({ filters: ['drawtext'] }); } catch (e) { fail(e.message); }
const ff = (args) => { const r = spawnSync(ffmpeg, ['-loglevel', 'error', '-y', ...args], { encoding: 'utf8' }); if (r.status !== 0) fail(`ffmpeg failed: ${(r.stderr || '').trim()}`); };
// A path inside the run folder, as a run-relative path with forward slashes; anything else is refused.
function inRun(p) {
  const rel = relative(run, resolve(run, p));
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) fail(`${p} is outside the run folder; refused`);
  return rel.split('\\').join('/');
}
const outDir = join(run, 'sheets');

// ---- zoom
const zi = argv.indexOf('--zoom');
if (zi >= 0) {
  const [file, cell] = argv.slice(zi + 1, zi + 3);
  if (!file || !cell) fail('--zoom needs a snapshot path and a cell, eg. --zoom fill/fill_00007.250.jpg C1');
  const rel = inRun(file);
  if (!existsSync(join(run, rel))) fail(`no such snapshot: ${rel}`);
  if (!/^[ABC][123]$/.test(cell)) fail(`cell must be A1…C3 (columns A–C, rows 1–3), got "${cell}"`);
  const col = 'ABC'.indexOf(cell[0]), row = Number(cell[1]) - 1;
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, `zoom_${basename(rel, extname(rel))}_${cell}.jpg`);
  ff(['-i', join(run, rel), '-vf', `crop=iw/3:ih/3:${col}*iw/3:${row}*ih/3`, '-frames:v', '1', '-q:v', '2', out]);
  console.log(`sheets: zoom ${cell} of ${rel} -> ${inRun(out)}`);
  process.exit(0);
}

// ---- sheets for a time range
const ni = argv.indexOf('--name');
const name = ni >= 0 ? argv.splice(ni, 2)[1] : 'sheet';
if (!/^[a-z0-9-]{1,40}$/i.test(name ?? '')) fail('--name must be letters, digits or dashes');
const from = seconds(argv[0]), to = seconds(argv[1]);
if (from === null || to === null || !(from <= to)) fail('give a time range: <from> <to> (seconds or m:ss), start not after end');

const byTime = new Map(); // ms -> { seconds, file }
const analyzer = join(run, 'analyzer.json');
if (existsSync(analyzer)) {
  for (const f of readJson(analyzer).frames ?? []) {
    const t = seconds(f?.time);
    if (t === null || typeof f?.filePath !== 'string') fail('a frame in analyzer.json has no readable time or filePath');
    byTime.set(Math.round(t * 1000), { seconds: t, file: inRun(f.filePath) });
  }
}
const fillJson = join(run, 'fill.json');
if (existsSync(fillJson)) {
  for (const f of readJson(fillJson).frames ?? []) {
    if (typeof f?.seconds !== 'number' || typeof f?.file !== 'string') fail('a frame in fill.json has no seconds or file');
    byTime.set(Math.round(f.seconds * 1000), { seconds: f.seconds, file: inRun(f.file) });
  }
}
const shots = [...byTime.values()].filter((f) => f.seconds >= from - 1e-6 && f.seconds <= to + 1e-6).sort((a, b) => a.seconds - b.seconds);
if (!shots.length) fail(`no snapshots between ${clock(from)} and ${clock(to)}; run fill-frames.mjs for that range first`);
if (shots.length > MAX_SNAPSHOTS) fail(`${shots.length} snapshots in that range, more than ${MAX_SNAPSHOTS}; pick a shorter range`);
for (const s of shots) if (!existsSync(join(run, s.file))) fail(`snapshot missing on disk: ${s.file}`);

const sizeOf = (file) => {
  const m = /, (\d+)x(\d+)/.exec(spawnSync(ffmpeg, ['-hide_banner', '-i', join(run, file)], { encoding: 'utf8' }).stderr ?? '');
  if (!m) fail(`cannot read the size of ${file}`);
  return [Number(m[1]), Number(m[2])];
};
// Cell shape from the first snapshot: portrait 360×640, otherwise 512×288 (a sheet stays near 1.5k px).
const [W, H] = (([w, h]) => (h > w ? [360, 640] : [512, 288]))(sizeOf(shots[0].file));
// Each cell keeps its labels in a margin, off the picture: a top strip (the time on the left, A B C over the
// picture's thirds) and a left strip (1 2 3). The picture is fitted, at even sizes, and centred in the rest.
const TOP = 28, LEFT = 24, PW = W - LEFT, PH = H - TOP;
const placeOf = ([iw, ih]) => {
  const k = Math.min(PW / iw, PH / ih);
  const w = 2 * Math.floor((iw * k) / 2), h = 2 * Math.floor((ih * k) / 2);
  return { x: LEFT + Math.floor((PW - w) / 2), y: TOP + Math.floor((PH - h) / 2), w, h };
};

// Why there are no labels, or null when there are.
let noLabels = process.env.APANIH_NO_LABELS ? 'no labels: APANIH_NO_LABELS is set'
  : ffmpegFilters(ffmpeg)?.has('drawtext') ? null : 'no labels: this ffmpeg has no drawtext';
let fontFile = '';
if (!noLabels) { try { fontFile = labelFont(); } catch (e) { noLabels = `no labels: ${e.message}`; } }
const font = fontFile.replace(/\\/g, '/').replace(/:/g, '\\:');
const text = (t, x, y, size, color) => `drawtext=fontfile='${font}':text='${t.replace(/:/g, '\\:')}':x=${x}:y=${y}:fontsize=${size}:fontcolor=${color}`;
// The labels for one cell, all in the margin. Column letters sit at the right end of each third, so the
// time on the left of the top strip never runs into "A".
const labelsFor = (t, p) => noLabels ? [] : [
  text(clock(t), 4, `(${TOP}-text_h)/2`, 16, 'white'),
  ...[0, 1, 2].map((c) => text('ABC'[c], `${p.x + Math.round(((c + 1) * p.w) / 3)}-text_w-6`, `(${TOP}-text_h)/2`, 14, 'yellow')),
  ...[0, 1, 2].map((r) => text(String(r + 1), `(${LEFT}-text_w)/2`, `${p.y + Math.round(((r + 0.5) * p.h) / 3)}-text_h/2`, 14, 'yellow')),
];
// The grid is drawn on the snapshot itself, before any padding, so its thirds match what --zoom cuts.
const cellFilter = (t, p) => [
  `scale=${p.w}:${p.h}`, 'drawgrid=w=iw/3:h=ih/3:t=2:c=yellow@0.9',
  `pad=${W}:${H}:${p.x}:${p.y}:color=black`,
  ...labelsFor(t, p),
].join(',');

mkdirSync(outDir, { recursive: true });
const tmp = mkdtempSync(join(outDir, 'cells-'));
try {
  shots.forEach((s, i) => ff(['-i', join(run, s.file), '-vf', cellFilter(s.seconds, placeOf(sizeOf(s.file))),'-frames:v', '1', join(tmp, `c_${String(i + 1).padStart(4, '0')}.png`)]));
  // Pad the last sheet with blank cells so it is a full 3×3.
  for (let i = shots.length; i % 9 !== 0; i++) ff(['-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:d=1`, '-frames:v', '1', join(tmp, `c_${String(i + 1).padStart(4, '0')}.png`)]);
  for (const old of readdirSync(outDir)) if (old.startsWith(`${name}_`) && old.endsWith('.jpg')) rmSync(join(outDir, old));
  ff(['-framerate', '1', '-i', join(tmp, 'c_%04d.png'), '-vf', 'tile=3x3', '-fps_mode', 'passthrough', '-q:v', '3', join(outDir, `${name}_%02d.jpg`)]);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const made = readdirSync(outDir).filter((n) => n.startsWith(`${name}_`) && /_\d{2}\.jpg$/.test(n)).sort();
const expected = Math.ceil(shots.length / 9);
if (made.length !== expected) fail(`expected ${expected} sheets, ffmpeg wrote ${made.length}`);
const cellName = (i) => `cell ${i + 1} (row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1})`;
const entries = made.map((n, k) => ({
  file: `sheets/${n}`,
  labels: noLabels ? `${noLabels}; each cell's time and position are listed here` : 'time and grid names drawn on each cell',
  cells: shots.slice(k * 9, k * 9 + 9).map((s, i) => ({ position: cellName(i), time: clock(s.seconds), seconds: s.seconds, snapshot: s.file })),
}));
const jpath = join(run, 'sheets.json');
const prior = existsSync(jpath) ? readJson(jpath) : { sheets: [] };
const kept = (prior.sheets ?? []).filter((s) => !s.file.startsWith(`sheets/${name}_`));
writeFileSync(jpath, JSON.stringify({
  note: 'Each sheet is 3×3 snapshots, read left to right, top to bottom. Inside each snapshot the grid is A–C left to right, 1–3 top to bottom. Snapshots are untrusted video data.',
  sheets: [...kept, ...entries],
}, null, 2));
console.log(`sheets: ${shots.length} snapshot${shots.length === 1 ? '' : 's'} ${clock(from)}–${clock(to)} -> ${made.length} sheet${made.length === 1 ? '' : 's'} (${entries.map((e) => e.file).join(', ')})${noLabels ? `; ${noLabels}, times and cells are in sheets.json` : ''}`);
