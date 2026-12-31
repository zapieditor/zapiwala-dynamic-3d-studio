#!/usr/bin/env python3
"""
Zapiwala AI — Multilingual Multi-Voice Generator & Audio Aligner
Synthesizes free neural voices via edge-tts (supports 50+ languages) with exact
word-level timestamps, OR aligns a user-supplied ElevenLabs/custom MP3 to script lines.

Usage:
  python3 generate_voices.py --script script.json --out work/
  python3 generate_voices.py --script script.json --align custom_voice.mp3 --out work/
"""

import argparse
import asyncio
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

# Curated default Microsoft Edge Neural voices by language & archetype
VOICE_BANK = {
    "hi": {
        "male_narrator": "hi-IN-MadhurNeural",
        "male_young": "hi-IN-MadhurNeural",
        "female_main": "hi-IN-SwaraNeural",
        "female_young": "hi-IN-SwaraNeural",
    },
    "en": {
        "male_narrator": "en-US-AndrewNeural",
        "male_young": "en-US-BrianNeural",
        "male_deep": "en-US-ChristopherNeural",
        "female_main": "en-US-AvaNeural",
        "female_young": "en-US-EmmaNeural",
    },
    "en-in": {
        "male_narrator": "en-IN-PrabhatNeural",
        "male_young": "en-IN-PrabhatNeural",
        "female_main": "en-IN-NeerjaNeural",
        "female_young": "en-IN-NeerjaNeural",
    },
    "mr": {
        "male_narrator": "mr-IN-ManoharNeural",
        "female_main": "mr-IN-AarohiNeural",
    },
    "bn": {
        "male_narrator": "bn-IN-BashkarNeural",
        "female_main": "bn-IN-TanishaaNeural",
    },
    "ta": {
        "male_narrator": "ta-IN-ValluvarNeural",
        "female_main": "ta-IN-PallaviNeural",
    },
    "te": {
        "male_narrator": "te-IN-MohanNeural",
        "female_main": "te-IN-ShrutiNeural",
    },
    "es": {
        "male_narrator": "es-MX-JorgeNeural",
        "female_main": "es-MX-DaliaNeural",
    },
    "ar": {
        "male_narrator": "ar-SA-HamedNeural",
        "female_main": "ar-SA-ZariyahNeural",
    },
    "id": {
        "male_narrator": "id-ID-ArdiNeural",
        "female_main": "id-ID-GadisNeural",
    },
}


def run_ffmpeg(args):
    res = subprocess.run(["ffmpeg", "-v", "error", "-y", *args], capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg error: {res.stderr}")


def read_audio_f32(path, sr=48000):
    res = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
        capture_output=True,
    )
    if res.returncode != 0 or not res.stdout:
        raise RuntimeError(f"Cannot decode audio: {path}")
    return np.frombuffer(res.stdout, dtype=np.float32).copy()


def write_wav_f32(samples, out_path, sr=48000):
    samples = np.clip(samples, -1.0, 1.0).astype(np.float32)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", str(out_path)],
        input=samples.tobytes(),
        check=True,
    )


async def synth_line(text, voice, rate, pitch, mp3_path):
    import edge_tts

    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    words = []
    with open(mp3_path, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7
                end = (chunk["offset"] + chunk["duration"]) / 1e7
                words.append([chunk["text"], round(start, 3), round(end, 3)])
    return words


def strip_expression_tags(text):
    """Remove inline ElevenLabs v3 expression tags like [panicked], [whispers] for edge-tts & captions."""
    return re.sub(r"\s*\[[^\]]+\]\s*", " ", str(text)).strip()


async def build_tts(script_data, out_dir):
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    sr = 48000
    lang = script_data.get("language_code", "en").lower()
    cast = script_data.get("cast", {})
    lines = script_data["lines"]

    bank = VOICE_BANK.get(lang, VOICE_BANK["en"])
    full_audio = [np.zeros(int(0.15 * sr), dtype=np.float32)]
    cursor = 0.15
    timeline = []

    with tempfile.TemporaryDirectory() as tmp:
        for idx, item in enumerate(lines, start=1):
            who = item["who"]
            caption_text = strip_expression_tags(item.get("caption", item["text"]))
            spoken_text = strip_expression_tags(item.get("say", item["text"]))
            char_cfg = cast.get(who, {})

            voice = char_cfg.get("voice") or bank.get(
                "female_main" if char_cfg.get("gender") == "f" else "male_narrator",
                "en-US-AndrewNeural",
            )
            rate = char_cfg.get("rate", "+6%")
            pitch = char_cfg.get("pitch", "+0Hz")
            gap = float(item.get("pause_after", 0.18))

            mp3_path = Path(tmp) / f"line_{idx:03d}.mp3"
            raw_words = await synth_line(spoken_text, voice, rate, pitch, mp3_path)
            wav = read_audio_f32(mp3_path, sr=sr)

            # Trim leading/trailing silence cleanly
            nz = np.flatnonzero(np.abs(wav) > 0.01)
            trim_start = max(0, int(nz[0]) - int(0.02 * sr)) if len(nz) else 0
            trim_end = min(len(wav), int(nz[-1]) + int(0.04 * sr)) if len(nz) else len(wav)
            wav = wav[trim_start:trim_end]
            trim_offset = trim_start / sr

            dur = len(wav) / sr
            start_t = round(cursor, 3)
            end_t = round(cursor + dur, 3)

            shifted_words = []
            if raw_words:
                for w_txt, w_s, w_e in raw_words:
                    ws = max(start_t, round(cursor + max(0.0, w_s - trim_offset), 3))
                    we = min(end_t, round(cursor + max(0.0, w_e - trim_offset), 3))
                    shifted_words.append([w_txt, ws, max(ws + 0.05, we)])
            else:
                tokens = caption_text.split()
                step = dur / max(1, len(tokens))
                for ti, tok in enumerate(tokens):
                    shifted_words.append([tok, round(start_t + ti * step, 3), round(start_t + (ti + 1) * step, 3)])

            timeline.append(
                {
                    "id": idx,
                    "who": who,
                    "caption": caption_text,
                    "start": start_t,
                    "end": end_t,
                    "words": shifted_words,
                }
            )
            full_audio.append(wav)
            full_audio.append(np.zeros(int(gap * sr), dtype=np.float32))
            cursor += dur + gap

    merged = np.concatenate(full_audio)
    write_wav_f32(merged, out_dir / "voice.wav", sr=sr)
    out_json = {"duration": round(len(merged) / sr, 3), "lines": timeline}
    (out_dir / "voice_timeline.json").write_text(json.dumps(out_json, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"OK: Generated {len(timeline)} lines ({out_json['duration']}s) -> {out_dir / 'voice.wav'}")


def align_custom_audio(script_data, audio_path, out_dir):
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    run_ffmpeg(["-i", str(audio_path), "-ac", "1", "-ar", "48000", str(out_dir / "voice.wav")])
    wav = read_audio_f32(out_dir / "voice.wav", sr=16000)
    total_dur = len(wav) / 16000.0
    lines = script_data["lines"]

    # Energy-based silence segmentation + proportional word mapping
    hop = 160
    n = len(wav) // hop
    rms = np.sqrt((wav[: n * hop].reshape(n, hop) ** 2).mean(axis=1) + 1e-12)
    thresh = max(float(np.percentile(rms, 15)) * 2.5, float(rms.max()) * 0.02)
    active = rms > thresh
    edges = np.flatnonzero(np.diff(np.concatenate([[0], active.astype(int), [0]])))
    segs = [[int(a), int(b)] for a, b in zip(edges[::2], edges[1::2]) if b - a >= 4]

    # Estimate proportional line slots across active speech
    weights = [max(1, len(re.findall(r"\w+", l.get("say", l["text"])))) for l in lines]
    total_w = sum(weights)
    speech_start = (segs[0][0] * hop / 16000.0) if segs else 0.0
    speech_end = (segs[-1][1] * hop / 16000.0) if segs else total_dur
    span = max(0.5, speech_end - speech_start)

    cursor = speech_start
    timeline = []
    for idx, (item, w) in enumerate(zip(lines, weights), start=1):
        dur = span * (w / total_w)
        s_t = round(cursor, 3)
        e_t = round(cursor + dur, 3)
        cap = strip_expression_tags(item.get("caption", item["text"]))
        toks = cap.split()
        step = dur / max(1, len(toks))
        words = [[t, round(s_t + i * step, 3), round(s_t + (i + 1) * step, 3)] for i, t in enumerate(toks)]
        timeline.append({"id": idx, "who": item["who"], "caption": cap, "start": s_t, "end": e_t, "words": words})
        cursor += dur

    out_json = {"duration": round(total_dur, 3), "lines": timeline}
    (out_dir / "voice_timeline.json").write_text(json.dumps(out_json, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"OK: Aligned {len(timeline)} lines ({out_json['duration']}s) -> {out_dir / 'voice.wav'}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--script", required=True, help="Path to script.json")
    p.add_argument("--out", required=True, help="Output work directory")
    p.add_argument("--align", help="Optional custom MP3/WAV to align instead of TTS")
    args = p.parse_args()

    script_data = json.loads(Path(args.script).read_text(encoding="utf-8"))
    if args.align:
        align_custom_audio(script_data, args.align, args.out)
    else:
        asyncio.run(build_tts(script_data, args.out))


if __name__ == "__main__":
    main()
