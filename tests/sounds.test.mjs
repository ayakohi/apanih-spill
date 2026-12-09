// Tests for sounds.mjs. Run from the skill folder: node --test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { marks, soundsMarkdown } from '../sounds.mjs';
import { engineFfmpeg } from '../engine-ffmpeg.mjs';

// One fake YAMNet frame: start time, loudness, and its top scores as [label, score] pairs.
const frame = (t, scores, db = -20) => ({ t, db, scores });
const HOP = 0.48;
const run = (frames) => marks({ hop: HOP, window: 0.96, frames });
const lines = (frames) => soundsMarkdown(run(frames)).split(/\r?\n/).filter((l) => l.startsWith('- '));

test("Olive's 0:11: Dog and Bark together read as a bark", () => {
  const r = run([frame(11, [['Dog', 0.66], ['Bark', 0.56], ['Animal', 0.5]])]);
  assert.equal(r.events.length, 1);
  assert.equal(r.events[0].words, 'sounds like a bark');
});

test('a room label alone gives nothing', () => {
  const r = run([frame(3, [['Inside, small room', 0.9], ['Silence', 0.4]])]);
  assert.deepEqual(r.events, []);
  assert.deepEqual(r.background, []);
});

test('a frame under -40 dB gives nothing', () => {
  const r = run([frame(3, [['Bark', 0.9]], -45)]);
  assert.deepEqual(r.events, []);
});

test('a score under 0.3 gives nothing', () => {
  const r = run([frame(3, [['Bark', 0.29]])]);
  assert.deepEqual(r.events, []);
});

test('25 s of loud music is one background stretch', () => {
  const frames = Array.from({ length: Math.round(25 / HOP) }, (_, i) => frame(i * HOP, [['Music', 0.8 + (i % 3) * 0.05]]));
  const r = run(frames);
  assert.equal(r.background.length, 1);
  assert.equal(r.background[0].what, 'music');
  assert.equal(r.background[0].level, 'loud');
  assert.equal(r.background[0].from, 0);
  assert.deepEqual(r.events, []);
});

test('soft music is marked soft', () => {
  const frames = Array.from({ length: 10 }, (_, i) => frame(i * HOP, [['Music', 0.4]]));
  assert.equal(run(frames).background[0].level, 'soft');
});

test("Olive's 0:14: a strong cough names the bark as runner-up", () => {
  const r = run([frame(14.4, [['Cough', 0.97], ['Dog', 0.44]])]);
  assert.equal(r.events[0].words, 'sounds like a cough, or a bark');
});

test('a meow is named as runner-up to a bark; a second dog label is not', () => {
  const r = run([frame(3, [['Bark', 0.7], ['Canidae, dogs, wolves', 0.5], ['Meow', 0.4], ['Animal', 0.8]])]);
  assert.equal(r.events[0].words, 'sounds like a bark, or a meow');
});

test('a weak second guess from another family is not named', () => {
  const r = run([frame(5, [['Laughter', 0.81], ['Speech', 0.2]])]);
  assert.equal(r.events[0].words, 'sounds like laughter');
});

test('touching frames of one sound merge into one event', () => {
  const r = run([frame(8.64, [['Laughter', 0.7]]), frame(9.12, [['Laughter', 0.81]]), frame(9.6, [['Giggle', 0.5]])]);
  assert.equal(r.events.length, 1);
  assert.equal(r.events[0].from, 8.64);
  assert.ok(Math.abs(r.events[0].to - (9.6 + 0.96)) < 1e-9);
});

test('a short music burst is an event, not a background stretch', () => {
  const r = run([frame(26, [['Music', 0.6]])]);
  assert.deepEqual(r.background, []);
  assert.equal(r.events[0].words, 'sounds like music');
});

test('sounds.md lists events and background with times', () => {
  const frames = [
    ...Array.from({ length: 20 }, (_, i) => frame(7 + i * HOP, [['Music', 0.9]])),
    frame(11, [['Dog', 0.66], ['Bark', 0.56]]),
  ];
  const out = lines(frames);
  assert.ok(out.some((l) => /^- 0:07–0:1\d · background · music, loud$/.test(l)), out.join('\n'));
  assert.ok(out.includes('- 0:11.0 · sounds like a bark'), out.join('\n'));
});

// ---- the real run (sounds.mjs as a command)

const SCRIPT = fileURLToPath(new URL('../sounds.mjs', import.meta.url));
// The pinned model, when this machine has it: APANIH_EARS_MODEL, else ~/.apanih/models/yamnet.onnx.
const MODEL = [process.env.APANIH_EARS_MODEL, join(homedir(), '.apanih', 'models', 'yamnet.onnx')].find((m) => m && existsSync(m));
let work, tone;

// A 3 s, 1 kHz sine tone: YAMNet hears it as "Beep, bleep" (0.90; "Sine wave" only 0.07).
before(() => {
  work = mkdtempSync(join(tmpdir(), 'ears-'));
  tone = join(work, 'tone.wav');
  execFileSync(engineFfmpeg(), ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=3', tone]);
});
after(() => rmSync(work, { recursive: true, force: true }));

const ears = (env, ...args) => {
  const run = mkdtempSync(join(work, 'run-'));
  const r = spawnSync(process.execPath, [SCRIPT, run, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  const md = existsSync(join(run, 'sounds.md')) ? readFileSync(join(run, 'sounds.md'), 'utf8') : '';
  return { ...r, md };
};

test('a 3 s tone gives a beep mark', (t) => {
  if (!MODEL) return t.skip('model absent: set APANIH_EARS_MODEL or put yamnet.onnx in ~/.apanih/models');
  const r = ears({ APANIH_EARS_MODEL: MODEL }, '--audio', tone);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.md, /^- 0:00\.0–0:0\d\.\d · sounds like a beep\r?$/m, r.md);
});

test('a missing model skips the ears and exits 0', () => {
  const r = ears({ APANIH_EARS_MODEL: join(work, 'nowhere', 'yamnet.onnx') }, '--audio', tone);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.md, /^ears skipped: .*no model/m, r.md);
});

test('a model with the wrong sha256 is refused', () => {
  const fake = join(work, 'fake', 'yamnet.onnx');
  mkdirSync(join(work, 'fake'));
  writeFileSync(fake, 'not the model');
  writeFileSync(join(work, 'fake', 'yamnet_class_map.csv'), 'index,mid,display_name\n');
  const r = ears({ APANIH_EARS_MODEL: fake }, '--audio', tone);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.md, /^ears skipped: .*sha256/m, r.md);
});

test('an unreadable audio file skips the ears and exits 0', (t) => {
  if (!MODEL) return t.skip('model absent');
  const bad = join(work, 'bad.mp4');
  writeFileSync(bad, 'not a video');
  const r = ears({ APANIH_EARS_MODEL: MODEL }, '--audio', bad);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.md, /^ears skipped: /m, r.md);
});
