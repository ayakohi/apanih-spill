// Finds an ffmpeg for the eyes scripts. Order: APANIH_FFMPEG; the ffmpeg that ships with Apanih's pinned
// engine (mcp-video-analyzer's ffmpeg-static) in npm's npx cache, wherever npm keeps that cache; then an
// ffmpeg on PATH. So no separate ffmpeg install is needed where Apanih has run once.
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

const EXE = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';

// npm's cache folder: npm_config_cache, then what `npm config get cache` says, then the usual defaults.
function npmCaches() {
  const out = [process.env.npm_config_cache];
  // Windows has only npm.cmd, which needs a shell, so run npm's own npm-cli.js with Node instead (as win-launch.mjs does).
  const npmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const r = process.platform === 'win32'
    ? (existsSync(npmCli) ? spawnSync(process.execPath, [npmCli, 'config', 'get', 'cache'], { encoding: 'utf8' }) : { status: 1 })
    : spawnSync('npm', ['config', 'get', 'cache'], { encoding: 'utf8' });
  if (r.status === 0) out.push((r.stdout || '').trim());
  out.push(process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'npm-cache'), join(homedir(), '.npm'));
  return [...new Set(out.filter(Boolean))];
}

export function engineFfmpeg() {
  if (process.env.APANIH_FFMPEG) {
    if (existsSync(process.env.APANIH_FFMPEG)) return process.env.APANIH_FFMPEG;
    throw new Error(`APANIH_FFMPEG points at a missing file: ${process.env.APANIH_FFMPEG}`);
  }
  for (const cache of npmCaches()) {
    const npx = join(cache, '_npx');
    if (!existsSync(npx)) continue;
    for (const hash of readdirSync(npx)) {
      const p = join(npx, hash, 'node_modules', 'ffmpeg-static', EXE);
      if (existsSync(p)) return p;
    }
  }
  const onPath = spawnSync(EXE, ['-hide_banner', '-version'], { encoding: 'utf8' });
  if (onPath.status === 0) return EXE;
  throw new Error("no ffmpeg found: not in npm's npx cache (run Apanih once first) and not on PATH; set APANIH_FFMPEG to one");
}
