# apanih-spill

*by ayakohi and Cygnus*

Paste a video link in Claude Code and get its shape first: what it says, which claims hold up, then what it could become, as several different shapes, each stress-tested, with the principles underneath and a few sideways offers. Comparing it with what you already have comes last, as a filter, never a gate.

It runs [Apanih](https://github.com/SolanceLab/apanih) by House of Solance, unchanged, and adds **spill mode** as the default. Spill mode was made by Aya for Apanih's claude.ai chat skill (`apanih-in-chat`, merged into Apanih 0.2.0); this is its Claude Code home. Quick mode, Apanih's own one-verdict pack, is still there on request.

## Setup (Windows)

- Node 22 or newer, Python, Git Bash.
- `python -m pip install --user "yt-dlp[curl-cffi]"` (the extra lets yt-dlp read TikTok)
- `git clone https://github.com/SolanceLab/apanih.git ~/.apanih/engine && git -C ~/.apanih/engine checkout 9edb039`
- `uv tool install --python 3.12 whisper-ctranslate2` (a light local Whisper, MIT; about 270 MB plus its speech model)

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
    SP --> P([5 The pack, the one file kept])
    QK --> P
    Q -- wordless clip: describe only --> P
```

## Silent eyes

Apanih reads words first: frames reach the model only when there are too few words. So whatever happens on screen while nobody talks, or while the talk is about something else, would go unseen. Silent eyes are the skill's own scripts for looking there. Anne's engine is untouched.

- **Speech without captions.** `whisper-env.sh` hands Apanih's engine the light Whisper (`base` model, on the CPU), so a video with speech but no captions still gets a transcript. Without it installed, runs still work and the pack says the speech was not transcribed.
- **Quiet parts (automatic).** After each run, `quiet-gaps.mjs` lists every stretch of 4 s or more without speech, with the snapshots the engine saved inside it. A stretch with fewer than one snapshot per 3 s is "sparse" and gets filled at one a second. The pack describes each stretch: time, what is on screen, and where on the frame.
- **Wordless clips.** A clip with no speech and a caption of mostly hashtags fails Apanih's identity check by design (exit 2). When those are the only failures, the skill still looks at its quiet parts, labelled "id not proven", and only describes; no claims, no spill.
- **Watch the screen (ask for it).** "Watch the screen": the whole video, or a range, at one snapshot a second, with what is said at each moment beside it.
- **Moment (ask for it).** "Follow the clicks at 0:12–0:18": up to 30 s at four snapshots a second, narrated beat by beat as time · grid cell · what moves.
- **The tools underneath:**
  - `fill-frames.mjs` pulls snapshots for a time range at exact source-video times. It downloads once per run with yt-dlp, or only the range for videos over 10 minutes, and uses the ffmpeg that comes with Apanih's engine.
  - `sheets.mjs` lays them out 3×3 per image, each with its time and an A1…C3 grid (columns A–C left to right, rows 1–3 top to bottom), and can zoom one cell at full size.

## Check

- `node check.mjs`: the skill and this README say what they promise.
- `node --test`: tests for quiet-gaps, fill-frames, sheets, and one end-to-end flow (quiet stretch → fill → sheets).
- `bash tests/whisper-smoke.sh` and `bash tests/engine-whisper.sh` (Git Bash, Windows): the light Whisper transcribes a spoken clip, alone and through Apanih's pinned engine.

## Credit and licence

Made by **ayakohi and Cygnus**. Apanih is by Anne Solance and Chadrien, [House of Solance](https://github.com/SolanceLab), built on mcp-video-analyzer by guimatheus92 (MIT).

Apanih is licensed under the PolyForm Noncommercial License 1.0.0: https://polyformproject.org/licenses/noncommercial/1.0.0

Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
