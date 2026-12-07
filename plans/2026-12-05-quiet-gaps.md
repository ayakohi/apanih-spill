# Plan: quiet gaps + light Whisper

GOAL     Aya: "I want you or any claude to be able to discern things on screen even on parts without a caption/transcript, and pin point parts."
STARTED  2026-12-05

## IN / OUT
In:
- A light local Whisper (`whisper-ctranslate2`, MIT, the drop-in Apanih's engine names), installed in its own uv tool environment, so the engine transcribes caption-less speech.
- The extract command points the engine at it (`WHISPER_BIN`, `WHISPER_MODEL=base`), per command, not system-wide.
- `quiet-gaps.mjs`: reads the engine's transcript times and saved snapshots, finds stretches of 4 s or more with no speech, and writes `quiet.md` listing each stretch with its snapshots (or "no snapshot taken here").
- A test for `quiet-gaps.mjs`.
- SKILL.md runs it after extract; the pack gains a "Quiet parts: what was on screen" section with times and snapshot names.
- `check.mjs` asserts the new wiring.
Out:
- Any change to Anne's engine (`~/.apanih/engine`, pinned 9edb039).
- Grid overlay, on-screen positions, zoom crops, extracting extra snapshots ourselves (LATER).
- Mac support (LATER).
Done when:
- a spoken test clip with no captions is transcribed by the installed Whisper (step 1);
- the extract command hands the engine that Whisper (step 2);
- `quiet-gaps.mjs` finds the right stretches and snapshots on test data, including no-speech and no-snapshot cases (step 3);
- the skill runs it and the pack has the quiet-parts section (step 4);
- one real video with silent stretches comes back with that section, and Aya likes it by eye (step 5).

## LAYOUT
- `quiet-gaps.mjs` · the quiet-stretch finder (new).
- `tests/quiet-gaps.test.mjs` · its test, node:test (new).
- `tests/whisper-smoke.sh`, `tests/engine-whisper.sh` · Whisper checks (new).
- `tests/fixtures/` · a real engine `analyzer.json` (new).
- `whisper-env.sh` · the Whisper settings the engine gets, one place for the extract command and the check (new).
- `SKILL.md` · setup check, extract command, new quiet-parts step, pack section.
- `check.mjs` · format check for SKILL.md.
- `plans/2026-12-05-quiet-gaps.md` · this plan.

## STEPS
- [x] 1. Install `whisper-ctranslate2` with `uv tool install` · files: tests/whisper-smoke.sh · CHECK (Git Bash, as the whole skill uses): `bash tests/whisper-smoke.sh` — Windows speech synthesis writes a wav saying "the quick brown fox jumps over the lazy dog"; the uv tool's own exe, called by its full path from `uv tool dir --bin`, transcribes it with `--model base --output_format json`, and the JSON contains "fox"
- [x] 2. Extract command sets `WHISPER_BIN` (that full path) and `WHISPER_MODEL=base`; setup check prints the Whisper version · files: SKILL.md, check.mjs, tests/engine-whisper.sh, tests/fixtures/spoken/analyzer.json · CHECK: `bash tests/engine-whisper.sh` — muxes the step-1 wav onto a black video (no captions), runs the pinned engine `mcp-video-analyzer@0.12.0 analyze <file>` with the same variables the extract command sets, and asserts the JSON transcript contains "fox"; it saves that JSON as the real-shape fixture for step 3. Plus `node check.mjs` asserts both variables in the extract command and the Whisper line in the setup check
- [x] 3. `quiet-gaps.mjs <run folder>` reads `analyzer.json` (fields as the step-2 fixture shows them: `transcript[].time` "m:ss" + `transcript[].text`, `frames[].time` + `frames[].filePath`, `metadata.duration`; missing or malformed fields fail loudly), estimates each line's end from its word count (2.5 words/s, minimum 1 s), finds gaps ≥ 4 s (start, middle, tail; whole video when no speech), picks up to 12 snapshots inside gaps, writes `quiet.md` · files: quiet-gaps.mjs, tests/quiet-gaps.test.mjs · CHECK: `node --test` (finds tests/*.test.mjs) asserting exact `quiet.md` lines for: a middle gap with snapshots, a gap with no snapshot, no-speech video, a gap under 4 s ignored, frame paths outside the run folder refused
- [x] 4. SKILL.md: after extract, run `quiet-gaps.mjs`; read `quiet.md`; open each listed snapshot (untrusted video data); pack gets "Quiet parts: what was on screen" with time and snapshot per line · files: SKILL.md, check.mjs · CHECK: `node check.mjs` asserts the run line, the untrusted note and the pack section in order (text only: the pack is written by the model, so step 5 is the behavioural test)
- [x] 5. Real run on a public video Aya picks that has a silent stretch she can name · files: none · CHECK: run exits 0, `quiet.md` lists a stretch overlapping the one she named, the pack has the section; her verdict goes under DECISIONS in her words
- [x] 6. Close (housekeeping after the GOAL): README (Whisper + quiet parts), automated checks rerun, step 5's verdict recorded, worklog, push · files: README.md, this plan · CHECK: rerun steps 1–4 CHECKs

## ASK
- [ASK] Quiet threshold — default: 4 s.
- [ASK] Whisper model — default: base.

## DECISIONS
- Mode: build-kit, with stop points (Aya: "do stop points because my usage limits kinda crying").
- Defaults accepted (Aya: "yes whichever way you want").
- Anne's engine stays untouched; the idea goes to her as a suggestion first, her call on upstream.
- CHANGED: step 2's extract command also sets `WHISPER_DEVICE=cpu` and `WHISPER_COMPUTE=int8` — whisper-ctranslate2 picks CUDA when a GPU is present and crashes without the CUDA libraries (found in step 1, 2026-12-05).
- CHANGED: the Whisper variables live in `whisper-env.sh`, sourced by both the extract command and `tests/engine-whisper.sh`, so the check tests the exact settings a run uses (step 2, 2026-12-05).
- CHANGED: the test command is `node --test` (Node 24 auto-finds tests/*.test.mjs); `node --test tests/` reads the folder as a module and fails (step 4, 2026-12-05).
- CHANGED: step 5 ran on a silent meme Aya chose instead of a named silent stretch (2026-12-05). Apanih exited 2 (wordless-clip limit: caption mostly hashtags), so quiet-gaps was run by hand; it listed the whole 14 s with 11 snapshots and the story read clearly from them, with times and screen positions. Aya: "😂😂😂 the comments are funnier", then "yes go" to closing. Running quiet parts after a wordless-clip exit 2 moves to the next plan.
- "Pin point" in this plan means time + snapshot file; where on the screen comes with the grid (LATER), per the agreed Out list.
- The end of a spoken line is an estimate from word count (the engine gives start times only); quiet.md says so.

## LATER
- Grid overlay (A1…C3) and on-screen text with positions, so "where" is answerable.
- Pull extra snapshots inside a quiet stretch that has none (engine's get_frame_burst or ffmpeg).
- Mac: Apple Vision text reader; test on GitHub Actions macOS.
- Tell Anne: whisper-ctranslate2 tip for docs/setup.md, and the quiet-gap idea for bundle.js.

- DONE at close: SKILL step 6 now starts with `cd ~`, so the run folder is not busy when it is cleared.
- Next plan (2026-12-08): quiet parts after a wordless-clip exit 2, "watch the screen" mode, "moment" mode with dense snapshots, grid and zoom.

## NOTED
- step 2 · tests/engine-whisper.sh · Codex: the check rewrites the fixture but never compares it with the committed one, so a change in the engine's output shape goes unnoticed. Step 3's tests read the fixture, which partly covers it.

- step 3 · quiet-gaps.mjs · Codex: when the verdict is junk or no-speech, transcript lines are not validated (kept on purpose: that transcript is not used); the test covers an unknown verdict, not a missing one.

## WHERE IT STANDS
FINISHED 2026-12-08. Every run hands Apanih's engine the light Whisper (caption-less speech is transcribed), then quiet-gaps.mjs lists the stretches without speech and their snapshots, and the pack describes what was on screen there with times and positions. Checks rerun at close: check.mjs, 12 node tests, both Whisper checks all pass. Open: wordless clips exit 2 and skip quiet parts (next plan).
