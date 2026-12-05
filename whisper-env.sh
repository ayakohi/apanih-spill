# Points Apanih's pinned engine at the light local Whisper (whisper-ctranslate2, installed with
# `uv tool install --python 3.12 whisper-ctranslate2`). Source it in Git Bash before running the engine:
#   . ~/.claude/skills/apanih-spill/whisper-env.sh
# When the exe is missing, nothing is set and the engine runs without speech-to-text, as before.
_wbin="$(cygpath -u "$(uv tool dir --bin 2>/dev/null)" 2>/dev/null)/whisper-ctranslate2.exe"
if [ -x "$_wbin" ]; then
  export WHISPER_BIN="$(cygpath -w "$_wbin")"
  export WHISPER_MODEL=base
  export WHISPER_DEVICE=cpu     # without it the CLI picks CUDA on a GPU machine and fails without CUDA libraries
  export WHISPER_COMPUTE=int8
else
  echo "apanih-spill: light Whisper not installed; caption-less speech will not be transcribed" >&2
fi
unset _wbin
