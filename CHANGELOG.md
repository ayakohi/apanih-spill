# Changelog

apanih-spill, by ayakohi and Cygnus. Runs [Apanih](https://github.com/SolanceLab/apanih) by House of Solance, unchanged.

## 0.3.2 — 2026-12-08
- **claude.ai checks Hugging Face first,** in the same network check as TikTok/YouTube, before anything downloads. When it's blocked, it says which hosts to allow and offers to carry on without speech-to-text.
- **Sheets in the cloud:** the ffmpeg finder also looks wherever npm keeps its cache in a sandbox, then on PATH. On Aya's second claude.ai run the sheets couldn't find ffmpeg; the chat skill now also says how to point at it by hand.

## 0.3.1 — 2026-12-08
- **Unheard is not wordless.** A video that fails Apanih's check only because its speech wasn't captured (people talking or subtitles running in the snapshots) now gets claims and spill built on what is on screen, marked "on-screen only". Describe-only stays for truly wordless clips. Found on Aya's first claude.ai run.
- **claude.ai gets speech-to-text:** `apanih-in-chat` installs the light Whisper (whisper-ctranslate2, `base`) when the chat can reach `huggingface.co`, and says which sites to allow when it can't.

## 0.3.0 — 2026-12-08
- **Screen modes:** "watch the screen" (1 snapshot a second, the transcript beside it) and "moment" (4 a second, up to 30 s, narrated beat by beat as time · grid cell · what moves).
- **Sheets:** 9 snapshots per image, each with its exact time and an A1…C3 grid; zoom one grid cell at full size (`sheets.mjs`).
- **Snapshots on demand:** `fill-frames.mjs` pulls snapshots for any range at exact source-video times.
- **Wordless clips:** a clip Apanih rejects only for having no words still gets its quiet parts described, labelled "id not proven".
- **Sparse quiet stretches** are filled and laid out as sheets.
- **claude.ai:** `apanih-in-chat` gets the eyes, the wordless rule and both modes; `build-chat-zip.sh` packs it with the same scripts.
- **Mac and Linux:** the eyes scripts pick fonts, Python and ffmpeg per OS (`platform.mjs`); tested on Windows only.
- **README:** a flow diagram, and "What the eyes see, and what they don't".

## 0.2.0 — 2026-12-08
- **Speech without captions:** a light local Whisper (whisper-ctranslate2, `base`, CPU) handed to Apanih's engine via `whisper-env.sh`.
- **Quiet parts:** `quiet-gaps.mjs` finds stretches of 4 s or more without speech and the snapshots inside them; the pack describes what was on screen there.
- **Cleanup** steps out of the run folder before clearing it.

## 0.1.0 — 2026-12-04
- **Spill first:** paste a video link in Claude Code, get its claims checked, then 3–5 stress-tested shapes, sideways offers, and the comparison with your own setup last.
- **Codex** as the second-model checker; quick mode on request.
- **Windows:** `win-launch.mjs` runs Apanih's engine without changing it.
- **One pack kept per video** in `~/.apanih/packs/`.
