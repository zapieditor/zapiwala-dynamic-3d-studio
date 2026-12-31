#!/usr/bin/env python3
"""
Zapiwala AI — Broadcast -14 LUFS Procedural SFX & Tension Music Mixer
Mixes dialogue (voice.wav) with procedural mood music and crisp event-locked SFX.
Zero typewriter beds; clean sidechain ducking under speech.

Usage:
  python3 mix_audio.py --voice work/voice.wav --events work/sfx_events.json --mood tension --out work/master_audio.m4a
"""

import argparse
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

SR = 48000


def read_mono(path):
    res = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Cannot read {path}")
    return np.frombuffer(res.stdout, dtype=np.float32).copy()


def synth_sfx(kind):
    """Procedural high-impact SFX waveforms (mono, 48kHz)."""
    rng = np.random.default_rng(42)
    if kind == "whoosh":
        t = np.linspace(0, 0.28, int(0.28 * SR), endpoint=False)
        noise = rng.standard_normal(len(t))
        env = np.sin(np.pi * t / 0.28) ** 1.6
        sweep = np.sin(2 * np.pi * (180 + 700 * (t / 0.28)) * t) * 0.25
        return ((noise * 0.35 + sweep) * env).astype(np.float32)
    if kind == "sting":
        t = np.linspace(0, 0.65, int(0.65 * SR), endpoint=False)
        env = np.exp(-t * 5.0)
        tone = np.sin(2 * np.pi * 110 * t) + 0.6 * np.sin(2 * np.pi * 155.56 * t) + 0.4 * np.sin(2 * np.pi * 233 * t)
        return (tone * 0.22 * env).astype(np.float32)
    if kind == "boom":
        t = np.linspace(0, 0.85, int(0.85 * SR), endpoint=False)
        freq = 120 * np.exp(-t * 4.5) + 38
        phase = 2 * np.pi * np.cumsum(freq) / SR
        return (np.sin(phase) * np.exp(-t * 3.8) * 0.65).astype(np.float32)
    if kind == "heartbeat":
        t = np.linspace(0, 0.45, int(0.45 * SR), endpoint=False)
        b1 = np.sin(2 * np.pi * 55 * t) * np.exp(-((t - 0.06) / 0.03) ** 2)
        b2 = np.sin(2 * np.pi * 48 * t) * np.exp(-((t - 0.22) / 0.035) ** 2) * 0.75
        return ((b1 + b2) * 0.6).astype(np.float32)
    if kind == "pop":
        t = np.linspace(0, 0.09, int(0.09 * SR), endpoint=False)
        freq = 320 + 680 * (t / 0.09)
        return (np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 32) * 0.45).astype(np.float32)
    if kind == "click":
        t = np.linspace(0, 0.04, int(0.04 * SR), endpoint=False)
        return (rng.standard_normal(len(t)) * np.exp(-t * 95) * 0.5).astype(np.float32)
    if kind == "ding":
        t = np.linspace(0, 0.55, int(0.55 * SR), endpoint=False)
        return ((np.sin(2 * np.pi * 1046.5 * t) + 0.4 * np.sin(2 * np.pi * 2093 * t)) * np.exp(-t * 6.0) * 0.3).astype(np.float32)
    # Default soft accent
    t = np.linspace(0, 0.2, int(0.2 * SR), endpoint=False)
    return (np.sin(2 * np.pi * 440 * t) * np.exp(-t * 14) * 0.25).astype(np.float32)


def synth_music_bed(duration_s, mood="tension"):
    """Subtle atmospheric underscore bed."""
    n = int(duration_s * SR)
    if mood == "none" or n <= 0:
        return np.zeros(n, dtype=np.float32)
    t = np.arange(n, dtype=np.float64) / SR
    if mood == "chase":
        pulse = 0.5 + 0.5 * np.sin(2 * np.pi * 2.5 * t)
        bed = (np.sin(2 * np.pi * 65.4 * t) + 0.4 * np.sin(2 * np.pi * 130.8 * t)) * (0.04 + 0.03 * pulse)
    elif mood == "mystery":
        bed = (np.sin(2 * np.pi * 73.4 * t) + 0.5 * np.sin(2 * np.pi * 110.0 * t)) * 0.045
    else:  # tension
        lfo = 0.6 + 0.4 * np.sin(2 * np.pi * 0.35 * t)
        bed = (np.sin(2 * np.pi * 55.0 * t) + 0.35 * np.sin(2 * np.pi * 82.4 * t)) * 0.055 * lfo
    # Gentle fade in/out
    fade = min(int(0.8 * SR), n // 4)
    if fade > 0:
        bed[:fade] *= np.linspace(0, 1, fade)
        bed[-fade:] *= np.linspace(1, 0, fade)
    return bed.astype(np.float32)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--voice", required=True)
    p.add_argument("--events", help="Optional JSON list of {t, kind, gain}")
    p.add_argument("--mood", default="tension", choices=["tension", "chase", "mystery", "none"])
    p.add_argument("--out", required=True)
    args = p.parse_args()

    voice = read_mono(args.voice)
    dur = len(voice) / SR
    bed = synth_music_bed(dur, args.mood)

    # Simple smooth speech ducking envelope
    win = int(0.08 * SR)
    env = np.convolve(np.abs(voice), np.ones(win) / win, mode="same")
    duck = np.where(env > 0.015, 0.38, 1.0).astype(np.float32)
    mix = voice + bed * duck

    if args.events and Path(args.events).exists():
        events = json.loads(Path(args.events).read_text(encoding="utf-8"))
        for ev in events:
            w = synth_sfx(ev.get("kind", "whoosh")) * float(ev.get("gain", 0.5))
            pos = int(float(ev.get("t", 0.0)) * SR)
            if 0 <= pos < len(mix):
                end = min(len(mix), pos + len(w))
                mix[pos:end] += w[: end - pos]

    mix = np.clip(mix, -0.98, 0.98).astype(np.float32)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_wav = tf.name
    try:
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", tmp_wav],
            input=mix.tobytes(),
            check=True,
        )
        # Broadcast -14 LUFS loudness normalization to stereo AAC
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-i",
                tmp_wav,
                "-af",
                "loudnorm=I=-14:TP=-1.5:LRA=11",
                "-ac",
                "2",
                "-ar",
                "48000",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                str(args.out),
            ],
            check=True,
        )
    finally:
        if Path(tmp_wav).exists():
            Path(tmp_wav).unlink()
    print(f"OK: Mastered -14 LUFS audio -> {args.out}")


if __name__ == "__main__":
    main()
