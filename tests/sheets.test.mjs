// Tests for sheets.mjs. Run from the skill folder: node --test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engineFfmpeg } from '../engine-ffmpeg.mjs';

const SCRIPT = fileURLToPath(new URL('../sheets.mjs', import.meta.url));
const FF = engineFfmpeg();
let work;
before(() => { work = mkdtempSync(join(tmpdir(), 'sheets-')); });
after(() => rmSync(work, { recursive: true, force: true }));

const ff = (...a) => execFileSync(FF, ['-loglevel', 'error', '-y', ...a]);
// A run folder with n white 640×360 snapshots listed in fill.json at 0, 1, 2 … seconds.
function runWith(n) {
  const run = mkdtempSync(join(work, 'run-'));
  mkdirSync(join(run, 'fill'));
  const frames = [];
  for (let i = 0; i < n; i++) {
    const file = `fill/fill_${String(i).padStart(5, '0')}.000.jpg`;
    ff('-f', 'lavfi', '-i', 'color=c=white:s=640x360:d=1', '-frames:v', '1', join(run, file));
    frames.push({ seconds: i, time: `0:${String(i).padStart(2, '0')}.000`, file });
  }
  writeFileSync(join(run, 'fill.json'), JSON.stringify({ frames }));
  return run;
}
const sheets = (run, ...a) => spawnSync(process.execPath, [SCRIPT, run, ...a], { encoding: 'utf8' });
const size = (file) => { const m = /, (\d+)x(\d+)/.exec(spawnSync(FF, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr); return [Number(m[1]), Number(m[2])]; };
// RGB around (x, y): a 2×2 crop at even coordinates (jpeg chroma is 2×2), averaged to one pixel.
const pixel = (file, x, y) => [...execFileSync(FF, ['-loglevel', 'error', '-i', file, '-vf', `crop=2:2:${x - (x % 2)}:${y - (y % 2)},scale=1:1:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])];

for (const [n, want] of [[1, 1], [9, 1], [10, 2]]) {
  test(`${n} snapshot${n > 1 ? 's' : ''} make ${want} sheet${want > 1 ? 's' : ''} of 3×3 landscape cells`, () => {
    const run = runWith(n);
    const r = sheets(run, '0', String(n), '--name', 't');
    assert.equal(r.status, 0, r.stderr);
    const j = JSON.parse(readFileSync(join(run, 'sheets.json'), 'utf8'));
    assert.equal(j.sheets.length, want);
    for (const s of j.sheets) assert.deepEqual(size(join(run, s.file)), [1536, 864]);
    assert.equal(j.sheets.flatMap((s) => s.cells).length, n);
  });
}

// Where the picture sits inside a cell: a top strip of 28 px and a left strip of 24 px hold the labels,
// and the picture is fitted (even sizes) and centred in the rest, as sheets.mjs does.
const TOP = 28, LEFT = 24;
function picture(iw, ih, W = 512, H = 288) {
  const PW = W - LEFT, PH = H - TOP, k = Math.min(PW / iw, PH / ih);
  const sw = 2 * Math.floor((iw * k) / 2), sh = 2 * Math.floor((ih * k) / 2);
  return { x: LEFT + Math.floor((PW - sw) / 2), y: TOP + Math.floor((PH - sh) / 2), w: sw, h: sh };
}
const isYellow = ([r, g, b]) => r > 180 && g > 150 && b < 120;
const nearLine = (file, xs, y) => xs.some((x) => isYellow(pixel(file, x, y)));
const around = (v) => [v - 2, v - 1, v, v + 1, v + 2];

test("grid lines sit at the thirds of the picture, and the labels sit in the margin, not on it", () => {
  const run = runWith(1);
  assert.equal(sheets(run, '0', '1', '--name', 'g').status, 0);
  const file = join(run, JSON.parse(readFileSync(join(run, 'sheets.json'), 'utf8')).sheets[0].file);
  const p = picture(640, 360);
  const midY = p.y + Math.round(p.h / 2) + 10;
  assert.ok(nearLine(file, around(p.x + Math.round(p.w / 3)), midY), 'vertical line at one third');
  assert.ok(nearLine(file, around(p.x + Math.round((2 * p.w) / 3)), midY), 'vertical line at two thirds');
  assert.ok(around(p.y + Math.round(p.h / 3)).some((y) => isYellow(pixel(file, p.x + 60, y))), 'horizontal line at one third');
  for (const [x, y] of [[p.x + 8, p.y + 8], [p.x + 20, p.y + 14], [p.x + 60, p.y + 40]]) {
    const [r, g, b] = pixel(file, x, y);
    assert.ok(r > 200 && g > 200 && b > 200, `the picture's top-left stays white at ${x},${y} (no label on it), got ${r},${g},${b}`);
  }
  for (const [x, y] of [[300, 2], [2, p.y + 100], [LEFT - 2, 2]]) {
    const [r, g, b] = pixel(file, x, y);
    assert.ok(r < 60 && g < 60 && b < 60, `the margin at ${x},${y} is dark, got ${r},${g},${b}`);
  }
  const bright = (x0, x1, y0, y1) => { for (let x = x0; x <= x1; x += 2) for (let y = y0; y <= y1; y += 2) if (Math.max(...pixel(file, x, y)) > 150) return true; return false; };
  assert.ok(bright(2, 90, 6, 22), 'the time is drawn in the top strip');
  assert.ok(bright(4, 20, p.y + 30, p.y + 56), 'row 1 is named in the left strip');
});

test('on a 4:3 snapshot the grid follows the picture, not the letterbox', () => {
  const run = mkdtempSync(join(work, 'run-'));
  mkdirSync(join(run, 'fill'));
  ff('-f', 'lavfi', '-i', 'color=c=white:s=640x480:d=1', '-frames:v', '1', join(run, 'fill', 'f.jpg'));
  writeFileSync(join(run, 'fill.json'), JSON.stringify({ frames: [{ seconds: 0, file: 'fill/f.jpg' }] }));
  assert.equal(sheets(run, '0', '0', '--name', 'q').status, 0);
  const file = join(run, 'sheets', 'q_01.jpg');
  const p = picture(640, 480);
  const y = p.y + 150;
  assert.ok(nearLine(file, around(p.x + Math.round(p.w / 3)), y), 'line at one third of the picture');
  assert.ok(nearLine(file, around(p.x + Math.round((2 * p.w) / 3)), y), 'line at two thirds of the picture');
  assert.ok(!nearLine(file, around(Math.round(512 / 3)), y), 'no line at one third of the whole cell');
});

test('a zoom of B2 cuts the centre third at full size', () => {
  const run = mkdtempSync(join(work, 'run-'));
  ff('-f', 'lavfi', '-i', 'color=c=white:s=600x600:d=1', '-vf', 'drawbox=x=200:y=200:w=200:h=200:c=red:t=fill', '-frames:v', '1', join(run, 'f.jpg'));
  const r = sheets(run, '--zoom', 'f.jpg', 'B2');
  assert.equal(r.status, 0, r.stderr);
  const out = join(run, 'sheets', 'zoom_f_B2.jpg');
  assert.ok(existsSync(out));
  assert.deepEqual(size(out), [200, 200]);
  const [rr, g, b] = pixel(out, 100, 100);
  assert.ok(rr > 200 && g < 60 && b < 60, `centre is red, got ${rr},${g},${b}`);
});

test('a bad cell name fails loudly', () => {
  const run = runWith(1);
  const r = sheets(run, '--zoom', 'fill/fill_00000.000.jpg', 'D4');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /cell/);
});

test('a zoom outside the run folder is refused', () => {
  const run = runWith(1);
  const r = sheets(run, '--zoom', '../elsewhere.jpg', 'A1');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /outside the run folder/);
});

test('a range with no snapshots fails loudly', () => {
  const run = runWith(2);
  const r = sheets(run, '5', '9');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /no snapshots/);
});

test('without labels (no drawtext), sheets still draw the grid and sheets.json keeps every time and position', () => {
  const run = runWith(10);
  const r = spawnSync(process.execPath, [SCRIPT, run, '0', '10', '--name', 'n'], { encoding: 'utf8', env: { ...process.env, APANIH_NO_LABELS: '1' } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /no labels/);
  const j = JSON.parse(readFileSync(join(run, 'sheets.json'), 'utf8'));
  assert.equal(j.sheets.length, 2);
  for (const s of j.sheets) assert.match(s.labels, /^no labels/);
  const cells = j.sheets.flatMap((s) => s.cells);
  assert.deepEqual(cells.map((c) => c.time), Array.from({ length: 10 }, (_, i) => `0:${String(i).padStart(2, '0')}.000`));
  assert.equal(cells[4].position, 'cell 5 (row 2, column 2)');
  const file = join(run, j.sheets[0].file);
  const p = picture(640, 360);
  assert.ok(nearLine(file, around(p.x + Math.round(p.w / 3)), p.y + 150), 'the grid is still drawn');
});
