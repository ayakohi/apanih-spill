#!/usr/bin/env bash
# Step 1 check: the uv-installed whisper-ctranslate2 transcribes a spoken clip.
# Run from Git Bash: bash tests/whisper-smoke.sh   (Windows only: uses Windows speech synthesis)
# --device cpu: without it the CLI picks CUDA when a GPU is present and fails without the CUDA libraries.
set -euo pipefail
BIN="$(cygpath -u "$(uv tool dir --bin)")/whisper-ctranslate2.exe"
[ -x "$BIN" ] || { echo "FAIL: whisper-ctranslate2 not installed at $BIN"; exit 1; }
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
WAV="$(cygpath -w "$WORK/fox.wav")"
powershell.exe -NoProfile -Command "Add-Type -AssemblyName System.Speech; \$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; \$s.SetOutputToWaveFile('$WAV'); \$s.Speak('The quick brown fox jumps over the lazy dog.'); \$s.Dispose()"
PYTHONUTF8=1 "$BIN" "$WAV" --model base --device cpu --compute_type int8 --output_format json --output_dir "$(cygpath -w "$WORK")" >/dev/null 2>&1
grep -qi "fox" "$WORK/fox.json" && echo "check ok: whisper transcribed the spoken clip" || { echo "FAIL: no 'fox' in transcript"; cat "$WORK/fox.json"; exit 1; }
