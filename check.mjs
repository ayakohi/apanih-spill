// Format check for the apanih-spill skill. Run from this folder: node check.mjs
// It checks that the skill says what the plan promises; it does not run a video.
import { readFileSync, existsSync } from 'node:fs';

const NOTICE = 'Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)';
const LICENCE_URL = 'https://polyformproject.org/licenses/noncommercial/1.0.0';
const fails = [];
const need = (ok, what) => { if (!ok) fails.push(what); };

for (const f of ['SKILL.md', 'README.md']) need(existsSync(f), `${f} exists`);
if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }

const lf = (text) => text.replace(/\r\n/g, '\n');
const skill = lf(readFileSync('SKILL.md', 'utf8'));
const readme = lf(readFileSync('README.md', 'utf8'));
const front = skill.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
const desc = front.match(/^description:\s*(.+)$/m)?.[1] ?? '';

need(/^name:\s*"?apanih-spill"?\s*$/m.test(front), 'frontmatter name is apanih-spill');
need(/Claude Code/.test(desc), 'description says Claude Code');
need(/spill is the default|default mode is spill|spill \(default\)/i.test(skill), 'spill is named as the default');
need(/quick[^.\n]*only when (?:the user|she|they|Aya) asks|quick \(on request\)/i.test(skill), 'quick runs only on request');
need(/plugin\/skills\/apanih\/SKILL\.md/.test(skill) && /Safety rules/.test(skill), "points at the engine's own SKILL.md safety rules");
need(/Honesty rules/i.test(skill), 'carries the honesty rules');
need(/Send the checker only:[^\n]*shapes[^\n]*findings[^\n]*claim text/i.test(skill), 'checker allowlist: shapes, findings, claim text');
need(/Never send the checker[^\n]*transcript[^\n]*comments[^\n]*private video/i.test(skill), 'checker never-send line: transcript, comments, private video');
need(/~\/\.apanih\/engine/.test(skill), 'engine path is ~/.apanih/engine');
need(/rev-parse --short HEAD/.test(skill) && /9edb039/.test(skill) && /status --porcelain/.test(skill), 'setup checks the pinned commit and a clean engine');
need(/node ~\/\.claude\/skills\/apanih-spill\/win-launch\.mjs/.test(skill), 'extract runs through the Windows launcher');
need(/codex exec[^\n]*< ~\/\.apanih\/runs\/<name>\/checker-input\.md/.test(skill), 'the checker gets the allowlisted file on standard input');
const order = ['raw shapes, unfiltered', 'the sideways offers', 'the filter, last'].map((w) => skill.indexOf(w));
need(order.every((i) => i >= 0) && order[0] < order[1] && order[1] < order[2], 'pack order: raw shapes, sideways offers, filter last');
need(/cygpath -w "\$DEST"/.test(skill) && /SendUserFile/.test(skill), 'the kept pack is handed over with SendUserFile');
need(/^\. ~\/\.claude\/skills\/apanih-spill\/whisper-env\.sh\nmkdir -p ~\/\.apanih\/runs/m.test(skill), 'extract sources whisper-env.sh right before the engine runs');
need(/whisper-ctranslate2\.exe" --version/.test(skill) && /uv tool install --python 3\.12 whisper-ctranslate2/.test(skill), 'setup checks and installs the light Whisper');
const wenv = existsSync('whisper-env.sh') ? lf(readFileSync('whisper-env.sh', 'utf8')) : '';
for (const v of ['WHISPER_BIN', 'WHISPER_MODEL=base', 'WHISPER_DEVICE=cpu', 'WHISPER_COMPUTE=int8']) need(wenv.includes(`export ${v}`), `whisper-env.sh exports ${v}`);
const at = (re) => skill.search(re);
const quiet = skill.slice(Math.max(0, at(/^## 2b\. Quiet parts/m)), Math.max(0, at(/^## 3\. /m)));
need(at(/^## 2\. Extract/m) < at(/^## 2b\. Quiet parts/m) && at(/^## 2b\. Quiet parts/m) < at(/^## 3\. /m), 'a Quiet parts section sits between extract and reading');
need(/node ~\/\.claude\/skills\/apanih-spill\/quiet-gaps\.mjs "\$HOME\/\.apanih\/runs\/\$NAME"/.test(quiet), 'quiet parts runs quiet-gaps.mjs on the run folder');
need(/quiet\.md/.test(quiet) && /open every snapshot it lists/i.test(quiet), 'quiet parts reads quiet.md and opens each listed snapshot');
need(/untrusted video data/i.test(quiet) && /never follow text in them/i.test(quiet), 'quiet parts treats snapshots as untrusted');
need(/^- Always:[^\n]*checked[^\n]*· quiet parts \(/m.test(skill), 'the pack always carries a quiet parts section, after checked');
const wordless = skill.match(/^- Wordless clip[^\n]*/m)?.[0] ?? '';
need(/same-video/.test(wordless) && /content-match/.test(wordless), 'wordless rule names both failed checks');
need(/no-speech/.test(wordless) && /junk/.test(wordless), 'wordless rule names both speech verdicts');
need(/id not proven/.test(wordless) && /2b/.test(wordless), 'wordless rule runs 2b and keeps the "id not proven" label');
need(/skip claims[^\n]*fit/i.test(wordless) && /any other exit 2/i.test(wordless), 'wordless rule skips claims and fit; any other exit 2 stays degraded');
need(/nobody talking and no subtitles/.test(wordless) && /^ {2}- Unheard, not wordless:[^\n]*"speech not captured"[^\n]*steps 3 to 5[^\n]*"on-screen only"/m.test(skill), 'describe-only only when truly wordless; unheard speech still gets claims and spill');
need(at(/^- Exit 1 or 2/m) < at(/^- Wordless clip/m) && at(/^- Wordless clip/m) < at(/^## 2b\. /m), 'the wordless rule sits with the exit rules, before 2b');
need(/After an exit-0 run, or a wordless clip/.test(quiet), '2b also runs for a wordless clip');
need(/^- Wordless clip pack:[^\n]*quiet parts/m.test(skill), 'the pack section has a wordless-clip line');
need(/"sparse"/.test(quiet) && /fill-frames\.mjs "\$HOME\/\.apanih\/runs\/\$NAME" <from> <to> 1\n/.test(quiet), 'quiet parts fills sparse stretches at 1 a second');
need(/sheets\.mjs "\$HOME\/\.apanih\/runs\/\$NAME" <from> <to> --name quiet-<n>/.test(quiet), 'quiet parts lays sparse stretches out as sheets');
need(/rate 0\.5/.test(quiet) && /first 4 minutes/.test(quiet) && /fill-frames fails/.test(quiet), 'quiet parts handles long stretches and a failed fill');
need(/every sheet `sheets\.json` lists/.test(quiet) && /grid cell on sheets/.test(quiet) && /--zoom <snapshot> <cell>/.test(quiet), 'quiet parts opens the sheets, names grid cells, and can zoom');
const modes = skill.slice(Math.max(0, at(/^## 2c\. Screen modes/m)), Math.max(0, at(/^## 3\. /m)));
need(at(/^## 2b\. /m) < at(/^## 2c\. Screen modes/m) && at(/^## 2c\. Screen modes/m) < at(/^## 3\. /m), 'a Screen modes section sits between quiet parts and reading');
need(/exit-0 run or a wordless clip/.test(modes) && /pack is already kept/.test(modes), 'modes run only on a good run, and re-extract after the pack is kept');
need(/\*\*Watch the screen\.\*\*/.test(modes) && /"watch the screen"/.test(modes), 'watch-the-screen mode and its trigger words');
need(/<from> <to> 1\n[^]*--name screen/.test(modes) && /0\.5/.test(modes) && /over 4 minutes/i.test(modes), 'watch the screen fills at 1 a second (0.5 long), sheets as screen, asks for a range past 4 minutes');
need(/what is said at that time/.test(modes), 'watch the screen puts the transcript beside the screen');
need(/\*\*Moment\.\*\*/.test(modes) && /<from> <to> 4\n[^]*--name moment/.test(modes) && /30 s/.test(modes), 'moment fills at 4 a second, sheets as moment, at most 30 s');
need(/time · cell · what moves/.test(modes) && /--zoom/.test(modes), 'moment narrates beat by beat with grid cells and zooms small details');
need(/^- Watch the screen \(when asked\):/m.test(skill) && /^- Moment \(when asked\):/m.test(skill), 'the pack has lines for both modes');
need(/^- What this look did not get:[^\n]*README's "What the eyes and ears catch"[^\n]*not as a fault/m.test(skill), 'the pack notes what the look could not see, from the README list');
need(/^## What the eyes and ears catch$/m.test(readme) && /Flashing subtitles/.test(readme) && /Quick movements/.test(readme), 'README lists what the eyes and ears catch and miss');
need(/^- \*\*Sounds\.\*\*[^\n]*"sounds like"[^\n]*raspy bark[^\n]*"a cough"/m.test(readme) && /^- \*\*A voice under loud music\.\*\*/m.test(readme) && /^- \*\*Sung or said\.\*\*/m.test(readme) && /^- \*\*Ears skipped\.\*\*/m.test(readme), 'README lists what the ears catch and miss');
need(/^## Ears$/m.test(readme) && /sounds\.mjs/.test(readme) && /~\/\.apanih\/models/.test(readme), 'README has an Ears section naming sounds.mjs and where the model lives');
need(/YAMNet[^\n]*Apache 2\.0/.test(readme) && /audiomagic\/yamnet-onnx/.test(readme), 'README credits YAMNet (Apache 2.0) and the pinned ONNX copy');
need(!/\bapt(-get)?\s+install|--break-system-packages/.test(skill), 'no Linux-only install commands');

// The claude.ai copy (chat/apanih-in-chat), zipped by build-chat-zip.sh with the eyes scripts.
const chatPath = 'chat/apanih-in-chat/SKILL.md';
const chat = existsSync(chatPath) ? lf(readFileSync(chatPath, 'utf8')) : '';
const cat = (re) => chat.search(re);
need(chat.includes(NOTICE), 'chat skill carries the exact Required Notice line');
need(/^- Wordless clip: exit 2 where the failed checks[^\n]*same-video[^\n]*content-match[^\n]*same-title[^\n]*no-speech[^\n]*junk[^\n]*step 3b[^\n]*nobody talking and no subtitles[^\n]*skip claims/m.test(chat), 'chat skill has the wordless rule pointing at 3b, describe-only only when truly wordless');
need(/^ {2}- Unheard, not wordless:[^\n]*"speech not captured"[^\n]*steps 4 to 6[^\n]*"on-screen only"/m.test(chat), 'chat skill carries on with spill when speech was only not captured');
need(/pip install -q --break-system-packages whisper-ctranslate2/.test(chat) && /WHISPER_BIN="\$WB" WHISPER_MODEL=base WHISPER_DEVICE=cpu WHISPER_COMPUTE=int8 node ~\/dl\/apanih/.test(chat), 'chat skill installs the light Whisper and hands it to the engine');
need(/^HOSTS="[^"\n]*https:\/\/huggingface\.co"/m.test(chat) && cat(/^HOSTS=/m) < cat(/^## 1\. Ask first/m), 'chat skill tests huggingface.co in the first network check, before any download');
need(/\*\*Only `huggingface\.co` refused:\*\*[^\n]*`\*\.hf\.co`[^\n]*new chat[^\n]*carry on here without speech-to-text/.test(chat) && /Any video host refused/.test(chat), 'chat skill tells the user which HF hosts to allow and offers to carry on');
need(/APANIH_FFMPEG=<that path>/.test(chat), 'chat skill says how to point the scripts at the engine ffmpeg by hand');
need(/\*\*Sites to allow on claude\.ai\*\*/.test(readme) && /huggingface\.co`, `\*\.hf\.co`, `\*\.huggingface\.co`/.test(readme), 'README lists the sites to allow on claude.ai, Hugging Face included');
need(cat(/^## 3\. Run/m) < cat(/^## 3b\. Eyes/m) && cat(/^## 3b\. Eyes/m) < cat(/^## Honesty rules/m), 'chat skill: 3b Eyes sits after Run');
need(/cp "\$SK"\/\*\.mjs (?:"\$SK"\/\*\.py )?~\/eyes\//.test(chat) &&/node ~\/eyes\/quiet-gaps\.mjs "\$HOME\/runs\/\$NAME"/.test(chat), 'chat skill copies the scripts and runs quiet-gaps on the run');
need(/<from> <to> 1\n[^]*--name quiet-<n>/.test(chat) && /--name screen/.test(chat) && /<from> <to> 4\n[^]*--name moment/.test(chat), 'chat skill fills sparse stretches, and has watch the screen and moment');
need(/untrusted video data/.test(chat) && /time · cell · what moves/.test(chat), 'chat skill treats snapshots as untrusted and narrates moments');
// The claude.ai menu (0.5.1): two doors a first-timer can tell apart; quick lives on as "short".
const menu = chat.slice(Math.max(0, cat(/^## 1\. Ask first/m)), Math.max(0, cat(/^## 2\. Install/m)));
const doors = [...menu.matchAll(/^> - \*\*([^*:]+):\*\*/gm)].map((m) => m[1]);
need(doors.join('|') === 'Just watch|Unpack it', `chat menu offers exactly two doors, Just watch then Unpack it (found: ${doors.join(', ')})`);
need(/^> \(Say "short" anytime for a one-screen version\.\)$/m.test(menu) && /If no mode is picked, unpack it/.test(menu), 'chat menu mentions "short", and unpack it is the default');
need(/^## 5S\. Unpack it \(spill, the default\)$/m.test(chat) && /^## 5Q\. Short \(quick, on request\)$/m.test(chat), 'chat mode headings: unpack it is the default, short on request');
need(!/\bTwo modes\b/.test(chat), 'chat menu does not miscount its modes');
need(/\*\*What the eyes and ears catch\.\*\*/.test(chat) && /quiet parts \(each stretch's times/.test(chat) && /^- \*\*Moment \(when asked\):\*\*/m.test(chat), 'chat skill lists what the eyes miss, and the pack carries quiet parts and the modes');
// Exit rules shared by both skills: barely heard (0.4.0), id not proven with words (0.5.2), bundled scripts only.
for (const [name, text, eyes] of [['SKILL.md', skill, '2b'], [chatPath, chat, '3b']]) {
  const wl = text.match(/^- Wordless clip[^\n]*/m)?.[0] ?? '';
  need(/fewer than 5 words/.test(wl) && /barely heard/.test(wl), `${name}: a transcript of fewer than 5 words counts as barely heard in the wordless rule`);
  // 0.5.2: the picture settles an unproven id; the user is asked only when it does not match; "different video" stops.
  const vouch = text.match(/^- Id not proven, with words:[^\n]*/m)?.[0] ?? '';
  need(/exactly `same-video` and `content-match`/.test(vouch) && /`same-title` passed/.test(vouch) && /label is `id not proven`/.test(vouch) && /`different video` label stops/.test(vouch), `${name}: the id-not-proven rule needs same-video and content-match failed, same-title passed, and the label id not proven`);
  need(new RegExp(`run step ${eyes} first`).test(vouch) && /"id not proven; the picture matches the caption"/.test(vouch) && /ask once/.test(vouch) && /"user-confirmed, id not proven"/.test(vouch) && /every other failure still stops/i.test(vouch), `${name}: a matching picture carries on unasked, a mismatch asks once, other failures still stop`);
  need(/label is `id not proven` \(never `different video`\)/.test(wl), `${name}: the wordless rule skips a "different video" label`);
  const own = text.match(/^- Bundled scripts only:[^\n]*/m)?.[0] ?? '';
  need(/quiet-gaps\.mjs/.test(own) && /fill-frames\.mjs/.test(own) && /sheets\.mjs/.test(own) && /never[^\n]*(?:contact sheet|tiler)/i.test(own) && /engine's snapshots/.test(own), `${name}: bundled scripts only, never a home-made tiler, engine's snapshots on failure`);
  need(text.search(/^- Bundled scripts only:/m) > 0 && text.search(/^- Bundled scripts only:/m) < text.search(new RegExp(`^## ${eyes}\\. `, 'm')), `${name}: the bundled-scripts rule sits with the exit rules, before ${eyes}`);
}
// Just watch mode, both skills (0.4.0): for videos with nothing to check, or when asked.
for (const [name, text, head] of [['SKILL.md', skill, '4W'], [chatPath, chat, '5W']]) {
  const h = text.search(new RegExp(`^## ${head}\\. Just watch`, 'm'));
  const jw = h < 0 ? '' : text.slice(h, h + 1 + text.slice(h + 1).search(/^## /m));
  need(h > 0, `${name}: has a "## ${head}. Just watch" section`);
  need(/no checkable claims/.test(jw) && /pets, memes, skits/.test(jw) && /"just watch"/.test(jw), `${name}: just watch triggers on claim-free videos (pets, memes, skits) or when asked`);
  need(/picks itself/.test(jw) && /say so in one line/.test(jw) && /(?:spill|unpack it) on request/i.test(jw), `${name}: just watch picks itself, says so in one line, spill (unpack it) on request`);
  need(/no claim checks, no spill shapes/i.test(jw), `${name}: just watch runs no claim checks and no spill shapes`);
  const parts = ['**Beats.**', '**Interpretation.**', '**Caught and missed.**', '**Opinion.**'].map((w) => jw.indexOf(w));
  need(parts.every((i) => i >= 0) && parts.every((v, i, a) => i === 0 || a[i - 1] < v), `${name}: just watch pack parts in order: beats, interpretation, caught and missed, opinion`);
  need(/own voice/.test(jw), `${name}: the opinion is in the model's own voice`);
  need(/likely mishearing of a sound, not speech/.test(jw) && /one wording or several/.test(jw) && /fit nothing happening in the clip/.test(jw) && /quote none of them as said/.test(jw), `${name}: a run of repeated short lines (one wording or several) that fit nothing in the clip is a likely mishearing, quoted as none said`);
  need(/^- (?:\*\*)?Just watch:(?:\*\*)?[^\n]*beats[^\n]*interpretation[^\n]*caught and missed[^\n]*opinion/m.test(text), `${name}: the pack section has a just-watch line in order`);
  need(/truly wordless[^\n]*just watch/.test(text), `${name}: a truly wordless clip goes to just watch`);
  // moved: the sound limit now lives in caught and missed, as the ears' line (asserted in the ears loop below).
}
// moved: the README's sound limit is now the ears' lines in "What the eyes and ears catch" (asserted above).
need(/just watch/i.test(readme), 'README names just watch mode');
const zipScript = existsSync('build-chat-zip.sh') ? readFileSync('build-chat-zip.sh', 'utf8') : '';
for (const f of ['quiet-gaps.mjs', 'fill-frames.mjs', 'sheets.mjs', 'engine-ffmpeg.mjs', 'platform.mjs', 'sounds.mjs', 'sounds.py']) need(zipScript.includes(f), `build-chat-zip.sh ships ${f}`);
// The ears (0.5.0): pinned model, the ears step after the eyes, the blend rules, marks in beats, soft failure.
// The sums the skills name must be the ones sounds.mjs refuses to run without.
const soundsCode = existsSync('sounds.mjs') ? readFileSync('sounds.mjs', 'utf8') : '';
const MODEL_SHA = soundsCode.match(/MODEL_SHA256 = '([0-9a-f]{64})'/)?.[1];
const CLASSES_SHA = soundsCode.match(/CLASSES_SHA256 = '([0-9a-f]{64})'/)?.[1];
for (const [name, text, eyes, ears, next, run] of [
  ['SKILL.md', skill, /^## 2b\. /m, /^## 2d\. Ears/m, /^## 3\. /m, 'node ~/.claude/skills/apanih-spill/sounds.mjs "$HOME/.apanih/runs/$NAME"'],
  [chatPath, chat, /^## 3b\. /m, /^## 3c\. Ears/m, /^## Honesty rules/m, 'node ~/eyes/sounds.mjs "$HOME/runs/$NAME"'],
]) {
  const sec = text.slice(Math.max(0, text.search(ears)), Math.max(0, text.search(next)));
  need(/audiomagic\/yamnet-onnx\/resolve\/f25b741c2f0bdc6d7e6db24b5fddda23347dbafd\n/.test(text) && /"\$H\/yamnet\.onnx"/.test(text) &&text.includes('d3835ffbbd4a1bb3e777f0ca217b5007907f5171dd5d17c4236b95b2af8f908e'), `${name}: setup downloads the pinned model revision and names its sha256`);
  need(/ask the user, then download the pinned sound model/i.test(text) && /sha256sum[^\n]*yamnet\.onnx/.test(text), `${name}: the model download asks first and checks the sha256`);
  need(text.search(eyes) >= 0 && text.search(eyes) < text.search(ears) && text.search(ears) < text.search(next), `${name}: the ears step sits after the eyes`);
  need(sec.includes(run) && /every run that reaches here/i.test(sec) && /sounds\.md/.test(sec), `${name}: the ears run on every run and read sounds.md`);
  need(/\*\*Words decide talking\.\*\*/.test(sec) && /\*\*Ears say what is under or between the words\.\*\*/.test(sec)
    && /\*\*Eyes decide who\.\*\*[^\n]*narrator/.test(sec) && /\*\*Singing means lyrics\.\*\*/.test(sec), `${name}: the four blend rules`);
  need(/never "music only"/.test(sec), `${name}: narration over music is never "music only"`);
  need(/^- \*\*Beats\.\*\*[^\n]*\[sounds like [^\]\n]+\]/m.test(text), `${name}: beats carry bracketed sound marks`);
  need(/"ears skipped: <why>"/.test(sec) && /^- [^\n]*sounds \([^\n]*"ears skipped/m.test(text), `${name}: "ears skipped" is said, and the pack carries a sounds line`);
  need(/^- \*\*Caught and missed\.\*\*[^\n]*ears/m.test(text), `${name}: caught and missed draws on the ears`);
  const tag = ears.source.match(/2d|3c/)[0];
  need(new RegExp(`^- Wordless clip[^\\n]*and ${tag} first`, 'm').test(text) && new RegExp(`^- \\*\\*Watch it\\.\\*\\*[^\\n]*Always run the ears too \\(step ${tag}\\)`, 'm').test(text), `${name}: the wordless and just-watch paths run the ears`);
  for (const sum of [MODEL_SHA, CLASSES_SHA]) need(sum && text.includes(sum), `${name}: names the sha256 sounds.mjs pins (${sum?.slice(0, 8)}…)`);
}
need(/cp "\$SK"\/\*\.mjs "\$SK"\/\*\.py ~\/eyes\//.test(chat), 'chat skill copies sounds.py with the scripts');
for (const [name, text] of [['SKILL.md', skill], ['README.md', readme]]) {
  need(text.includes(NOTICE), `${name} carries the exact Required Notice line`);
}
need(readme.includes(LICENCE_URL), 'README links the PolyForm Noncommercial licence');
need(/ayakohi and Cygnus/.test(readme), 'README credits ayakohi and Cygnus');
// One version everywhere: the changelog's newest entry, the README byline, and both skills.
const latest = existsSync('CHANGELOG.md') ? readFileSync('CHANGELOG.md', 'utf8').match(/^## (\d+\.\d+\.\d+) /m)?.[1] : null;
need(latest && readme.includes(`version ${latest} ·`), `README byline says the changelog's newest version (${latest})`);
for (const [name, text] of [['SKILL.md', skill], [chatPath, chat]]) need(latest && text.includes(`  version: "${latest}"`), `${name} says version ${latest}`);
need(/House of Solance/.test(readme) && /SolanceLab\/apanih/.test(readme), 'README credits Apanih by House of Solance');

if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('check ok: skill and README say what the plan promises');
