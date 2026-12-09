# apanih-spill

*by ayakohi and Cygnus* · version 0.5.2 · [changelog](CHANGELOG.md)

Paste a video link in Claude Code and get its shape first: what it says, which claims hold up, then what it could become, as several different shapes, each stress-tested, with the principles underneath and a few sideways offers. Comparing it with what you already have comes last, as a filter, never a gate.

It runs [Apanih](https://github.com/SolanceLab/apanih) by House of Solance, unchanged, and adds **spill mode** as the default. Spill mode was made by Aya for Apanih's claude.ai chat skill (`apanih-in-chat`, merged into Apanih 0.2.0); this is its Claude Code home. Quick mode, Apanih's own one-verdict pack, is still there on request. **Just watch** is for videos with nothing to check (pets, memes, skits): what happens beat by beat, what it seems to be, what the watching caught and missed, and the model's own take. It picks itself when a video makes no checkable claims.

## Setup (Windows)

- Node 22 or newer, Python, Git Bash.
- `python -m pip install --user "yt-dlp[curl-cffi]"` (the extra lets yt-dlp read TikTok)
- `git clone https://github.com/SolanceLab/apanih.git ~/.apanih/engine && git -C ~/.apanih/engine checkout 9edb039`
- `uv tool install --python 3.12 whisper-ctranslate2` (a light local Whisper, MIT; about 270 MB plus its speech model)
- The ears' sound model, 16 MB, into `~/.apanih/models/`: the skill's setup downloads the pinned copy and checks its sha256 (it asks first).

`win-launch.mjs` runs the engine on Windows: Apanih starts `npx` without a shell, and Windows only has `npx.cmd`, so the launcher points that one call at npm's own `npx-cli.js`. Apanih's code stays unchanged.

## How a link travels

```mermaid
flowchart TD
    L([Paste a video link]) --> E

    subgraph APANIH["Apanih's engine, by House of Solance (unchanged)"]
        E[Download, transcript, snapshots, on-screen text]
    end

    W[whisper-env.sh<br/>light local Whisper] -. speech without captions .-> E
    E --> X{How did it go?}

    X -- exit 0 --> Q
    X -- "exit 2, wordless clip<br/>(no speech, hashtag caption)" --> Q
    X -- any other failure --> D[Short degraded pack, stop]

    subgraph EYES["Silent eyes (ours)"]
        Q[2b Quiet parts<br/>quiet-gaps.mjs finds stretches of 4 s+ with no speech]
        Q -- sparse stretch --> F[fill-frames.mjs<br/>1 snapshot a second, exact times]
        F --> S[sheets.mjs<br/>9 snapshots per image, time + A1…C3 grid]
        M[2c Screen modes, on request<br/>watch the screen: 1/s · moment: 4/s, up to 30 s] --> F
        S -. too small to read .-> Z[zoom one grid cell]
    end

    Q --> C[3 Claims checked<br/>the screen counts as evidence]
    S --> C
    C --> SP[4S Spill, the default<br/>shapes, stress test, Codex, sideways offers, filter last]
    C --> QK[4Q Quick, on request<br/>one fit verdict]
    C --> JW[4W Just watch, no claims to check<br/>beats, interpretation, caught and missed, opinion]
    JW --> P
    SP --> P([5 The pack, the one file kept])
    QK --> P
    Q -- wordless clip: just watch --> JW
```

## Silent eyes

Apanih reads words first: frames reach the model only when there are too few words. So whatever happens on screen while nobody talks, or while the talk is about something else, would go unseen. Silent eyes are the skill's own scripts for looking there. Anne's engine is untouched.

- **Speech without captions.** `whisper-env.sh` hands Apanih's engine the light Whisper (`base` model, on the CPU), so a video with speech but no captions still gets a transcript. Without it installed, runs still work and the pack says the speech was not transcribed.
- **Quiet parts (automatic).** After each run, `quiet-gaps.mjs` lists every stretch of 4 s or more without speech, with the snapshots the engine saved inside it. A stretch with fewer than one snapshot per 3 s is "sparse" and gets filled at one a second. The pack describes each stretch: time, what is on screen, and where on the frame.
- **Wordless clips.** A clip with no speech and a caption of mostly hashtags fails Apanih's identity check by design (exit 2). When those are the only failures, the skill still looks at its quiet parts, labelled "id not proven", and just watches; no claims, no spill. A transcript of fewer than 5 words (one "Oh") counts as barely heard, so it goes the same way. When only the identity checks failed on a clip with real speech, the snapshots settle it: if they match the title and caption, the run carries on, labelled "id not proven; the picture matches the caption"; if not, you are asked once whether it is the video you meant. A video Apanih proved to be a different one always stops.
- **Watch the screen (ask for it).** "Watch the screen": the whole video, or a range, at one snapshot a second, with what is said at each moment beside it.
- **Moment (ask for it).** "Follow the clicks at 0:12–0:18": up to 30 s at four snapshots a second, narrated beat by beat as time · grid cell · what moves.
- **The tools underneath:**
  - `fill-frames.mjs` pulls snapshots for a time range at exact source-video times. It downloads once per run with yt-dlp, or only the range for videos over 10 minutes, and uses the ffmpeg that comes with Apanih's engine.
  - `sheets.mjs` lays them out 3×3 per image, each with its time and an A1…C3 grid (columns A–C left to right, rows 1–3 top to bottom), and can zoom one cell at full size.

## Ears

Words reach the model through the transcript; everything else in the audio used to be lost. The ears are `sounds.mjs`: on every run that reaches the eyes, it runs Google's YAMNet sound tagger over the video's audio, in the Python that already holds the light Whisper (no new packages; one 16 MB model), and writes `sounds.md`:

- **Background stretches**, eg. "0:07–0:31 · background · music, loud".
- **Sound events**, eg. "0:11.0 · sounds like a bark, or a cough". Room sounds, silence, very quiet frames and weak guesses are dropped; the most specific name wins ("a bark", not "an animal").

The skill blends them with what it read and saw: the transcript decides whether someone is talking, the ears say what is under or between the words, the eyes say who is talking (a mouth on screen means on camera, no mouth means a narrator), and singing under words marks them as probably lyrics. In just watch, each beat carries its marks in brackets: "0:15.0 · A2 · big open mouth · [sounds like a bark, or a cough]". The model lives in `~/.apanih/models/` (outside this repo); without it, or without the light Whisper, the pack says "ears skipped" and everything else runs as before.

## What the eyes and ears catch

So you know what a pack can and can't tell you:

- **Times.** Snapshot times are exact, to the millisecond. The edges of a quiet stretch are estimates: the engine gives each spoken line's start, and its end is guessed from its length.
- **Flashing subtitles.** TikTok-style subtitles that flash one word at a time are caught as they pass, not word for word. At one snapshot a second you get the gist; a moment (4 a second) catches more of them. The transcript usually has the words anyway.
- **Quick movements.** Something that happens between two snapshots (a wiggle, a blink, a fast click) can be missed at one a second. Ask for a moment on that stretch.
- **"Quiet" means quiet in the transcript.** If the transcript stops early, a stretch marked quiet may still have someone talking; the subtitles on screen will show it, and the pack says so.
- **Long videos.** Watch the screen covers up to 4 minutes per ask, and a moment up to 30 s. Videos over 10 minutes download only the range asked for, and their snapshot times are marked approximate.
- **Wordless clips.** A clip with no speech and a caption of hashtags can't be proven to be the right video. You get just watch, labelled "id not proven". When the snapshots show someone talking or subtitles running, the speech just wasn't captured: you still get claims and spill, marked "on-screen only".
- **Sheet labels.** Each snapshot's time, A B C and 1 2 3 sit in a black margin around it, never on the picture, so captions on screen stay readable.
- **Sounds.** The eyes see a mouth open, not the bark; the ears hear it, as a guess: every event reads "sounds like". They name the nearest of the 521 sounds they know, so a kitten's raspy bark can read "a cough": the eyes settle what it most likely was.
- **A voice under loud music.** The ears lose a voice under loud music, so the transcript decides who is talking; the ears say what plays under the words.
- **Sung or said.** A mark that names singing flags the words under it as probably lyrics. Narration over a song with lyrics is untested.
- **Short and quiet sounds.** The ears listen in windows of about a second, every half second, and skip anything quieter than −40 dB, so a tiny click can blur into its neighbours or go unnamed.
- **Ears skipped.** With no sound model, a model that fails its sha256 check, or no light Whisper, the pack says "ears skipped" and why; a joke that lives in the audio then comes through only if the transcript caught it.
- **Snapshot rates.** 0.5, 1, 2, 4, 5 or 8 a second, so every snapshot time stays exact.
- **Comments.** TikTok comment text needs an Apify token, which this skill leaves off, so the pack only knows how many comments there are.
- **Where it runs.** The eyes scripts work on Windows, Mac and Linux: `platform.mjs` picks the label font and the Python command for each, and `engine-ffmpeg.mjs` finds the engine's ffmpeg in the npx cache, preferring one that can draw text (a system ffmpeg when the engine's cannot). Without one, sheets carry the grid only, say "no labels", and the times live in `sheets.json`. Tested on Windows; Mac and Linux are untested so far. The skill's own setup commands (Git Bash, `win-launch.mjs`, `whisper-env.sh`) are Windows-shaped.

## On claude.ai

`chat/apanih-in-chat/` is the claude.ai copy: Apanih in a cloud chat sandbox. It offers a first-timer two plain choices, **just watch** or **unpack it** (spill, the default), with "short" (quick) on request, and has the wordless rule, the eyes, the ears, and both screen modes. `bash build-chat-zip.sh` packs its SKILL.md with the eyes and ears scripts from this folder into `F:/Downloads/apanih-in-chat.zip` for upload, so both sides run the same code. It can only download from sites its allowlist reaches, so the first thing it does, before any download, is check them all in one go and tell you what's missing.

**Sites to allow on claude.ai** (in a web browser: Settings → Capabilities, allowed domains; a change applies to new chats):

| For | Allow |
|---|---|
| TikTok | `vt.tiktok.com`, `vm.tiktok.com`, `tiktok.com`, `www.tiktok.com`, `m.tiktok.com`, `*.tiktokcdn.com`, `*.tiktokv.com` |
| YouTube | `youtube.com`, `www.youtube.com`, `youtu.be`, `*.googlevideo.com`, `*.ytimg.com` |
| Speech-to-text and the ears (the light Whisper's and YAMNet's models) | `huggingface.co`, `*.hf.co`, `*.huggingface.co` |

Without the Hugging Face sites the video still gets unpacked, but speech without captions isn't transcribed (TikTok usually gives a sandbox no captions), and the ears are skipped.

## Check

- `node check.mjs`: the skill and this README say what they promise.
- `node --test`: tests for quiet-gaps, fill-frames, sheets, platform, the ears (merge rules on made-up frames; with the model present, a real run on a test tone and the soft failures), and one end-to-end flow (quiet stretch → fill → sheets).
- `bash build-chat-zip.sh <out.zip>`: builds the claude.ai zip and checks its entries.
- `bash tests/whisper-smoke.sh` and `bash tests/engine-whisper.sh` (Git Bash, Windows): the light Whisper transcribes a spoken clip, alone and through Apanih's pinned engine.

## Credit and licence

Made by **ayakohi and Cygnus**. Apanih is by Anne Solance and Chadrien, [House of Solance](https://github.com/SolanceLab), built on mcp-video-analyzer by guimatheus92 (MIT). The ears use Google's YAMNet sound tagger (Apache 2.0), in the ONNX copy at [audiomagic/yamnet-onnx](https://huggingface.co/audiomagic/yamnet-onnx), pinned to one revision and sha256.

Apanih is licensed under the PolyForm Noncommercial License 1.0.0: https://polyformproject.org/licenses/noncommercial/1.0.0

Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
