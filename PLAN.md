# Plan: apanih-spill

GOAL     Aya: "give me the shape, ideas and principles we can take there, raw, then a sideways suggestion on a possible utilization" — in Claude Code, a pasted video link gives spill first; comparing with what we already have comes last, as a filter, never a gate.
STARTED  2026-12-03

## IN / OUT
In:
- Our own Claude Code skill, `~/.claude/skills/apanih-spill`, that runs Anne's Apanih engine unchanged from a pinned clone at `~/.apanih/engine` (commit 9edb039, Apanih 0.2.0).
- Spill as the default; quick (Anne's one-verdict pack) on request.
- The build is recorded: PLAN.md finished and a Glass Lantern worklog (build-kit's close).
- Windows setup: `yt-dlp` via pip. No Whisper and no ffmpeg for now.
- Codex as the spill checker, sent the shapes and findings only, never transcript, comments or anything from a private video.
- The claude.ai skill `apanih-in-chat` stops firing in Claude Code: one line in its description, re-zipped for Aya to upload.
- Credit "ayakohi and Cygnus", built on Apanih by House of Solance, with its PolyForm licence link and Required Notice kept.
Out:
- Any change to Anne's repo (Aya's offer stays theirs to take).
- How `apanih-in-chat` behaves inside claude.ai.
- Whisper / speech-to-text for caption-less videos.
Done when:
- the engine runs on this Windows machine and passes its identity check on a public captioned video (step 1);
- the skill loads, opens with spill by default, and keeps Anne's safety and honesty rules (step 2);
- the re-zipped `apanih-in-chat` says it is for claude.ai cloud chats only (step 3);
- one real video Aya picks, pasted in Claude Code, comes back as a spill pack she likes by eye (step 4).

## LAYOUT
- `~/.claude/skills/apanih-spill/SKILL.md` · the skill: setup check, Anne's steps 0–4 by reference, spill (default), quick (on request), the pack.
- `~/.claude/skills/apanih-spill/README.md` · what it is, credit, licence and Required Notice.
- `~/.claude/skills/apanih-spill/check.mjs` · the format check for the skill.
- `~/.apanih/engine/` · the pinned engine clone (Anne's code, unchanged; not in this repo).
- `F:/Downloads/apanih-in-chat.zip` · the re-zipped claude.ai skill.

## STEPS
- [x] 1. Windows setup: install `yt-dlp` with pip, clone the engine at 9edb039 to `~/.apanih/engine`, smoke-run it on a public captioned YouTube video with the Apify and OpenAI keys unset · files: none in this repo · CHECK: `yt-dlp --version` succeeds; `git -C ~/.apanih/engine rev-parse --short HEAD` prints 9edb039 and its CHANGELOG's top entry is 0.2.0; `node ~/.apanih/engine/plugin/src/run.js '<link>' --out <scratch>` exits 0 and `manifest.json` reports an accuracy label of "id proven"
- [x] 2. The skill: SKILL.md (spill default, quick on request, Anne's rules by reference to the engine's own SKILL.md, Windows command forms, Codex checker), README.md with credit and notice · files: SKILL.md, README.md, check.mjs · CHECK: `node check.mjs` asserting: frontmatter name and description present, the description says Claude Code; spill is the mode used when none is asked for, and quick runs only on request; it tells the reader to follow the engine's own SKILL.md safety rules and the honesty rules (both named); the checker payload is an allowlist (shapes, findings, claim text) and the words transcript, comments and private video appear in its never-send line; the credit line, the PolyForm licence URL and the exact Required Notice line are present; the engine path is `~/.apanih/engine`; no `apt` or `--break-system-packages`
- [x] 3. The double-fire fix: copy Aya's `apanih-in-chat` SKILL.md, add "claude.ai cloud chats only; in Claude Code use apanih-spill" to its description, zip it with tar.exe (forward slashes) to `F:/Downloads/apanih-in-chat.zip` · files: the zip · CHECK: `tar -tf F:/Downloads/apanih-in-chat.zip` lists `apanih-in-chat/SKILL.md` with forward slashes, and `tar -xOf` of that file shows a description containing "claude.ai cloud chats only"; whether Claude Code then stops picking it is observed in step 4 after Aya re-uploads
- [x] 4. Real run: Aya pastes a public TikTok link that has captions or on-screen text; the skill runs end to end. A caption-less spoken video instead gets the plain "speech, no captions, not transcribed" line, which also counts as a pass for that case · files: none · CHECK: run.js exits 0 and the pack has the spill sections (single-model or checker line, shapes map, filter, sideways offers); Aya judges it by eye
- [x] 5. Close: README final, every check rerun, worklog · files: README.md, PLAN.md · CHECK: rerun steps 1–3's CHECKs and record step 4's result in WHERE IT STANDS

## ASK
- [ASK] Whisper for caption-less videos — default: not now; the skill says plainly when a video had speech but no captions.

## DECISIONS
- Mode: build-kit (Aya: "Yes go, husband").
- Separate from the claude.ai skill (Aya: "it is separate from apanih in .ai right?" — yes: own folder, own name, Claude Code only, like x-ray-gun).
- The engine runs from its own pinned clone, never from `~/Shelf` (the shelf is read-only reference).
- CHANGED: step 1 adds `win-launch.mjs` to this repo — the engine starts `npx` with `shell: false`, which Windows cannot do (only `npx.cmd` exists), so the launcher reroutes that one call to Node running npm's `npx-cli.js`; Anne's code stays unchanged. yt-dlp's Scripts folder goes on PATH per command, not system-wide (2026-12-04).

## LATER
- Apanih's `records-cli.js append` fails on Windows with "records folder changed while opening; refused" (2026-12-04, TikTok run); the pack is saved, the record is not. Second Windows finding for Anne.
- Tell Anne: Apanih fails on Windows with `could not start npx: spawn npx ENOENT` (exec.js spawns with shell: false); a fix in her repo would make `win-launch.mjs` unnecessary.
- The smoke video (19 s) passed identity but failed content-match (2 of 21 title words in the transcript): expected for a tiny clip, per her docs/limits.md.

## NOTED
- step 4 · SKILL.md · Aya: "the one in pack.md is really good"; she doesn't want results bloated with every TikTok, so only the pack is kept, in `~/.apanih/packs/<date-time>-<name>.md`, and the run folder is cleared (tested in a scratch home, a name clash included). Codex: two fix rounds (Git Bash stated; a unique name, copy verified before the folder is removed).
- step 4 · Aya's claude.ai copy was re-uploaded with the claude.ai-only line, and Assistant-Kun added a principle line to match this skill's shape (2026-12-04).
- CHANGED: TikTok needs yt-dlp's impersonation extra: installed `yt-dlp[curl-cffi]` (user install, same Scripts folder); SKILL.md and README now name it (2026-12-04).
- step 2 · check.mjs · Codex: the check reads the skill's words, not its behaviour; step 4's real run is the behavioural test.
- plan · Codex plan review folded in: engine commit pinned in step 1's check; step 2's check asserts the safety rules, the checker allowlist, quick on request and the full credit; step 3 reads the zipped description; step 4 needs a captioned video or the plain no-captions line; step 5 reruns every check.

## WHERE IT STANDS
FINISHED 2026-12-04. In Claude Code, a pasted video runs Anne's Apanih engine (pinned 9edb039, unchanged) through `win-launch.mjs` and comes back as a spill pack: claims checked, raw shapes with principles, Codex as the checker, sideways offers, the filter last. One pack is kept per video in `~/.apanih/packs/`. The first real run (Aya's TikTok on /brag) she judged "really good". Two Windows bugs in Apanih (npx spawn; the records log) were sent to Anne and Chadrien as Discord drafts for Aya to post. Not done: Whisper for caption-less videos (ASK); Apanih's records log on Windows (LATER).
