#!/usr/bin/env bash
# Step 2 check: the pinned engine, given the variables from whisper-env.sh, transcribes a clip with
# speech and no captions. Saves the engine's output shape as tests/fixtures/spoken/analyzer.json.
# Run from Git Bash in this folder: bash tests/engine-whisper.sh   (Windows only)
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$HERE/whisper-env.sh" ] || { echo "FAIL: whisper-env.sh missing"; exit 1; }
. "$HERE/whisper-env.sh"
[ -n "${WHISPER_BIN:-}" ] || { echo "FAIL: whisper-env.sh did not set WHISPER_BIN"; exit 1; }
NPX="$(dirname "$(command -v node)")/node_modules/npm/bin/npx-cli.js"
# Fetch the pinned engine first, so its bundled ffmpeg is in the npx cache on a fresh machine.
node "$NPX" -y mcp-video-analyzer@0.12.0 analyze --help >/dev/null 2>&1 || true
FF="$(find "$LOCALAPPDATA/npm-cache/_npx" -path '*ffmpeg-static/ffmpeg.exe' 2>/dev/null | head -1)"
[ -n "$FF" ] || { echo "FAIL: the engine's ffmpeg not found; the engine download failed"; exit 1; }
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
WAV="$(cygpath -w "$WORK/fox.wav")"; MP4="$(cygpath -w "$WORK/fox.mp4")"
powershell.exe -NoProfile -Command "Add-Type -AssemblyName System.Speech; \$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; \$s.SetOutputToWaveFile('$WAV'); \$s.Speak('The quick brown fox jumps over the lazy dog.'); \$s.Dispose()"
"$FF" -loglevel error -f lavfi -i color=black:s=320x240:d=4 -i "$WAV" -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac "$MP4"
env -u OPENAI_API_KEY node "$NPX" -y mcp-video-analyzer@0.12.0 analyze "$MP4" --out "$(cygpath -w "$WORK/frames")" > "$WORK/analyzer.json" 2> "$WORK/engine.log" || { echo "FAIL: engine exited non-zero"; tail -5 "$WORK/engine.log"; exit 1; }
node -e '
const a = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const said = (a.transcript || []).map((t) => t.text).join(" ");
if (!/fox/i.test(said)) { console.error("FAIL: no \"fox\" in the engine transcript:", JSON.stringify(a.transcript), a.warnings || ""); process.exit(1); }
' "$WORK/analyzer.json"
mkdir -p "$HERE/tests/fixtures/spoken"
# Keep the shape, not this machine's temp paths.
node -e '
const fs = require("fs"); const [src, dst, work] = process.argv.slice(1);
const txt = fs.readFileSync(src, "utf8").split(JSON.stringify(work).slice(1, -1)).join("<run>");
fs.writeFileSync(dst, txt);
' "$WORK/analyzer.json" "$HERE/tests/fixtures/spoken/analyzer.json" "$(cygpath -w "$WORK")"
echo "check ok: the engine transcribed caption-less speech with the light Whisper"
