// Finds the ffmpeg that ships with Apanih's pinned engine (mcp-video-analyzer's ffmpeg-static),
// so the skill's own scripts need no separate ffmpeg install. APANIH_FFMPEG overrides it.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export function engineFfmpeg() {
  if (process.env.APANIH_FFMPEG) {
    if (existsSync(process.env.APANIH_FFMPEG)) return process.env.APANIH_FFMPEG;
    throw new Error(`APANIH_FFMPEG points at a missing file: ${process.env.APANIH_FFMPEG}`);
  }
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const caches = [process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'npm-cache', '_npx'), join(homedir(), '.npm', '_npx')].filter(Boolean);
  for (const cache of caches) {
    if (!existsSync(cache)) continue;
    for (const hash of readdirSync(cache)) {
      const p = join(cache, hash, 'node_modules', 'ffmpeg-static', exe);
      if (existsSync(p)) return p;
    }
  }
  throw new Error("the engine's ffmpeg was not found in the npx cache; run Apanih once first");
}
