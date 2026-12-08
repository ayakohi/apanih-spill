# Plan: just watch (0.4.0)

GOAL     Aya: "we make another instruction for the skill, which is just to describe what is happening in the video, interpret it vaguely, name the limitations as what is being watched, and he can put his opinions there with his own voice."
STARTED  2026-12-08

## IN / OUT
In:
- **Just watch mode** (both skills): for videos with nothing to check (pets, memes, skits, moments), or when the user asks "just watch" / "what's happening": describe beat by beat, interpret loosely, name what the watching could and couldn't catch, and give an opinion in the model's own voice. No claim checks, no spill shapes.
- **Mode choice:** spill stays the default for videos that make claims (tools, tactics, news); a video with no checkable claims goes to just watch on its own, and says so in one line.
- **Barely-heard counts as unheard:** the wordless/unheard exception also applies when the transcript is under 5 words (eg. one "Oh"), not only when it is judged no-speech or junk.
- **The user can vouch:** after an exit 2 where only same-video and content-match failed and same-title passed, the user saying it is the video they meant resumes at the eyes step, labelled "user-confirmed, id not proven". Other failures still stop.
- **No home-made substitutes:** the skills use the bundled scripts for sheets and snapshots; when one fails, say so and use the engine's snapshots, never an improvised tiler.
- **Sheets without drawtext:** the ffmpeg finder prefers an ffmpeg that has drawtext (the engine's Linux ffmpeg-static lacks it; seen on claude.ai); when none has it, sheets are drawn with the grid only and the times and cell names live in sheets.json, said plainly.
- **Labels off the picture:** times, column letters (A–C) and row numbers (1–3) sit in a thin margin around each cell, not on top of the snapshot, so on-screen captions stay readable.
- **One more limit in the list:** sounds. The eyes see a mouth open, not the bark; a joke that lives in the audio comes through only if the transcript caught it.
- Tests, check.mjs, README, changelog, version 0.4.0, claude.ai zip.
Out:
- Any change to Anne's engine.
- Shrinking a part-empty last sheet (LATER).
Done when:
- a video with no checkable claims comes back as a just-watch pack with description, interpretation, limits and an opinion (step 6, claude.ai, the barking kitten);
- a 1-word transcript reaches the eyes instead of a hard stop (step 1 check + step 6);
- "yes, that's the one" resumes at the eyes (step 1 check + step 6);
- sheets draw on an ffmpeg without drawtext (step 3 test) and labels no longer cover the picture (step 4 test);
- the bundled scripts are used in the cloud, not a substitute (step 6, Aya reads the commands).

## LAYOUT
- `SKILL.md`, `chat/apanih-in-chat/SKILL.md` · modes, exit rules, limits.
- `engine-ffmpeg.mjs` · ffmpeg choice by needed filters.
- `sheets.mjs` · margins, no-drawtext fallback.
- `tests/sheets.test.mjs`, `tests/ffmpeg.test.mjs` · their tests.
- `check.mjs`, `README.md`, `CHANGELOG.md`, `build-chat-zip.sh`.

## STEPS
- [x] 1. Exit rules in both skills: under-5-word transcript counts as unheard/wordless; user-vouch resume at the eyes with its label; bundled scripts only · files: SKILL.md, chat SKILL.md, check.mjs · CHECK: `node check.mjs` asserts the word threshold, the vouch path (only those two failures, same-title passed, label, resume at the eyes step by name) and the no-substitute line naming the bundled scripts and the engine-snapshot fallback, in both skills
- [x] 2. Just watch mode in both skills, with its trigger (no checkable claims, or asked), its pack (beats · interpretation · what the watching caught and missed · opinion in own voice) and the sound limit · files: SKILL.md, chat SKILL.md, README.md, check.mjs · CHECK: `node check.mjs` asserts the mode, its trigger, its pack lines in order, and the sound limit in both skills and the README
- [x] 3. `engineFfmpeg({ filters })` returns the first candidate (APANIH_FFMPEG, engine's, PATH) that has every named filter, else the first that runs; sheets asks for drawtext and, without it, draws grid only and says so · files: engine-ffmpeg.mjs, sheets.mjs, tests/ffmpeg.test.mjs, tests/sheets.test.mjs · CHECK: `node --test` — a fake ffmpeg without drawtext (a small script that answers `-filters`) is skipped for one with it; with only the fake one, sheets.mjs still writes sheets, and sheets.json notes "no labels" and still lists every cell's time and position
- [x] 4. Sheet margins: each cell gets a top strip (time on the left, A B C over the picture's thirds) and a left strip (1 2 3), the picture placed inside; grid still on the picture · files: sheets.mjs, tests/sheets.test.mjs · CHECK: `node --test` — on a white snapshot, the margin pixels are dark and the picture's top-left corner region stays white (no label on it); grid lines sit at the picture's thirds; zoom unchanged
- [x] 5. Version 0.4.0: changelog, README, both skills, zip · files: CHANGELOG.md, README.md, SKILL.md, chat SKILL.md · CHECK: `node check.mjs`, `node --test`, `bash build-chat-zip.sh` passes, and the zip's SKILL.md says version 0.4.0 and carries the just-watch section
- [x] 6. Real runs on claude.ai, Aya: the barking kitten (just watch, eyes via the scripts, sheets drawn) and one talky tech video (spill unchanged) · files: none · CHECK: the kitten run (a) goes past the exit-2 stop because its transcript is one word, (b) shows quiet-gaps.mjs, fill-frames.mjs and sheets.mjs among the commands, with no home-made tiler, (c) returns a pack with beats, interpretation, what was caught and missed, and an opinion; the tech video still returns claims and spill. Aya pastes the command list; her verdict goes under DECISIONS in her words

## ASK
- Settled (default kept, Aya approved the runs): "barely heard" is under 5 words.
- Settled (default kept, Aya approved the runs): just watch picks itself for claim-free videos, says so in one line, spill on request.

## DECISIONS
- Mode: build-kit. From Aya's claude.ai cat test, 2026-12-08; the cloud Claude's own report named the bugs.
- CHANGED (step 3): a fake ffmpeg script cannot be spawned on Windows without a shell, so tests/ffmpeg.test.mjs hands engineFfmpeg a candidate list and a fake filter probe, and the grid-only sheets test uses APANIH_NO_LABELS. No font now also means grid-only sheets instead of a failure.
- CHANGED (step 4): column letters sit at the right end of each third in the top strip, not centred, so the time on the left never runs into "A" (portrait cells are 360 px wide). Each snapshot's size is read, so mixed engine/fill snapshot sizes each get their own fit.
- CHANGED (after step 4): Codex hit its usage limit (until 2027-01-03) and Aya has no resets left, so Grok (locked down, from an empty folder) reviewed the pre-check fix; on step 5 Grok timed out twice (9 KB, then 3 KB), so Gemini reviewed step 5's code part (APPROVE, weighed lightly) beside both new guards shown failing on a stale version.
- Local pre-check (from the Silent Eyes session), run after step 4 on this PC with the barking kitten https://vt.tiktok.com/ZSsEvewuS/: exit 2, label "id not proven", failed exactly same-video + content-match, same-title passed. Local Whisper heard 16 words of made-up prices ("$10.00", "$15.00") over the barks, verdict "speech", so here the run reaches the eyes through the vouch rule, not the barely-heard rule (claude.ai heard one "Oh"). quiet-gaps, fill-frames (116 at 4/s) and sheets (13 sheets) all ran; the caption "This kitten grew up with dogs and now she barks" is fully readable with labels in the margin. CHANGED: just watch now calls a repeated line nothing on screen explains a likely mishearing, not speech, so the pack never quotes "$10.00" as said. The pack itself was not written here; that is step 6.

- Step 6, 2026-12-09, Aya's claude.ai runs on 0.4.0. Kitten (Olive): went past the exit-2 stop on its own; the transcript came back "I… I… I…" and the new mishearing rule set it aside; the pack had beats with grid cells, what it seems to be, caught and missed (the bark named as missed), and an opinion in its own voice; "Read 13 files" matches the 13 sheets (command list not seen). Tech video (summer_exe's deskbot, sponsored): stayed in spill; claims checked against primary sources, one outdated point, quiet parts none, the sound limit adapted to a voice, single-model line, five shapes, filter last, sideways offers. Its commands show the eye scripts and quiet stretches, then sheets screen_01–07.jpg from sheets.mjs; no home-made tiler.
- Aya's verdict: "idk tbh i like the length enough. i like it both. theyre decent. im not picky with what i watch. youre not making a book report. im sending you a brainrot." Length stays as it is.

## LATER
- Small polish, if it ever bothers anyone: say "I just watched it" in the first line when just watch picks itself; run watch the screen only when asked (the tech run laid out all 55 s on its own); give every spill shape all its rows (shape 5 lacked breaks first and upkeep).
- Whisper makes up words over animal sounds and music ("$10.00" over barks), and the engine's junk check passes them as speech; a run-side flag for a short repeated line could catch it before the exit rules.
- Shrink a part-empty last sheet instead of padding it with black cells.

## NOTED
- Step 4 (Codex): no test mixes snapshot sizes in one sheet; the label test proves the time and row 1 only, not A/B/C or rows 2–3 (the sample sheet shows them by eye).

## WHERE IT STANDS
Finished 2026-12-09. Steps 1–6 done; v0.4.0 tagged and pushed; Aya's claude.ai verdict is under DECISIONS.
