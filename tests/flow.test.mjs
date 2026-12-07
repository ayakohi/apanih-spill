// End-to-end: quiet-gaps -> fill-frames --file -> sheets on a generated silent clip. Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engineFfmpeg } from '../engine-ffmpeg.mjs';

const here = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
const node = (script, ...args) => spawnSync(process.execPath, [here(script), ...args], { encoding: 'utf8' });

test('a sparse silent stretch is filled and sheeted end to end', () => {
  const run = mkdtempSync(join(tmpdir(), 'flow-'));
  try {
    const FF = engineFfmpeg();
    const clip = join(run, 'clip.mp4');
    execFileSync(FF, ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=s=320x180:r=30:d=8', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', clip]);
    mkdirSync(join(run, 'frames'));
    execFileSync(FF, ['-loglevel', 'error', '-i', clip, '-frames:v', '1', join(run, 'frames', 'e0.jpg')]);
    // What Apanih leaves after a silent clip: one engine snapshot at 0:00, no speech.
    writeFileSync(join(run, 'analyzer.json'), JSON.stringify({ metadata: { duration: 8 }, transcript: [], frames: [{ time: '0:00', filePath: join(run, 'frames', 'e0.jpg') }] }));
    writeFileSync(join(run, 'manifest.json'), JSON.stringify({ transcript_check: { verdict: 'no-speech' } }));

    let r = node('quiet-gaps.mjs', run);
    assert.equal(r.status, 0, r.stderr);
    const line = readFileSync(join(run, 'quiet.md'), 'utf8').split('\n').find((l) => l.startsWith('- '));
    assert.match(line, /^- 0:00–0:08 · quiet · .* · sparse$/);

    r = node('fill-frames.mjs', run, '0:00', '0:08', '1', '--file', clip);
    assert.equal(r.status, 0, r.stderr);
    r = node('sheets.mjs', run, '0:00', '0:08', '--name', 'quiet-1');
    assert.equal(r.status, 0, r.stderr);

    const s = JSON.parse(readFileSync(join(run, 'sheets.json'), 'utf8'));
    const cells = s.sheets.flatMap((x) => x.cells);
    assert.deepEqual(cells.map((c) => c.seconds), [0, 1, 2, 3, 4, 5, 6, 7]);
    assert.ok(cells.every((c) => c.snapshot.startsWith('fill/')), 'fill snapshots win over the engine one at 0:00');
    assert.equal(s.sheets.length, 1);
  } finally {
    rmSync(run, { recursive: true, force: true });
  }
});
