import json
from pathlib import Path

import av
import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "remotion"
RATE = 44100
BPM = 84
BEAT = 60 / BPM
BAR = 4 * BEAT
SHEET = json.loads((ROOT / "src" / "timing.json").read_text())
LENGTH = sum(s["seconds"] for s in SHEET["scenes"])
rng = np.random.default_rng(0x616C6F6B)

CHORDS = [
    ("D", [62, 66, 69]),
    ("B", [59, 62, 66]),
    ("G", [55, 59, 62]),
    ("A", [57, 61, 64]),
]


def hz(note: float) -> float:
    return 440.0 * 2 ** ((note - 69) / 12)


def envelope(n: int, attack: float, release: float) -> np.ndarray:
    a = max(1, int(attack * RATE))
    r = max(1, int(release * RATE))
    env = np.ones(n)
    env[:a] = np.linspace(0, 1, a) ** 2
    env[-r:] *= np.linspace(1, 0, r) ** 2
    return env


def pad(note: int, seconds: float) -> np.ndarray:
    t = np.arange(int(seconds * RATE)) / RATE
    f = hz(note)
    tone = sum(np.sin(2 * np.pi * f * d * t + p) for d, p in ((1.0, 0), (1.003, 1.1), (0.997, 2.3)))
    tone += 0.25 * np.sin(2 * np.pi * 2 * f * t)
    return tone / 3.5 * envelope(len(t), 1.2, 1.6)


def bell(note: int, seconds: float = 3.0) -> np.ndarray:
    t = np.arange(int(seconds * RATE)) / RATE
    f = hz(note)
    tone = np.zeros_like(t)
    for ratio, gain, decay in ((1.0, 1.0, 1.6), (2.0, 0.35, 2.4), (2.76, 0.22, 3.4), (5.4, 0.08, 6.0)):
        tone += gain * np.sin(2 * np.pi * f * ratio * t) * np.exp(-decay * t)
    return tone * envelope(len(t), 0.004, 0.3)


def bass(note: int, seconds: float) -> np.ndarray:
    t = np.arange(int(seconds * RATE)) / RATE
    f = hz(note - 24)
    return (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(4 * np.pi * f * t)) * np.exp(-0.5 * t) * envelope(len(t), 0.03, 0.5)


def shaker(seconds: float = 0.12) -> np.ndarray:
    n = int(seconds * RATE)
    noise = rng.standard_normal(n)
    noise = np.diff(noise, prepend=0)
    return noise * np.exp(-np.arange(n) / RATE * 40) * 0.5


def place(track: np.ndarray, clip: np.ndarray, at: float, gain: float) -> None:
    start = int(at * RATE)
    end = min(len(track), start + len(clip))
    if start < end:
        track[start:end] += gain * clip[: end - start]


def level(t: float) -> dict:
    marks = np.cumsum([0] + [s["seconds"] for s in SHEET["scenes"]])
    scene = int(np.searchsorted(marks, t, side="right") - 1)
    return {
        "bells": [0.9, 0.8, 0.35, 0.35, 0.45, 0.7, 0.9, 0.8, 0.6][min(scene, 8)],
        "bass": [0.0, 0.8, 0.7, 0.7, 0.7, 0.9, 1.0, 0.9, 0.5][min(scene, 8)],
        "shaker": [0.0, 0.4, 0.0, 0.0, 0.0, 0.35, 0.6, 0.4, 0.0][min(scene, 8)],
    }


def compose() -> np.ndarray:
    left = np.zeros(int((LENGTH + 4) * RATE))
    right = np.zeros_like(left)
    bars = int(np.ceil(LENGTH / BAR))
    for b in range(bars):
        at = b * BAR
        _, notes = CHORDS[(b // 2) % len(CHORDS)]
        mix = level(at)
        if b % 2 == 0:
            for n in notes:
                clip = pad(n, 2 * BAR + 1.4)
                place(left, clip, at, 0.16)
                place(right, clip, at + 0.012, 0.16)
            place(left, bass(notes[0], 2 * BAR), at, 0.32 * mix["bass"])
            place(right, bass(notes[0], 2 * BAR), at, 0.32 * mix["bass"])
        tones = [n + 12 for n in notes] + [notes[0] + 24]
        for step in range(8):
            if rng.random() > (0.55 if step % 2 == 0 else 0.25):
                continue
            note = int(rng.choice(tones))
            pan = rng.uniform(0.3, 0.7)
            clip = bell(note)
            gain = 0.11 * mix["bells"] * rng.uniform(0.7, 1.0)
            place(left, clip, at + step * BEAT / 2, gain * (1 - pan) * 2)
            place(right, clip, at + step * BEAT / 2, gain * pan * 2)
        for step in range(8):
            if mix["shaker"] and step % 2 == 1:
                s = shaker()
                place(left, s, at + step * BEAT / 2, 0.05 * mix["shaker"])
                place(right, s, at + step * BEAT / 2 + 0.004, 0.05 * mix["shaker"])
    final = LENGTH - 5.0
    for n in CHORDS[0][1] + [74, 78, 81]:
        place(left, bell(n, 6.0), final, 0.09)
        place(right, bell(n, 6.0), final + 0.01, 0.09)
    stereo = np.stack([left, right])[:, : int(LENGTH * RATE)]
    fade = envelope(stereo.shape[1], 2.0, 3.0)
    stereo *= fade
    return stereo / np.abs(stereo).max() * 0.89


def write(stereo: np.ndarray, path: Path) -> None:
    with av.open(str(path), "w") as box:
        stream = box.add_stream("libmp3lame", rate=RATE, layout="stereo")
        stream.codec_context.bit_rate = 192_000
        data = stereo.astype(np.float32)
        step = 1152 * 8
        for i in range(0, data.shape[1], step):
            frame = av.AudioFrame.from_ndarray(np.ascontiguousarray(data[:, i : i + step]), format="fltp", layout="stereo")
            frame.sample_rate = RATE
            for packet in stream.encode(frame):
                box.mux(packet)
        for packet in stream.encode(None):
            box.mux(packet)


write(compose(), ROOT / "public" / "audio" / "music.mp3")
print("music", LENGTH, "s")
