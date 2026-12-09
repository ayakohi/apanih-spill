# Changelog

apanih-spill, by ayakohi and Cygnus. Runs [Apanih](https://github.com/SolanceLab/apanih) by House of Solance, unchanged.

## 0.5.2 — 2026-12-09
- **The picture settles an unproven id:** when Apanih cannot prove a video's identity (usual on TikTok) and the transcript does not match the caption, the snapshots are compared with the title and caption. A match carries on without asking ("id not proven; the picture matches the caption"); only a mismatch asks you. A "different video" label always stops, in this rule and the wordless one. Found on Olive's 0.5.1 run: Whisper's made-up "thank you, sis" lines tipped her clip out of the wordless rule and into a question.

## 0.5.1 — 2026-12-09
- **A menu a first-timer can read (claude.ai):** two choices, "Just watch" and "Unpack it" (spill, now the default there), with "short" (quick) on request. Aya, after her first 0.5.0 run: "wtf is #1 and #2 about 😭". Quick was the fit verdict that spill already ends with, so nothing is lost.

## 0.5.0 — 2026-12-09
The ears, shaped from three scratch runs: Olive the barking kitten, a wedding clip, and a motivation short.
- **The ears:** `sounds.mjs` runs Google's YAMNet sound tagger over every video that reaches the eyes and writes `sounds.md`: background stretches ("music, loud, from 0:07") and sound events ("sounds like a bark, or a cough"). Every event reads "sounds like", never "is".
- **Clean marks:** room sounds, silence, frames under −40 dB and guesses under 0.3 are dropped; the most specific name wins; a strong second guess from another kind of sound is named too.
- **The blend:** the transcript decides whether someone is talking, the ears say what is under or between the words, the eyes say who (on camera or narrator), and singing marks words as probably lyrics. Just-watch beats carry the marks in brackets.
- **No new packages:** it runs in the Python that holds the light Whisper; the 16 MB model is one pinned download (revision and sha256), and the skill asks first.
- **Fails softly:** no model, a wrong model, no Python or unreadable audio gives "ears skipped: <why>", and the rest of the run is as in 0.4.0.
- **claude.ai:** `apanih-in-chat` gets the ears too; the zip ships `sounds.mjs` and `sounds.py`.

## 0.4.0 — 2026-12-08
From Aya's claude.ai test with a silent barking kitten (Olive), which broke five things in one second.
- **Just watch:** for videos with nothing to check (pets, memes, skits), or when asked. What happens beat by beat, what it seems to be, what the watching caught and missed, and the model's own opinion in its own voice. No claim checks, no spill shapes. It picks itself for a claim-free video and says so in one line; spill on request.
- **Barely heard counts as unheard:** a transcript of fewer than 5 words (one "Oh") no longer hard-stops a wordless clip.
- **You can vouch:** when only the identity checks failed and the title matched, "yes, that's the video" carries the run on to the eyes, labelled "user-confirmed, id not proven".
- **Made-up speech:** a run of short lines repeated over sounds (Whisper heard "$10.00" in the barks) is called a likely mishearing, never quoted as said.
- **Bundled scripts only:** no home-made contact sheets; when a script fails, the skill says so and uses the engine's snapshots.
- **Sheets on any ffmpeg:** the finder prefers an ffmpeg that can draw text (the engine's Linux one cannot); without one, sheets carry the grid only and `sheets.json` keeps every time and position.
- **Labels off the picture:** times, A B C and 1 2 3 sit in a margin around each snapshot, so captions stay readable.
- **Sounds** join the list of what the eyes miss: they see a mouth open, not the bark.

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
