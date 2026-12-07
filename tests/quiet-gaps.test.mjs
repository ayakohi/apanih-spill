// Tests for quiet-gaps.mjs. Run from the skill folder: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../quiet-gaps.mjs', import.meta.url));
const FIXTURE = fileURLToPath(new URL('./fixtures/spoken/analyzer.json', import.meta.url));

// Builds a run folder like the engine leaves it, runs the script, returns quiet.md's stretch lines.
function run({ transcript, frames = [], duration, verdict = 'speech', framePaths }) {
  const dir = mkdtempSync(join(tmpdir(), 'quiet-'));
  try {
    mkdirSync(join(dir, 'frames'));
    const fr = frames.map(([time, name]) => ({ time, filePath: framePaths?.[name] ?? join(dir, 'frames', name) }));
    writeFileSync(join(dir, 'analyzer.json'), JSON.stringify({ metadata: { duration }, transcript, frames: fr }));
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ transcript_check: { verdict } }));
    const r = spawnSync(process.execPath, [SCRIPT, dir], { encoding: 'utf8' });
    if (r.status !== 0) return { status: r.status, err: r.stderr };
    const md = readFileSync(join(dir, 'quiet.md'), 'utf8');
    return { status: 0, md, lines: md.split('\n').filter((l) => l.startsWith('- ')) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const say = (time, words) => ({ time, text: Array(words).fill('word').join(' ') });

test('a middle gap lists the snapshots inside it', () => {
  // 0:00 line of 5 words ends ~0:02; next speech at 0:10 -> quiet 0:02–0:10.
  const r = run({ duration: 12, transcript: [say('0:00', 5), say('0:10', 5)],
    frames: [['0:01', 'a.jpg'], ['0:04', 'b.jpg'], ['0:08', 'c.jpg'], ['0:11', 'd.jpg']] });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(r.lines, ['- 0:02–0:10 · quiet · 2 snapshots: frames/b.jpg (0:04), frames/c.jpg (0:08) · sparse']);
});

test('a quiet stretch with no snapshot says so', () => {
  const r = run({ duration: 30, transcript: [say('0:00', 5), say('0:20', 5)], frames: [['0:01', 'a.jpg']] });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(r.lines, ['- 0:02–0:20 · quiet · no snapshot taken here · sparse', '- 0:22–0:30 · quiet · no snapshot taken here · sparse']);
});

test('no speech makes the whole video one quiet stretch', () => {
  const r = run({ duration: 9, transcript: [], frames: [['0:00', 'a.jpg'], ['0:05', 'b.jpg']] });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(r.lines, ['- 0:00–0:09 · quiet · 2 snapshots: frames/a.jpg (0:00), frames/b.jpg (0:05) · sparse']);
});

test('a transcript judged junk counts as no speech', () => {
  const r = run({ duration: 9, verdict: 'junk', transcript: [say('0:00', 40)], frames: [['0:03', 'a.jpg']] });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(r.lines, ['- 0:00–0:09 · quiet · 1 snapshot: frames/a.jpg (0:03) · sparse']);
});

test('a gap under 4 seconds is ignored', () => {
  const r = run({ duration: 8, transcript: [say('0:00', 5), say('0:05', 5)], frames: [['0:03', 'a.jpg']] });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(r.lines, []);
  assert.match(r.md, /No quiet stretch of 4 s or more\./);
});

test('a snapshot path outside the run folder is refused', () => {
  const r = run({ duration: 10, transcript: [], frames: [['0:02', 'x.jpg']], framePaths: { 'x.jpg': join(tmpdir(), 'elsewhere', 'x.jpg') } });
  assert.notEqual(r.status, 0);
  assert.match(r.err, /outside the run folder/);
});

test('missing duration fails loudly', () => {
  const r = run({ duration: undefined, transcript: [] });
  assert.notEqual(r.status, 0);
  assert.match(r.err, /duration/);
});

test('more than 12 snapshots are thinned evenly, first and last kept', () => {
  const frames = Array.from({ length: 30 }, (_, i) => [`0:${String(i).padStart(2, '0')}`, `f${i}.jpg`]);
  const r = run({ duration: 30, transcript: [], frames });
  assert.equal(r.status, 0, r.err);
  const names = [...r.lines[0].matchAll(/frames\/(f\d+)\.jpg/g)].map((m) => m[1]);
  assert.equal(names.length, 12);
  assert.equal(names[0], 'f0');
  assert.equal(names.at(-1), 'f29');
});

test('the real engine fixture has the fields the script reads', () => {
  const a = JSON.parse(readFileSync(FIXTURE, 'utf8'));
  assert.equal(typeof a.metadata.duration, 'number');
  assert.ok(Array.isArray(a.transcript) && typeof a.transcript[0].time === 'string' && typeof a.transcript[0].text === 'string');
  assert.ok(Array.isArray(a.frames));
});

test('quiet.md warns that snapshots are untrusted and line ends are estimates', () => {
  const r = run({ duration: 9, transcript: [], frames: [] });
  assert.equal(r.status, 0, r.err);
  assert.match(r.md, /untrusted/i);
  assert.match(r.md, /estimate/i);
});

test('an unreadable transcript time fails loudly', () => {
  const r = run({ duration: 10, transcript: [{ time: 'bad', text: 'hello' }] });
  assert.notEqual(r.status, 0);
  assert.match(r.err, /transcript line/);
});

test('a missing or unknown verdict fails loudly', () => {
  const r = run({ duration: 10, transcript: [], verdict: 'maybe' });
  assert.notEqual(r.status, 0);
  assert.match(r.err, /verdict/);
});

test('a stretch with at least one snapshot per 3 s is not sparse', () => {
  const r = run({ duration: 6, transcript: [], frames: [['0:00', 'a.jpg'], ['0:02', 'b.jpg'], ['0:04', 'c.jpg']] });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(r.lines, ['- 0:00–0:06 · quiet · 3 snapshots: frames/a.jpg (0:00), frames/b.jpg (0:02), frames/c.jpg (0:04)']);
});

test('stretch edges are whole seconds inside the stretch', () => {
  // 7 words end at 0:02.8; the video ends at 0:14.6: the stretch shows as 0:03–0:14.
  const r = run({ duration: 14.6, transcript: [say('0:00', 7)], frames: [] });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(r.lines, ['- 0:03–0:14 · quiet · no snapshot taken here · sparse']);
});
