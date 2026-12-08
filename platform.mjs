// What differs between Windows, Mac and Linux (incl. a claude.ai chat sandbox) for the eyes scripts:
// the font that labels sheets, and the Python command that runs yt-dlp. The engine's ffmpeg lives in
// engine-ffmpeg.mjs. Each can be overridden: APANIH_FONT, APANIH_PYTHON.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const FONT_CANDIDATES = {
  win32: ['C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/segoeui.ttf'],
  darwin: ['/System/Library/Fonts/Supplemental/Arial.ttf', '/Library/Fonts/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc'],
  linux: ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf', '/usr/share/fonts/TTF/DejaVuSans.ttf'],
};

// A font file for drawtext. Order: APANIH_FONT, known paths for this platform, fonts/DejaVuSans.ttf beside
// this file, fontconfig's pick for "sans", matplotlib's DejaVu.
export function labelFont() {
  if (process.env.APANIH_FONT) {
    if (existsSync(process.env.APANIH_FONT)) return process.env.APANIH_FONT;
    throw new Error(`APANIH_FONT points at a missing file: ${process.env.APANIH_FONT}`);
  }
  for (const f of FONT_CANDIDATES[process.platform] ?? FONT_CANDIDATES.linux) if (existsSync(f)) return f;
  // A font fetched beside the scripts (the claude.ai skill fetches DejaVu Sans from npm into fonts/).
  const beside = fileURLToPath(new URL('./fonts/DejaVuSans.ttf', import.meta.url));
  if (existsSync(beside)) return beside;
  const fc = spawnSync('fc-match', ['-f', '%{file}', 'sans'], { encoding: 'utf8' });
  const picked = (fc.stdout || '').trim();
  if (fc.status === 0 && picked && existsSync(picked)) return picked;
  // Last resort, common in cloud sandboxes: the DejaVu font that matplotlib carries.
  const mpl = spawnSync(pythonCommand(), ['-c', "import matplotlib,os;print(os.path.join(os.path.dirname(matplotlib.__file__),'mpl-data','fonts','ttf','DejaVuSans.ttf'))"], { encoding: 'utf8' });
  const mplFont = (mpl.stdout || '').trim();
  if (mpl.status === 0 && mplFont && existsSync(mplFont)) return mplFont;
  throw new Error('no font found for sheet labels; set APANIH_FONT to a .ttf file');
}

// The Python that has yt-dlp: APANIH_PYTHON, else "python" on Windows and "python3" elsewhere.
export function pythonCommand() {
  return process.env.APANIH_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
}
