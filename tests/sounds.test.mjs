// Tests for sounds.mjs. Run from the skill folder: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marks, soundsMarkdown } from '../sounds.mjs';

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
