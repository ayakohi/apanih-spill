// Finds an ffmpeg for the eyes scripts. Candidates, in order: APANIH_FFMPEG; the ffmpeg that ships with
// Apanih's pinned engine (mcp-video-analyzer's ffmpeg-static) in npm's npx cache, wherever npm keeps that
// cache; then an ffmpeg on PATH. So no separate ffmpeg install is needed where Apanih has run once.
// Asked for filters (eg. sheets.mjs asks for drawtext), it returns the first candidate that has them all,
// else the first that runs: the engine's Linux ffmpeg-static has no drawtext, a system ffmpeg often does.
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

// The filter names an ffmpeg lists under -filters, or null when it does not run.
const filterCache = new Map();
export function ffmpegFilters(bin) {
  if (!filterCache.has(bin)) {
    const r = spawnSync(bin, ['-hide_banner', '-filters'], { encoding: 'utf8' });
    filterCache.set(bin, r.status === 0 ? new Set([...(r.stdout || '').matchAll(/^ [.A-Z|]{3} (\w+) /gm)].map((m) => m[1])) : null);
  }
  return filterCache.get(bin);
}

function candidates() {
  if (process.env.APANIH_FFMPEG && !existsSync(process.env.APANIH_FFMPEG)) {
    throw new Error(`APANIH_FFMPEG points at a missing file: ${process.env.APANIH_FFMPEG}`);
  }
  const out = [process.env.APANIH_FFMPEG];
  for (const cache of npmCaches()) {
    const npx = join(cache, '_npx');
    if (!existsSync(npx)) continue;
    for (const hash of readdirSync(npx)) out.push(join(npx, hash, 'node_modules', 'ffmpeg-static', EXE));
  }
  return [...new Set(out.filter((p) => p && existsSync(p))), EXE];
}

// filters: names every pick should have. candidates and probe are for tests.
export function engineFfmpeg({ filters = [], candidates: list, probe = ffmpegFilters } = {}) {
  let first = null;
  for (const bin of list ?? candidates()) {
    const has = probe(bin);
    if (!has) continue;
    if (filters.every((f) => has.has(f))) return bin;
    first ??= bin;
  }
  if (first) return first;
  throw new Error("no ffmpeg found: not in npm's npx cache (run Apanih once first) and not on PATH; set APANIH_FFMPEG to one");
}
