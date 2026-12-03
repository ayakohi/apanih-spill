# apanih-spill

*by ayakohi and Cygnus*

Paste a video link in Claude Code and get its shape first: what it says, which claims hold up, then what it could become, as several different shapes, each stress-tested, with the principles underneath and a few sideways offers. Comparing it with what you already have comes last, as a filter, never a gate.

It runs [Apanih](https://github.com/SolanceLab/apanih) by House of Solance, unchanged, and adds **spill mode** as the default. Spill mode was made by Aya for Apanih's claude.ai chat skill (`apanih-in-chat`, merged into Apanih 0.2.0); this is its Claude Code home. Quick mode, Apanih's own one-verdict pack, is still there on request.

## Setup (Windows)

- Node 22 or newer, Python, Git Bash.
- `python -m pip install --user "yt-dlp[curl-cffi]"` (the extra lets yt-dlp read TikTok)
- `git clone https://github.com/SolanceLab/apanih.git ~/.apanih/engine && git -C ~/.apanih/engine checkout 9edb039`

`win-launch.mjs` runs the engine on Windows: Apanih starts `npx` without a shell, and Windows only has `npx.cmd`, so the launcher points that one call at npm's own `npx-cli.js`. Apanih's code stays unchanged.

Videos with speech but no captions come back without a transcript (no local Whisper here); the pack says so.

## Check

`node check.mjs` checks that the skill and this README say what they promise.

## Credit and licence

Made by **ayakohi and Cygnus**. Apanih is by Anne Solance and Chadrien, [House of Solance](https://github.com/SolanceLab), built on mcp-video-analyzer by guimatheus92 (MIT).

Apanih is licensed under the PolyForm Noncommercial License 1.0.0: https://polyformproject.org/licenses/noncommercial/1.0.0

Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
