#!/bin/bash
# One-off setup for fill.mjs. Puts a Python environment and the model weights in
# $VOICES_HOME (default ~/.cache/1919-voices), outside the repository. Free and
# local: nothing from the script is ever sent anywhere, only weights come down.
# About 1 GB. Leave out the listening check with --deaf to save half of it.
set -e
home=${VOICES_HOME:-$HOME/.cache/1919-voices}
mkdir -p "$home"
[ -x "$home/venv/bin/python" ] || python3 -m venv "$home/venv"
"$home/venv/bin/pip" install -q supertonic==1.3.1 scipy
[ "$1" = --deaf ] || "$home/venv/bin/pip" install -q faster-whisper kaldi-native-fbank
export HF_HUB_DISABLE_TELEMETRY=1
"$home/venv/bin/python" -I - "$home" "$1" <<'PY'
import sys
from huggingface_hub import snapshot_download
home, deaf = sys.argv[1], sys.argv[2] == '--deaf'
# Pinned to the weights the existing cast was matched with.
snapshot_download('Supertone/supertonic-3', revision='724fb5abbf5502583fb520898d45929e62f02c0b', local_dir=home + '/model',
                  allow_patterns=['onnx/*', 'voice_styles/*', 'LICENSE'])
if not deaf:
    snapshot_download('Systran/faster-whisper-small', local_dir=home + '/whisper', allow_patterns=['*.json', '*.bin', '*.txt'])
    # Tells a scream from a sheep. cry.py keeps the takes this one believes.
    snapshot_download('Xenova/ast-finetuned-audioset-10-10-0.4593', local_dir=home + '/tagger',
                      allow_patterns=['config.json', 'onnx/model_quantized.onnx'])
PY
echo "Ready in $home"
