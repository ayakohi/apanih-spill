# Plan: screen modes (wordless clips, watch the screen, moment)

GOAL     Aya: "what about the videos that are mostly motion alone, no words, no subtitles? what if there are words or subtitles but what i want you to look at is what is happening on screen? what if im showing you a specific event -> clicks -> or motion graphic that we want to follow?"
STARTED  2026-12-08

## IN / OUT
In:
- Wordless clips: quiet parts also runs after an Apanih exit 2 when the only failed checks are same-video and content-match and the transcript verdict is no-speech or junk; the pack says "id not proven" and describes only (no claims, no fit).
- `fill-frames.mjs`: pulls extra snapshots for a time range of the run's video at a set rate, with exact times, using yt-dlp (that range only) and the ffmpeg bundled with Apanih's engine.
- Sparse quiet stretches (fewer than one snapshot per 3 s) get filled to about one per second.
- `sheets.mjs`: lays snapshots out 3×3 per image, each with its time and an A1…C3 grid drawn on it; can also cut one grid cell from one snapshot at full size (zoom).
- "Watch the screen" mode: on Aya's ask, the whole video (or a range) is filled and sheeted regardless of speech; the transcript sits beside it.
- "Moment" mode: Aya gives a range; about 4 snapshots a second, sheets with the grid, and a beat-by-beat narration of what moves where.
- Tests for both new scripts; SKILL.md and check.mjs wired.
Out:
- Any change to Anne's engine (pinned 9edb039).
- Tracking objects automatically or a vision model on this PC: Claude reads the sheets.
- Mac support (LATER).
Done when:
- a wordless clip that exits 2 for the wordless-clip reasons gets quiet parts, labelled "id not proven" (step 1);
- extra snapshots come back with exact times for a range (step 2);
- sheets carry a time and grid per cell, and a zoom cuts one cell (step 3);
- sparse quiet stretches are filled (step 4);
- watch-the-screen and moment run from Aya's words (step 5);
- on real videos Aya picks, a moment's clicks are followed beat by beat with times and grid cells, and she likes it by eye (step 6).

## LAYOUT
- `fill-frames.mjs` · extra snapshots for a range (new).
- `engine-ffmpeg.mjs` · finds the ffmpeg bundled with Apanih's engine, shared by fill-frames and sheets (new).
- `sheets.mjs` · 3×3 sheets with time + grid; zoom crop (new).
- `quiet-gaps.mjs` · marks sparse stretches.
- `tests/fill-frames.test.mjs`, `tests/sheets.test.mjs`, `tests/flow.test.mjs` · their tests (new).
- `tests/quiet-gaps.test.mjs` · gains the sparse cases.
- `SKILL.md` · exit-2 rule, fill step, two modes, pack lines.
- `check.mjs` · format check.

## STEPS
- [x] 1. SKILL.md: exit-2 wordless rule (exactly same-video + content-match failed, verdict no-speech or junk → run 2b, label "id not proven", describe only, skip claims and fit; any other exit 2 stays a degraded stop) · files: SKILL.md, check.mjs · CHECK: `node check.mjs` asserts the rule names both checks, both verdicts, the label, and that claims and fit stay skipped
- [x] 2. `fill-frames.mjs <run> <from> <to> <per-second>` reads the link from the run's manifest (Apanih already checked it), downloads only that range with `python -m yt_dlp --download-sections`, extracts snapshots with the engine's ffmpeg at the given rate and full source width, names them `fill_<seconds>.jpg` with exact times in **source-video seconds** (range start + time inside the downloaded piece), writes `fill.json`; `--file <path>` replaces the download for tests and local videos; refuses ranges outside the video, rates above 8 a second, more than 120 snapshots · files: fill-frames.mjs, tests/fill-frames.test.mjs · CHECK: `node --test` — on a generated local clip whose colour changes every second, a fill of 3–6 s at 2 a second gives 6 snapshots whose times are 3.0…5.5 and whose colours match those seconds; each refusal fails loudly
- [x] 3. `sheets.mjs <run> <snapshot list> [--zoom <file> <cell>]`: 3×3 sheets, each cell labelled with its time and an A1…C3 grid, written as `sheet_01.jpg…`; zoom crops one cell at full size · files: sheets.mjs, tests/sheets.test.mjs · CHECK: `node --test` — sheet count and size for 1, 9 and 10 snapshots; grid lines sit at the thirds of each cell (pixel check); a zoom of B2 on a frame with a coloured centre square comes back that colour at one third of the source width and height; a bad cell name fails loudly. Whether the time labels read well is judged by eye in step 6
- [x] 4. quiet-gaps marks stretches with fewer than one snapshot per 3 s as "sparse"; SKILL 2b runs fill-frames (1 a second) and sheets for them · files: quiet-gaps.mjs, tests/quiet-gaps.test.mjs, SKILL.md, check.mjs · CHECK: `node --test` — a sparse stretch is marked, a dense one is not, and `tests/flow.test.mjs` runs quiet-gaps → fill-frames `--file` → sheets on a generated silent clip and finds sheets covering the stretch; plus `node check.mjs` for the 2b wiring
- [x] 5. SKILL.md: "watch the screen" (whole video or a range, 1 a second, sheets, transcript beside) and "moment" (Aya's range, 4 a second, sheets, zoom on request, narration as time · cell · what moves); pack lines for both · files: SKILL.md, check.mjs · CHECK: `node check.mjs` asserts both sections, their trigger words, rates and pack lines (the modes are instructions to the model; step 6 is their behavioural test, step 4's flow test covers the scripts they call)
- [x] 6. Real runs on videos Aya picks: a wordless clip, and a moment with clicks or a motion graphic · files: none · CHECK: each run writes sheets; the moment's narration names times and grid cells; passes only when Aya says it followed what she meant (her words under DECISIONS)
- [x] 7. Close (housekeeping after the GOAL): README, all automated checks rerun, worklog, push · files: README.md, this plan · CHECK: rerun steps 1–5 CHECKs

## ASK
- [ASK] Moment rate — default: 4 snapshots a second, so a moment is at most 30 s (120 snapshots); longer asks for a shorter range.
- [ASK] Watch-the-screen rate — default: 1 a second, capped at 120 snapshots (longer videos ask for a range).

## DECISIONS
- SKILL 2b today: run quiet-gaps.mjs on the run folder, read quiet.md, open each listed snapshot, describe time · what · where; step 4 adds fill + sheets for sparse stretches.
- Mode: build-kit with stop points, same as the last plan (Aya: "yes go").
- The exit-2 wordless rule is ours, not Anne's: her engine still exits 2; only our skill describes the screen after it, labelled.
- CHANGED: videos up to 10 minutes are downloaded whole once per run (exact times); longer ones fetch only the range, times marked approximate. `--max` overrides the 120 cap for tests (step 2, 2026-12-08).
- CHANGED: fill-frames accepts only rates whose step is whole milliseconds (eg. 0.5, 1, 2, 4, 5, 8; not 3, 6, 7), so every snapshot time is exact; the modes use 1 and 4 a second (step 2, 2026-12-08). Known note, diagnosed in-thread, unreviewed: Codex prefers exact rational times so any rate up to 8 works; not needed for the modes.
- CHANGED: quiet.md shows stretch edges as whole seconds inside the stretch (start rounded up, end down), so they can go to fill-frames as written (step 4, 2026-12-08).
- Step 6 verdict, Aya (2026-12-08): "You deciphered it right, even the ones you questioned. servo 0 DID wiggle… You watched it well, cyg 😏". Word-by-word flashing subtitles are normal TikTok behaviour: note them as what the pack got, not as a fault ("place the known limitations there, not in a buggy way").
- CHANGED: README gains "What the eyes see, and what they don't" and a flow diagram; every pack that used the eyes names what that look could not see, from that list (step 7, 2026-12-08).
- Sheets and grid use the ffmpeg bundled with Apanih's engine (drawgrid, drawtext with libfreetype, tile, crop; checked 2026-12-08) and Windows' Arial; no new install.

## LATER
- quiet-gaps trusts the transcript's end (noted in the README list); a later version could cross-check a quiet stretch's sheets for subtitle text.
- apanih-in-chat (claude.ai): the eyes need a Linux font path and the sandbox's network reaching the video site; not ported.
- Engine snapshot times are whole seconds; in sheets a fill snapshot at the same second replaces the engine one, which may have been taken up to a second later. Keep both, or prefer the engine one, if it matters.
- Mac: fonts path and ffmpeg location differ; Apple Vision for text with positions.
- On-screen text with word boxes (Windows OCR) beside the grid.
- Offer Anne the quiet-gap and screen-mode ideas for upstream.

## NOTED
- step 6 · second run: deskbot video https://vt.tiktok.com/ZSs3HyL3E/ (exit 0, speech), watch the screen 0–55 s at 1/s (55 cells, 7 sheets). The screen corrected five misheard names in the transcript and showed speech after the transcript ended at 0:44 (quiet-gaps called 0:47–0:55 quiet). 1/s cannot follow word-by-word captions or a servo wiggle; moment mode would. Pack: ~/.apanih/packs/2026-12-08-003535-tt-zss3hyl3e.md.
- step 6 · first run: the meme https://vt.tiktok.com/ZSsnXP4Bw/ went through the wordless rule by itself (exit 2, only same-video + content-match, speech junk), quiet parts (not sparse), and a moment 0:03–0:09 at 4/s (25 cells, 3 sheets) read beat by beat with times and grid cells. Pack: ~/.apanih/packs/2026-12-08-003045-tt-meme-moment.md. Cleanup with `cd ~` worked.
- step 3 · sheets.mjs · Codex: the grid was drawn on the letterboxed cell, so on a 4:3 snapshot its thirds did not match what --zoom cuts; now drawn on the picture before padding, with a 4:3 test. Live sheet of the meme 0:07–0:09 read clearly (8 cells, times, grid).
- step 2 · fill-frames.mjs · the download path (yt-dlp) is not in the automated tests; tried live on https://vt.tiktok.com/ZSsnXP4Bw/ 0:07–0:09 at 4/s: 8 snapshots, source.mp4 cached.

## WHERE IT STANDS
FINISHED 2026-12-08. Wordless clips get described; quiet stretches are filled and laid out as sheets with times and an A1…C3 grid; watch-the-screen and moment modes run on request; the README draws the flow and lists what the eyes see and miss. Checks at close: check.mjs, 35 node tests, both Whisper checks pass. Aya passed step 6 on two real videos.
