"""Turns the script into speech with the free Gemini voice."""
import base64
import io
import os
import wave

import numpy as np
import requests

from . import config, errors

TTS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"


def decode_audio(data: bytes) -> np.ndarray:
    if data[:4] == b"RIFF":
        with wave.open(io.BytesIO(data), "rb") as audio:
            if audio.getsampwidth() != 2 or audio.getnchannels() != 1:
                raise ValueError("Expected 16-bit mono voice audio")
            if audio.getframerate() != config.TTS_SAMPLE_RATE:
                raise ValueError(f"Unexpected voice sample rate: {audio.getframerate()}")
            data = audio.readframes(audio.getnframes())
    return np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768


def _audio_from(response: dict) -> bytes:
    for step in response.get("steps", []):
        if step.get("type") == "model_output":
            for part in step.get("content", []):
                if part.get("type") == "audio" and part.get("data"):
                    return base64.b64decode(part["data"])
    raise RuntimeError("Gemini returned no voice audio")


def voice_for(short: dict) -> tuple[str, str]:
    """(voice, delivery style): the horror series has its own low, tense narrator."""
    if short.get("pillar") in config.HORROR_PILLARS:
        return config.HORROR_VOICE, config.HORROR_TTS_STYLE
    return config.TTS_VOICE, config.TTS_STYLE


def _gemini(text: str, speaker: str = config.TTS_VOICE, style: str = config.TTS_STYLE) -> np.ndarray:
    headers = {"x-goog-api-key": os.environ["GEMINI_API_KEY"], "Content-Type": "application/json"}
    response = errors.call_models(lambda model: requests.post(TTS_URL, headers=headers, timeout=240, json={
        "model": model,
        "input": [{
            "type": "user_input",
            "content": [{
                "type": "text",
                "text": text,
                "annotations": [{"type": "speech_metadata", "style": style}],
            }],
        }],
        "response_format": {"type": "audio", "sample_rate": config.TTS_SAMPLE_RATE},
        "generation_config": {"speech_config": [{"voice": speaker}]},
    }), config.TTS_MODELS, "Voice")
    return decode_audio(_audio_from(response.json()))


def split_scenes(audio: np.ndarray, weights: list[int], rate: int = config.TTS_SAMPLE_RATE) -> list[np.ndarray]:
    """Cut one narration into scenes at the quietest moment near each expected boundary."""
    window = max(1, int(.03 * rate))
    energy = np.convolve(np.abs(audio), np.ones(window) / window, mode="same")
    search, minimum = int(.8 * rate), int(.5 * rate)
    total = sum(weights)
    cuts, used = [0], 0
    for weight in weights[:-1]:
        used += weight
        target = int(len(audio) * used / total)
        low = max(cuts[-1] + minimum, target - search)
        high = min(len(audio) - minimum, target + search)
        cuts.append(low + int(np.argmin(energy[low:high])) if high > low else max(cuts[-1] + 1, target))
    cuts.append(len(audio))
    return [audio[start:end] for start, end in zip(cuts, cuts[1:])]


def trim_start(audio: np.ndarray, rate: int = config.TTS_SAMPLE_RATE) -> np.ndarray:
    """Drop the quiet lead-in before the first word, so the voice starts on the very first frame."""
    if len(audio) == 0:
        return audio
    peak = float(np.abs(audio).max())
    if peak < 1e-4:
        return audio
    loud = np.flatnonzero(np.abs(audio) > peak * .05)
    return audio[max(0, int(loud[0]) - int(.03 * rate)):]


def _dry(text: str) -> np.ndarray:
    """Silent speech of a realistic length, for test renders without an API key."""
    return np.zeros(int(max(1.6, len(text) * 0.068) * config.TTS_SAMPLE_RATE), dtype=np.float32)


def synthesize(short: dict) -> list[np.ndarray]:
    """One clip per scene, then one more for the thank-you-and-subscribe line at the end."""
    from .series import outro_voice

    scenes = short["scenes"]
    outro = outro_voice(short) if "cast_seed" in short else config.OUTRO_VOICE  # a running series names its stars
    lines = [scene["voice_text"].strip() for scene in scenes] + [outro]
    if config.TTS_PROVIDER == "dry":
        return [_dry(scene["caption"]) for scene in scenes] + [_dry(outro)]
    if config.TTS_PROVIDER != "gemini":
        raise ValueError(f"Unknown TTS_PROVIDER: {config.TTS_PROVIDER}")
    # One request per video keeps daily use far inside the free limit
    narration = trim_start(_gemini("\n".join(lines), *voice_for(short)))
    return split_scenes(narration, [len(line) for line in lines])
