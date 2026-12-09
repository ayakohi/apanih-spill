#!/usr/bin/env bash
# Builds the claude.ai skill zip for apanih-in-chat: its SKILL.md plus the eyes and ears scripts, copied from this
# repo so both sides run the same code. Run from Git Bash in this folder: bash build-chat-zip.sh [out.zip]
# Default output: F:/Downloads/apanih-in-chat.zip. Uses Windows tar.exe (forward-slash entries; claude.ai
# rejects backslash paths).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-F:/Downloads/apanih-in-chat.zip}"
SCRIPTS=(quiet-gaps.mjs fill-frames.mjs sheets.mjs engine-ffmpeg.mjs platform.mjs sounds.mjs sounds.py)
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/apanih-in-chat/scripts"
cp "$HERE/chat/apanih-in-chat/SKILL.md" "$WORK/apanih-in-chat/"
for f in "${SCRIPTS[@]}"; do cp "$HERE/$f" "$WORK/apanih-in-chat/scripts/"; done
rm -f "$OUT"
( cd "$WORK" && /c/Windows/System32/tar.exe -a -c -f "$(cygpath -w "$OUT")" apanih-in-chat )
LIST="$(/c/Windows/System32/tar.exe -t -f "$(cygpath -w "$OUT")")"
echo "$LIST"
[[ "$LIST" == *'\'* ]] && { echo "FAIL: backslash in zip entries"; exit 1; }
for f in SKILL.md "${SCRIPTS[@]/#/scripts/}"; do grep -qx "apanih-in-chat/$f" <<<"$LIST" || { echo "FAIL: $f missing from zip"; exit 1; }; done
# The zipped SKILL.md is the one meant: the changelog's newest version, with the just-watch section.
VER="$(grep -m1 -oE '^## [0-9]+\.[0-9]+\.[0-9]+' "$HERE/CHANGELOG.md" | cut -c4-)"
ZSKILL="$(cd "$WORK" && rm -rf chk && mkdir chk && cd chk && /c/Windows/System32/tar.exe -x -f "$(cygpath -w "$OUT")" apanih-in-chat/SKILL.md && cat apanih-in-chat/SKILL.md)"
grep -q "  version: \"$VER\"" <<<"$ZSKILL" || { echo "FAIL: zipped SKILL.md is not version $VER"; exit 1; }
grep -q '^## 5W\. Just watch' <<<"$ZSKILL" || { echo "FAIL: zipped SKILL.md has no just-watch section"; exit 1; }
echo "zip ok: $OUT (version $VER, just watch in)"
