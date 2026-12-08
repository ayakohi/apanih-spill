// Tests for engine-ffmpeg.mjs. Run from the skill folder: node --test
// A fake ffmpeg script cannot be spawned on Windows without a shell, so these hand the finder a list of
// candidates and a fake filter probe instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engineFfmpeg, ffmpegFilters } from '../engine-ffmpeg.mjs';

const probeFrom = (table) => (bin) => (bin in table ? new Set(table[bin]) : null); // null = does not run

test('a candidate without drawtext is skipped for one with it', () => {
  const probe = probeFrom({ 'engine-ffmpeg': ['scale', 'drawgrid'], 'path-ffmpeg': ['scale', 'drawgrid', 'drawtext'] });
  assert.equal(engineFfmpeg({ filters: ['drawtext'], candidates: ['engine-ffmpeg', 'path-ffmpeg'], probe }), 'path-ffmpeg');
});

test('when no candidate has every filter, the first one that runs is used', () => {
  const probe = probeFrom({ 'b': ['scale'], 'c': ['scale'] });
  assert.equal(engineFfmpeg({ filters: ['drawtext'], candidates: ['a-broken', 'b', 'c'], probe }), 'b');
});

test('no filters asked: the first candidate that runs', () => {
  const probe = probeFrom({ 'b': [] });
  assert.equal(engineFfmpeg({ candidates: ['a-broken', 'b'], probe }), 'b');
});

test('no candidate runs: fails loudly', () => {
  assert.throws(() => engineFfmpeg({ filters: ['drawtext'], candidates: ['x'], probe: () => null }), /no ffmpeg found/);
});

test("the real ffmpeg here lists its filters, and the finder's pick has drawgrid", () => {
  const f = ffmpegFilters(engineFfmpeg({ filters: ['drawtext'] }));
  assert.ok(f && f.has('drawgrid') && f.has('scale') && f.has('pad'), 'reads flags like "T.C" and "..."');
});
