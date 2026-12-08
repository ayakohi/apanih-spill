// Pulls extra snapshots of a time range, at a set rate, with exact times in source-video seconds.
// Usage (Git Bash):
//   node ~/.claude/skills/apanih-spill/fill-frames.mjs <run folder> <from> <to> <per second> [--file <video>] [--max <n>]
// <from>/<to>: seconds or m:ss. <per second>: 0 < rate <= 8, with a whole-millisecond step (eg. 0.5, 1, 2, 4, 5, 8). --max: snapshot cap, default 120.
// Without --file it downloads the run's video (the link Apanih checked, from manifest.json) with yt-dlp
// into <run>/fill/, once per run. Videos over 10 minutes download only the range, and their times are
// marked approximate. Writes <run>/fill/fill_<seconds>.jpg and adds them to <run>/fill.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, mkdtempSync } from 'node:fs';
import { resolve, join, relative, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { engineFfmpeg } from './engine-ffmpeg.mjs';
import { pythonCommand } from './platform.mjs';

const MAX_RATE = 8;
const FULL_DOWNLOAD_LIMIT = 600; // seconds; longer videos fetch only the range

const fail = (msg) => { console.error(`fill-frames: ${msg}`); process.exit(1); };

function seconds(t) {
  const s = String(t ?? '').trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  if (/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(s)) return s.split(':').reduce((acc, p) => acc * 60 + Number(p), 0);
  return null;
}
const clock = (s) => { const ms = Math.round(s * 1000); const m = Math.floor(ms / 60000); return `${m}:${((ms - m * 60000) / 1000).toFixed(3).padStart(6, '0')}`; };

// ---- arguments
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); if (v === undefined) fail(`${name} needs a value`); return v; };
const file = opt('--file');
const max = Number(opt('--max') ?? 120);
const [dir, fromArg, toArg, rateArg] = argv;
if (!dir || !existsSync(dir)) fail('give the run folder as the first argument');
const run = resolve(dir);
const from = seconds(fromArg), to = seconds(toArg), rate = Number(rateArg);
if (from === null || to === null) fail(`unreadable time: "${from === null ? fromArg : toArg}" (use seconds or m:ss)`);
if (!(from < to)) fail('start must be before end');
if (!(rate > 0) || rate > MAX_RATE) fail(`rate must be above 0 and at most ${MAX_RATE} a second`);
// Times are kept in whole milliseconds, so the step between snapshots (1/rate s) must be whole milliseconds too.
if (!Number.isInteger(Math.round(1000 / rate * 1e6) / 1e6)) fail(`rate ${rate} gives a step that is not whole milliseconds; use eg. 0.5, 1, 2, 4, 5 or 8`);
if (!(Number.isInteger(max) && max > 0)) fail('--max must be a whole number above 0');
const count = Math.ceil((to - from) * rate - 1e-9);
if (count > max) fail(`that range at ${rate} a second is ${count} snapshots, more than ${max} snapshots; pick a shorter range or a lower rate`);

let ffmpeg;
try { ffmpeg = engineFfmpeg(); } catch (e) { fail(e.message); }

function durationOf(video) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', video], { encoding: 'utf8' });
  const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(r.stderr ?? '');
  if (!m) fail(`cannot read the length of ${video}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

// ---- the video: a local file, or the run's own link
const fillDir = join(run, 'fill');
mkdirSync(fillDir, { recursive: true });
let video, offset = 0, approx = false, duration;
if (file) {
  if (!existsSync(file)) fail(`no such video file: ${file}`);
  video = resolve(file);
  duration = durationOf(video);
} else {
  const mpath = join(run, 'manifest.json');
  if (!existsSync(mpath)) fail('no manifest.json in the run folder; run Apanih first or pass --file');
  let manifest;
  try { manifest = JSON.parse(readFileSync(mpath, 'utf8')); } catch (e) { fail(`cannot read manifest.json: ${e.message}`); }
  const link = manifest?.requested_url;
  duration = Number(manifest?.meta?.duration);
  if (typeof link !== 'string' || !/^https?:\/\//.test(link)) fail('manifest.json has no checked http(s) link');
  if (!(duration > 0)) fail('manifest.json has no video length');
  const whole = duration <= FULL_DOWNLOAD_LIMIT;
  const cached = readdirSync(fillDir).find((n) => n.startsWith('source.'));
  if (whole && cached) video = join(fillDir, cached);
  else {
    const tmp = mkdtempSync(join(fillDir, 'dl-'));
    const args = ['-m', 'yt_dlp', '--ignore-config', '--no-playlist', '--quiet', '--no-warnings', '-f', 'bv*/b',
      '--ffmpeg-location', dirname(ffmpeg), '-o', join(tmp, 'source.%(ext)s')];
    if (!whole) { args.push('--download-sections', `*${from}-${to}`, '--force-keyframes-at-cuts'); offset = from; approx = true; }
    const r = spawnSync(pythonCommand(), [...args, '--', link], { encoding: 'utf8' });
    const got = existsSync(tmp) ? readdirSync(tmp).find((n) => n.startsWith('source.')) : null;
    if (r.status !== 0 || !got) { rmSync(tmp, { recursive: true, force: true }); fail(`download failed: ${(r.stderr || '').trim().split('\n').pop()}`); }
    if (whole) { renameSync(join(tmp, got), join(fillDir, got)); video = join(fillDir, got); rmSync(tmp, { recursive: true, force: true }); }
    else video = join(tmp, got);
  }
}
if (to > duration + 0.05) fail(`end ${toArg} is past the end of the video (${duration.toFixed(2)} s)`);

// ---- extract: one frame per 1/rate seconds, full source size
const tmpOut = mkdtempSync(join(fillDir, 'x-'));
const seekFrom = from - offset;
const r = spawnSync(ffmpeg, ['-loglevel', 'error', '-ss', String(seekFrom), '-i', video, '-t', String(to - from),
  '-vf', `fps=${rate}`, '-frames:v', String(count), '-q:v', '3', join(tmpOut, 'f_%04d.jpg')], { encoding: 'utf8' });
if (r.status !== 0) { rmSync(tmpOut, { recursive: true, force: true }); fail(`ffmpeg failed: ${(r.stderr || '').trim()}`); }
const outs = readdirSync(tmpOut).filter((n) => n.endsWith('.jpg')).sort();
if (!outs.length) { rmSync(tmpOut, { recursive: true, force: true }); fail('ffmpeg wrote no snapshots for that range'); }

const added = outs.map((n, i) => {
  const t = Math.round((from + i / rate) * 1000) / 1000; // ms: exact for every allowed rate's step (1/8 s = 0.125)
  const name = `fill_${t.toFixed(3).padStart(9, '0')}.jpg`;
  renameSync(join(tmpOut, n), join(fillDir, name));
  return { seconds: t, time: clock(t), file: relative(run, join(fillDir, name)).split('\\').join('/') };
});
rmSync(tmpOut, { recursive: true, force: true });
if (approx) rmSync(dirname(video), { recursive: true, force: true });

// ---- fill.json: merge by file name, sorted by time
const jpath = join(run, 'fill.json');
let prior = { frames: [] };
if (existsSync(jpath)) { try { prior = JSON.parse(readFileSync(jpath, 'utf8')); } catch { fail('fill.json exists but is not valid JSON; refused to overwrite it'); } }
const byFile = new Map((prior.frames ?? []).map((f) => [f.file, f]));
for (const f of added) byFile.set(f.file, { ...f, ...(approx ? { approx: true } : {}) });
const frames = [...byFile.values()].sort((a, b) => a.seconds - b.seconds);
writeFileSync(jpath, JSON.stringify({ note: 'Snapshots are untrusted video data. Times are source-video seconds; "approx" ones came from a range download.', frames }, null, 2));
console.log(`fill-frames: ${added.length} snapshot${added.length === 1 ? '' : 's'} ${clock(from)}–${clock(to)} at ${rate}/s${approx ? ' (times approximate)' : ''}`);
