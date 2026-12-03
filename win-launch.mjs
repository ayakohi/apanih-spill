// Windows launcher for the Apanih engine, which stays unchanged in ~/.apanih/engine.
// The engine starts `npx` with shell: false, and Windows only has npx as npx.cmd, which Node
// refuses to start without a shell. This launcher reroutes that one call to Node itself running
// npm's own npx-cli.js (same arguments, no shell), then runs the engine's run.js as usual.
// Usage: node win-launch.mjs <link> --out <new empty folder>
import cp from 'node:child_process';
import { existsSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';

const engineRun = join(process.env.APANIH_ENGINE || join(homedir(), '.apanih', 'engine'), 'plugin', 'src', 'run.js');
const npxCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js');

if (!existsSync(engineRun)) {
  console.error(`apanih-spill: no engine at ${engineRun}; clone it first (see SKILL.md, Setup)`);
  process.exit(1);
}

if (process.platform === 'win32') {
  if (!existsSync(npxCli)) {
    console.error(`apanih-spill: npm's npx-cli.js not found at ${npxCli}`);
    process.exit(1);
  }
  const original = cp.spawn;
  cp.spawn = (bin, args, options) =>
    bin === 'npx' ? original(process.execPath, [npxCli, ...args], options) : original(bin, args, options);
  syncBuiltinESMExports();
}

await import(pathToFileURL(engineRun).href);
