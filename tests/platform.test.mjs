// Tests for platform.mjs. Run from the skill folder: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { labelFont, pythonCommand } from '../platform.mjs';

test('APANIH_FONT pointing at a missing file fails loudly', () => {
  process.env.APANIH_FONT = '/no/such/font.ttf';
  try { assert.throws(() => labelFont(), /missing file/); } finally { delete process.env.APANIH_FONT; }
});

test('without APANIH_FONT a real font file is found on this machine', () => {
  assert.ok(existsSync(labelFont()));
});

test('APANIH_PYTHON wins; otherwise python on Windows, python3 elsewhere', () => {
  process.env.APANIH_PYTHON = 'py-test';
  try { assert.equal(pythonCommand(), 'py-test'); } finally { delete process.env.APANIH_PYTHON; }
  assert.equal(pythonCommand(), process.platform === 'win32' ? 'python' : 'python3');
});
