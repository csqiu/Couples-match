"""Writes the words of a recording and when each is said, as JSON: [{start, end, word}].

    python3 transcribe.py recording.m4a words.json [model]

Needs faster-whisper (see requirements.txt) and ffmpeg. The model (default small.en)
downloads from huggingface.co the first time.
"""
import json
import os
import subprocess
import sys

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
import numpy as np  # noqa: E402
from faster_whisper import WhisperModel  # noqa: E402

source, target = sys.argv[1], sys.argv[2]
model = sys.argv[3] if len(sys.argv) > 3 else "small.en"
raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", source, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
    capture_output=True,
    check=True,
).stdout
audio = np.frombuffer(raw, dtype=np.float32)
segments, _ = WhisperModel(model, device="cpu", compute_type="int8").transcribe(
    audio, word_timestamps=True, beam_size=5, condition_on_previous_text=False
)
words = [
    {"start": round(w.start, 3), "end": round(w.end, 3), "word": w.word.strip()}
    for s in segments
    for w in s.words
]
with open(target, "w") as f:
    json.dump(words, f)
print(f"{len(words)} words")
