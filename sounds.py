"""The ears' number step: runs Google's YAMNet (ONNX) over 16 kHz mono audio and prints JSON.

Usage: python sounds.py <audio.f32> <yamnet.onnx> <yamnet_class_map.csv>
<audio.f32> is raw little-endian float32 samples, 16 kHz, mono (sounds.mjs makes it with ffmpeg).
Prints {"hop": 0.48, "window": 0.96, "frames": [{"t", "db", "scores": [[label, score], ...]}]}:
each frame's start time, its loudness in dBFS, and its 10 highest scores. Numbers only; sounds.mjs words them.
Needs numpy and onnxruntime (the light Whisper's Python has both).
"""
import csv
import json
import sys

import numpy as np
import onnxruntime as ort

RATE = 16000
HOP, WINDOW = 0.48, 0.96  # YAMNet's fixed framing, seconds
TOP = 10


def main(audio_path, model_path, classes_path):
    wave = np.fromfile(audio_path, dtype="<f4")
    with open(classes_path, newline="", encoding="utf-8") as f:
        labels = [row["display_name"] for row in csv.DictReader(f)]

    sess = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    inp = sess.get_inputs()[0]
    # Short audio is padded to one full window so YAMNet always returns at least one frame.
    padded = np.pad(wave, (0, max(0, int(RATE * WINDOW) - len(wave)))).astype(np.float32)
    feed = padded if len(inp.shape) == 1 else padded[np.newaxis, :]
    outs = sess.run(None, {inp.name: feed})
    scores = next(o for o in outs if o.shape[-1] == len(labels)).reshape(-1, len(labels))

    hop, win = int(RATE * HOP), int(RATE * WINDOW)
    frames = []
    for i, row in enumerate(scores):
        chunk = padded[i * hop: i * hop + win]
        rms = float(np.sqrt(np.mean(np.square(chunk)))) if len(chunk) else 0.0
        db = 20 * np.log10(rms) if rms > 0 else -120.0
        top = np.argsort(row)[::-1][:TOP]
        frames.append({
            "t": round(i * HOP, 2),
            "db": round(float(db), 1),
            "scores": [[labels[j], round(float(row[j]), 3)] for j in top],
        })
    json.dump({"hop": HOP, "window": WINDOW, "frames": frames}, sys.stdout)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("usage: python sounds.py <audio.f32> <yamnet.onnx> <yamnet_class_map.csv>")
    main(*sys.argv[1:])
