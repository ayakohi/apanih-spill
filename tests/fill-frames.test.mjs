// Tests for fill-frames.mjs. Run from the skill folder: node --test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engineFfmpeg } from '../engine-ffmpeg.mjs';

const SCRIPT = fileURLToPath(new URL('../fill-frames.mjs', import.meta.url));
const FF = engineFfmpeg();
let work, clip;

// An 8 s clip whose green channel steps up every second: green = 30 × whole second.
before(() => {
  work = mkdtempSync(join(tmpdir(), 'fill-'));
  clip = join(work, 'steps.mp4');
  execFileSync(FF, ['-loglevel', 'error', '-f', 'lavfi', '-i', "nullsrc=s=64x64:r=30:d=8,geq=r=0:g='30*floor(T)':b=0",
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-qp', '0', clip]);
});
after(() => rmSync(work, { recursive: true, force: true }));

const freshRun = () => { const d = mkdtempSync(join(work, 'run-')); return d; };
const fill = (run, ...args) => spawnSync(process.execPath, [SCRIPT, run, ...args], { encoding: 'utf8' });
const green = (file) => execFileSync(FF, ['-loglevel', 'error', '-i', file, '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])[1];

test('a 3–6 s fill at 2 a second gives six snapshots at exact source times', () => {
  const run = freshRun();
  const r = fill(run, '3', '6', '2', '--file', clip);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(readFileSync(join(run, 'fill.json'), 'utf8'));
  assert.deepEqual(j.frames.map((f) => f.seconds), [3, 3.5, 4, 4.5, 5, 5.5]);
  for (const f of j.frames) {
    assert.ok(existsSync(join(run, f.file)), f.file);
    const want = 30 * Math.floor(f.seconds);
    assert.ok(Math.abs(green(join(run, f.file)) - want) <= 8, `${f.file}: green ${green(join(run, f.file))}, want ${want}`);
  }
});

test('times accept m:ss and a second fill adds to fill.json', () => {
  const run = freshRun();
  assert.equal(fill(run, '0:01', '0:02', '1', '--file', clip).status, 0);
  assert.equal(fill(run, '0:06', '0:07', '1', '--file', clip).status, 0);
  const j = JSON.parse(readFileSync(join(run, 'fill.json'), 'utf8'));
  assert.deepEqual(j.frames.map((f) => f.seconds), [1, 6]);
});

for (const [why, args, msg] of [
  ['an end past the video', ['5', '9', '1'], /past the end/],
  ['a start after the end', ['5', '4', '1'], /start must be before/],
  ['a rate above 8 a second', ['1', '2', '9'], /at most 8/],
  ['more than 120 snapshots', ['0', '8', '8', '--file'], null],
  ['a rate whose step is not whole milliseconds', ['1', '2', '3'], /not whole milliseconds/],
  ['an unreadable time', ['abc', '2', '1'], /unreadable time/],
]) {
  test(`refuses ${why}`, () => {
    const run = freshRun();
    const r = why.startsWith('more than') ? fill(run, '0', '8', '8', '--file', clip, '--max', '20') : fill(run, ...args, '--file', clip);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, msg ?? /more than 20 snapshots/);
  });
}

test('the default cap refuses more than 120 snapshots', () => {
  const r = fill(freshRun(), '0', '20', '8', '--file', clip);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /160 snapshots, more than 120/);
});

test('an 8-a-second fill keeps millisecond times', () => {
  const run = freshRun();
  assert.equal(fill(run, '1', '1.5', '8', '--file', clip).status, 0);
  const j = JSON.parse(readFileSync(join(run, 'fill.json'), 'utf8'));
  assert.deepEqual(j.frames.map((f) => f.seconds), [1, 1.125, 1.25, 1.375]);
  assert.ok(j.frames.every((f) => existsSync(join(run, f.file))));
});

test('without --file, a run with no manifest fails loudly', () => {
  const run = freshRun();
  const r = fill(run, '1', '2', '1');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /manifest\.json/);
});
