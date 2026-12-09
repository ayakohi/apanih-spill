// The ears: turns YAMNet's per-frame sound scores (from sounds.py) into clean sound marks.
// Two kinds of mark: events ("sounds like a bark" at 0:11.0) and background stretches (music or voice
// running under everything, eg. "music, loud" from 0:07). All wording and thresholds live here;
// sounds.py only gives numbers. YAMNet's scores are not calibrated, so every event reads "sounds like".

import { readFileSync, writeFileSync, existsSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { engineFfmpeg } from './engine-ffmpeg.mjs';
import { pythonCommand } from './platform.mjs';

const MIN_DB = -40;          // frames quieter than this are skipped: nothing worth naming is heard
const MIN_SCORE = 0.3;       // a label below this is a weak guess and is dropped
const BACKGROUND_MIN = 3;    // seconds a music or voice track must run to count as background
const BACKGROUND_JOIN = 1;   // seconds of gap a background track may skip and still be one stretch
const LOUD = 0.6;            // mean music score at or above this: the music fills the mix ("loud")

// Labels about the room or the lack of sound, not about what is happening.
const IGNORE = new Set([
  'Silence', 'Inside, small room', 'Inside, large room or hall', 'Inside, public space',
  'Outside, urban or manmade', 'Outside, rural or natural', 'Reverberation', 'Echo',
]);

// A slice of the AudioSet ontology YAMNet uses: child -> parent. A parent label is dropped when a child of
// it is heard in the same frame ("Bark", not "Animal"), and labels with one root are one family.
const PARENT = {
  Bark: 'Dog', Yip: 'Dog', Howl: 'Dog', 'Bow-wow': 'Dog', Growling: 'Dog', 'Whimper (dog)': 'Dog',
  'Canidae, dogs, wolves': 'Dog', // YAMNet's wild-dog label; in a video it is the same bark
  Purr: 'Cat', Meow: 'Cat', Hiss: 'Cat', Caterwaul: 'Cat',
  Dog: 'Domestic animals, pets', Cat: 'Domestic animals, pets', 'Domestic animals, pets': 'Animal',
  'Baby laughter': 'Laughter', Giggle: 'Laughter', Snicker: 'Laughter', 'Belly laugh': 'Laughter', 'Chuckle, chortle': 'Laughter',
  'Male speech, man speaking': 'Speech', 'Female speech, woman speaking': 'Speech', 'Child speech, kid speaking': 'Speech',
  Conversation: 'Speech', 'Narration, monologue': 'Speech', Babbling: 'Speech', 'Speech synthesizer': 'Speech',
  Choir: 'Singing', Yodeling: 'Singing', Chant: 'Singing', Mantra: 'Singing', 'Male singing': 'Singing',
  'Female singing': 'Singing', 'Child singing': 'Singing', 'Synthetic singing': 'Singing', Rapping: 'Singing', Humming: 'Singing',
  Cheering: 'Crowd', Applause: 'Crowd', Chatter: 'Crowd',
  'Computer keyboard': 'Typing', Typewriter: 'Typing',
};
// Ancestors too broad to make a family: a bark and a meow are different sounds.
const BROAD = new Set(['Animal', 'Domestic animals, pets']);

// Music genres and instruments all belong to the music family; YAMNet names many of them.
const MUSIC_EXTRA = new Set(['Musical instrument', 'Rock and roll', 'Electronica', 'Techno', 'Dubstep', 'Drum and bass',
  'Jazz', 'Blues', 'Reggae', 'Funk', 'Disco', 'Rhythm and blues', 'Heavy metal', 'Punk rock', 'Grunge', 'Progressive rock',
  'Psychedelic rock', 'Ska', 'Beat', 'Drum', 'Drum kit', 'Drum machine', 'Bass drum', 'Bass guitar', 'Guitar', 'Piano',
  'Keyboard (musical)', 'Synthesizer', 'Orchestra', 'Violin, fiddle', 'Trance music', 'Ambient music', 'Theme music', 'Jingle (music)']);

// What a label is called in a mark. A dog heard is almost always a bark (YAMNet has its own labels for
// growls, howls and whimpers), so "Dog" reads "a bark". Labels not listed read as their own name.
const WORDS = {
  Bark: 'a bark', Dog: 'a bark', 'Canidae, dogs, wolves': 'a bark', Yip: 'a bark', 'Bow-wow': 'a bark', Howl: 'a howl', Growling: 'a growl', 'Whimper (dog)': 'a whimper',
  Meow: 'a meow', Cat: 'a meow', Caterwaul: 'a meow', Purr: 'purring', Hiss: 'a hiss',
  Animal: 'an animal sound', 'Domestic animals, pets': 'an animal sound',
  Cough: 'a cough', Sneeze: 'a sneeze', Burping: 'a burp', 'Burping, eructation': 'a burp', Screaming: 'a scream',
  Laughter: 'laughter', 'Baby laughter': 'a baby laughing', Giggle: 'giggling', Snicker: 'a snicker', 'Belly laugh': 'a belly laugh', 'Chuckle, chortle': 'a chuckle',
  Crowd: 'a crowd', Cheering: 'cheering', Applause: 'applause', Chatter: 'chatter',
  Singing: 'singing', Rapping: 'rapping', Humming: 'humming', Music: 'music', 'Beep, bleep': 'a beep',
};

const family = (label) => {
  let l = label;
  while (PARENT[l] && !BROAD.has(PARENT[l])) l = PARENT[l];
  return l === 'Music' || MUSIC_EXTRA.has(l) || / music$/i.test(l) ? 'Music' : l;
};
const isAncestor = (a, b) => { for (let l = PARENT[b]; l; l = PARENT[l]) if (l === a) return true; return false; };
export const words = (label) => WORDS[label] ?? label.split(',')[0].trim().toLowerCase();

// One frame -> its background scores (music, voice) and its foreground lead and runner-up.
function readFrame(f) {
  const kept = (f.scores ?? []).filter(([label, score]) => score >= MIN_SCORE && !IGNORE.has(label));
  const best = (fam) => Math.max(0, ...kept.filter(([l]) => family(l) === fam).map(([, s]) => s));
  // Foreground: everything but music and voice, most specific label first, highest score first.
  const fg = kept.filter(([l]) => !['Music', 'Speech', 'Human voice'].includes(family(l)))
    .filter(([l]) => !kept.some(([other]) => isAncestor(l, other)))
    .sort((x, y) => y[1] - x[1]);
  const lead = fg[0];
  const runner = lead && fg.find(([l]) => family(l) !== family(lead[0]) && words(l) !== words(lead[0]));
  return { t: f.t, music: best('Music'), voice: Math.max(best('Speech'), best('Human voice')), lead, runner };
}

// Runs of frames where `score(frame)` is above zero, joined across short gaps -> stretches.
function stretches(frames, score, hop, window) {
  const out = [];
  for (const f of frames) {
    const s = score(f);
    if (!s) continue;
    const last = out[out.length - 1];
    if (last && f.t - last.lastT <= hop + BACKGROUND_JOIN) { last.lastT = f.t; last.scores.push(s); }
    else out.push({ from: f.t, lastT: f.t, scores: [s] });
  }
  return out.map((s) => ({ from: s.from, to: s.lastT + window, n: s.scores.length, mean: s.scores.reduce((a, b) => a + b, 0) / s.scores.length }));
}

// sounds.py's output ({ hop, window, frames: [{ t, db, scores: [[label, score], ...] }] }) -> marks.
export function marks({ hop, window, frames }) {
  const heard = frames.filter((f) => f.db >= MIN_DB).sort((a, b) => a.t - b.t).map(readFrame);
  const background = [];
  const events = [];
  for (const s of stretches(heard, (f) => f.music, hop, window)) {
    if (s.to - s.from >= BACKGROUND_MIN) background.push({ from: s.from, to: s.to, what: 'music', level: s.mean >= LOUD ? 'loud' : 'soft' });
    else events.push({ from: s.from, to: s.to, frames: s.n, words: 'sounds like music' });
  }
  for (const s of stretches(heard, (f) => f.voice, hop, window)) {
    if (s.to - s.from >= BACKGROUND_MIN) background.push({ from: s.from, to: s.to, what: 'voice' });
  }
  // Events: touching frames whose lead is of one family merge; the strongest lead and runner-up name it.
  let cur = null;
  const close = () => {
    if (!cur) return;
    const runner = cur.runner && words(cur.runner[0]) !== words(cur.lead[0]) ? `, or ${words(cur.runner[0])}` : '';
    events.push({ from: cur.from, to: cur.to, frames: cur.n, words: `sounds like ${words(cur.lead[0])}${runner}` });
    cur = null;
  };
  for (const f of heard) {
    if (!f.lead) { close(); continue; }
    const touching = cur && family(cur.lead[0]) === family(f.lead[0]) && f.t - cur.lastT <= hop + 1e-6;
    if (!touching) { close(); cur = { from: f.t, to: f.t + window, lastT: f.t, n: 0, lead: f.lead, runner: null }; }
    cur.lastT = f.t; cur.to = f.t + window; cur.n += 1;
    if (f.lead[1] > cur.lead[1]) cur.lead = f.lead;
    if (f.runner && (!cur.runner || f.runner[1] > cur.runner[1])) cur.runner = f.runner;
  }
  close();
  events.sort((a, b) => a.from - b.from);
  background.sort((a, b) => a.from - b.from);
  return { events, background };
}

const clock = (s) => { const n = Math.round(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const tenths = (s) => { const d = Math.round(s * 10) / 10; return `${Math.floor(d / 60)}:${(d % 60).toFixed(1).padStart(4, '0')}`; };

// marks -> the text of sounds.md.
export function soundsMarkdown({ events, background }) {
  const out = [
    '# Sounds',
    '',
    "What the ears heard (Google's YAMNet sound tagger). Every mark is a guess: it reads \"sounds like\", never \"is\".",
    'The transcript decides whether someone is talking; these marks say what is under or between the words.',
    '',
    '## Background',
    '',
    ...(background.length ? background.map((b) => `- ${clock(b.from)}–${clock(b.to)} · background · ${b.what}${b.level ? `, ${b.level}` : ''}`) : ['None heard.']),
    '',
    '## Events',
    '',
    ...(events.length ? events.map((e) => `- ${e.frames > 1 ? `${tenths(e.from)}–${tenths(e.to)}` : tenths(e.from)} · ${e.words}`) : ['None heard.']),
  ];
  return out.join('\n') + '\n';
}

// ---- the command: node sounds.mjs <run folder> [--audio <file>]
// Gets the audio (--audio, else the video fill-frames cached in <run>/fill/, else the run's link via
// yt-dlp), runs sounds.py in the light Whisper's Python, writes sounds.md and sounds.json in the run
// folder. Any failure writes "ears skipped: <why>" and exits 0, so the rest of the run goes on.

const MODEL_SHA256 = 'd3835ffbbd4a1bb3e777f0ca217b5007907f5171dd5d17c4236b95b2af8f908e';
const CLASSES_SHA256 = 'cdf24d193e196d9e95912a2667051ae203e92a2ba09449218ccb40ef787c6df2';

class Skip extends Error {}
const skip = (why) => { throw new Skip(why); };

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

// The pinned YAMNet model and its class map: APANIH_EARS_MODEL, else ~/.apanih/models/yamnet.onnx.
function findModel() {
  const model = process.env.APANIH_EARS_MODEL || join(homedir(), '.apanih', 'models', 'yamnet.onnx');
  const classes = join(dirname(model), 'yamnet_class_map.csv');
  if (!existsSync(model)) skip(`no model at ${model} (see the skill's setup for the pinned download)`);
  if (!existsSync(classes)) skip(`no yamnet_class_map.csv beside ${model}`);
  if (sha256(model) !== MODEL_SHA256) skip(`${model} is not the pinned model (sha256 differs); refused`);
  if (sha256(classes) !== CLASSES_SHA256) skip(`${classes} is not the pinned class map (sha256 differs); refused`);
  return { model, classes };
}

// The Python that holds the light Whisper (it has numpy and onnxruntime): APANIH_EARS_PYTHON, else uv's
// whisper-ctranslate2 tool, else the platform's Python (a claude.ai sandbox).
function findPython() {
  if (process.env.APANIH_EARS_PYTHON) return process.env.APANIH_EARS_PYTHON;
  const uv = spawnSync('uv', ['tool', 'dir'], { encoding: 'utf8' });
  const dir = uv.status === 0 ? (uv.stdout || '').trim() : '';
  const exe = process.platform === 'win32' ? join(dir, 'whisper-ctranslate2', 'Scripts', 'python.exe') : join(dir, 'whisper-ctranslate2', 'bin', 'python');
  return dir && existsSync(exe) ? exe : pythonCommand();
}

// The run's video: --audio, else <run>/fill/source.*, else a fresh audio-only download of the run's link.
function findAudio(run, given, ffmpeg, tmp) {
  if (given) { if (!existsSync(given)) skip(`no such audio file: ${given}`); return resolve(given); }
  const fillDir = join(run, 'fill');
  const cached = existsSync(fillDir) && readdirSync(fillDir).find((n) => n.startsWith('source.'));
  if (cached) return join(fillDir, cached);
  let link;
  try { link = JSON.parse(readFileSync(join(run, 'manifest.json'), 'utf8'))?.requested_url; } catch { skip('no audio: pass --audio, or run Apanih first'); }
  if (typeof link !== 'string' || !/^https?:\/\//.test(link)) skip('manifest.json has no checked http(s) link');
  const r = spawnSync(pythonCommand(), ['-m', 'yt_dlp', '--ignore-config', '--no-playlist', '--quiet', '--no-warnings',
    '-f', 'ba/b', '--ffmpeg-location', dirname(ffmpeg), '-o', join(tmp, 'source.%(ext)s'), '--', link], { encoding: 'utf8' });
  const got = readdirSync(tmp).find((n) => n.startsWith('source.'));
  if (r.status !== 0 || !got) skip(`audio download failed: ${(r.stderr || '').trim().split('\n').pop()}`);
  return join(tmp, got);
}

function main() {
  const [runArg, flag, audioArg] = process.argv.slice(2);
  if (!runArg || !existsSync(runArg)) { console.error('sounds: give the run folder as the first argument'); process.exit(1); }
  if (flag !== undefined && (flag !== '--audio' || !audioArg)) { console.error('sounds: usage: node sounds.mjs <run folder> [--audio <file>]'); process.exit(1); }
  const run = resolve(runArg);
  const tmp = mkdtempSync(join(tmpdir(), 'apanih-ears-'));
  try {
    const { model, classes } = findModel();
    let ffmpeg;
    try { ffmpeg = engineFfmpeg(); } catch (e) { skip(e.message); }
    const audio = findAudio(run, audioArg, ffmpeg, tmp);
    const raw = join(tmp, 'audio.f32');
    const dec = spawnSync(ffmpeg, ['-loglevel', 'error', '-i', audio, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', raw], { encoding: 'utf8' });
    if (dec.status !== 0 || !existsSync(raw)) skip(`could not decode the audio: ${(dec.stderr || '').trim().split('\n').pop()}`);
    const py = spawnSync(findPython(), [fileURLToPath(new URL('./sounds.py', import.meta.url)), raw, model, classes],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    if (py.error || py.status !== 0) skip(`sounds.py failed: ${py.error?.message ?? (py.stderr || '').trim().split('\n').pop()}`);
    let numbers;
    try { numbers = JSON.parse(py.stdout); } catch { skip('sounds.py printed no readable JSON'); }
    const m = marks(numbers);
    writeFileSync(join(run, 'sounds.json'), JSON.stringify({ ...m, raw: numbers }));
    writeFileSync(join(run, 'sounds.md'), soundsMarkdown(m));
    console.log(`sounds: ${m.events.length} event${m.events.length === 1 ? '' : 's'}, ${m.background.length} background stretch${m.background.length === 1 ? '' : 'es'}`);
  } catch (e) {
    if (!(e instanceof Skip)) throw e;
    writeFileSync(join(run, 'sounds.json'), JSON.stringify({ skipped: e.message }));
    writeFileSync(join(run, 'sounds.md'), `# Sounds\n\nears skipped: ${e.message}\n`);
    console.log(`sounds: ears skipped: ${e.message}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
