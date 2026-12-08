"""First half of the voice clean-up: removes room noise, keeps the wanted parts of the
recording and evens out the level from phrase to phrase. make.mjs does the rest with ffmpeg.

    python3 voice.py recording.m4a out.wav plan.json

plan.json has, in seconds of the recording: segments [{a, b}] to keep, phrases [[a, b]]
of speech, and quiet [[a, b]] pauses to sample the noise from.
Needs noisereduce and soundfile (see requirements.txt) and ffmpeg.
"""
import json
import subprocess
import sys

import noisereduce as nr
import numpy as np
import soundfile as sf

source, target, plan_file = sys.argv[1:4]
plan = json.load(open(plan_file))
SR = 48000
# Mono, with the rumble below the voice taken off first.
raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", source, "-ac", "1", "-ar", str(SR),
     "-af", "highpass=f=90:p=2,highpass=f=75:p=2", "-f", "f32le", "-"],
    capture_output=True,
    check=True,
).stdout
x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
cut = lambda a, b: x[max(0, int(a * SR)):int(b * SR)]  # noqa: E731

# Room noise: learn it from the pauses and subtract it everywhere.
quiet = [cut(a, b) for a, b in plan["quiet"] if b - a > 0.1]
noise = np.concatenate(quiet) if quiet else np.zeros(0)
if len(noise) > SR * 0.5:
    x = nr.reduce_noise(y=x, sr=SR, y_noise=noise, stationary=True, prop_decrease=0.9, n_fft=2048,
                        n_std_thresh_stationary=1.6, freq_mask_smooth_hz=300, time_mask_smooth_ms=60)
    print(f"noise sampled from {len(noise) / SR:.1f} s of pauses")
else:
    x = nr.reduce_noise(y=x, sr=SR, stationary=True, prop_decrease=0.75)
    print("too little silence to sample; used a general noise estimate")


def loudness(a, b):
    """Level of the voiced part of a phrase: the louder 60% of its 50 ms frames."""
    s = cut(a, b)
    frames = s[: len(s) // 2400 * 2400].reshape(-1, 2400)
    if not len(frames):
        return None
    e = np.sort(np.sqrt((frames**2).mean(1)))[int(len(frames) * 0.4):]
    return 20 * np.log10(np.sqrt((e**2).mean()) + 1e-9)


# Each phrase moves toward the middle level, by at most 5 dB; the change happens in the pauses.
levels = [(a, b, loudness(a, b)) for a, b in plan["phrases"]]
levels = [p for p in levels if p[2] is not None and p[1] - p[0] > 0.25]
gain = np.zeros(len(x))
if levels:
    middle = np.median([p[2] for p in levels])
    points = []
    for a, b, level in levels:
        g = float(np.clip(middle - level, -5, 5))
        points += [(a - 0.03, g), (b + 0.03, g)]
    gain = np.interp(np.arange(len(x)) / SR, [p[0] for p in points], [p[1] for p in points])
    print("phrase gains (dB):", " ".join(f"{middle - p[2]:+.1f}" for p in levels))
x = x * 10 ** (gain / 20)

# Keep the wanted parts, with a short fade at each edge so a cut does not click.
parts = []
fade = int(0.012 * SR)
for seg in plan["segments"]:
    s = cut(seg["a"], seg["b"]).copy()
    if len(s) > 2 * fade:
        s[:fade] *= np.linspace(0, 1, fade)
        s[-fade:] *= np.linspace(1, 0, fade)
    parts.append(s)
sf.write(target, np.concatenate(parts), SR, subtype="FLOAT")
