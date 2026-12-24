"""Records a story with a different free Gemini voice per character, then finds when each word is spoken.

Two characters share one request (the most Google allows), so a story of six people needs three requests.
Run: python studio/voices.py studio/story.json out_folder
"""
import json
import os
import sys
import time
import wave
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from autopilot import errors  # noqa: E402
from autopilot.voice import _audio_from  # noqa: E402

URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]


def record(lines: list, voices: dict) -> bytes:
    people = list(dict.fromkeys(line["who"] for line in lines))
    content = [{"type": "text", "text": line["voice"] + " <long pause>",
                "annotations": [{"type": "speech_metadata", "speaker": line["who"], "style": line["style"]}]}
               for line in lines]
    speech = {"speakers": [{"speaker": who, "voice": voices[who]} for who in people]}
    if len(people) == 1:  # one character alone: a simpler request, and never the wrong voice
        speech = [{"voice": voices[people[0]]}]
        for item in content:
            del item["annotations"][0]["speaker"]
    headers = {"x-goog-api-key": os.environ["GEMINI_API_KEY"], "Content-Type": "application/json"}
    reply = errors.call_models(lambda model: requests.post(URL, headers=headers, timeout=300, json={
        "model": model,
        "input": [{"type": "user_input", "content": content}],
        "response_format": {"type": "audio"},
        "generation_config": {"speech_config": speech},
    }), MODELS, "Voice")
    return _audio_from(reply.json())


def main(story_path: str, folder: str) -> None:
    story, out = json.loads(Path(story_path).read_text("utf-8")), Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    only = os.environ.get("ONLY", "")
    for number, people in enumerate(story["requests"], 1):
        if only and str(number) not in only:
            continue
        data = record([line for line in story["lines"] if line["who"] in people], story["voices"])
        path = out / f"voice-{number}.wav"
        if data[:4] == b"RIFF":
            path.write_bytes(data)
        else:
            with wave.open(str(path), "wb") as audio:
                audio.setnchannels(1)
                audio.setsampwidth(2)
                audio.setframerate(24000)
                audio.writeframes(data)
        print("saved", path, path.stat().st_size)
        time.sleep(8)


def listen(folder: str) -> None:
    """Find when each word is spoken (runs after the recordings are safely saved)."""
    import numpy as np
    from faster_whisper import WhisperModel

    model = WhisperModel("medium", device="cpu", compute_type="int8")
    for path in sorted(Path(folder).glob("voice-*.wav")):
        with wave.open(str(path), "rb") as audio:
            rate, data = audio.getframerate(), np.frombuffer(audio.readframes(audio.getnframes()), np.int16)
        sound = data.astype(np.float32) / 32768
        sound = np.interp(np.arange(0, len(sound), rate / 16000), np.arange(len(sound)), sound).astype(np.float32)
        segments, _ = model.transcribe(sound, language="hi", word_timestamps=True, condition_on_previous_text=False)
        words = [[round(w.start, 2), round(w.end, 2), w.word.strip()] for s in segments for w in s.words]
        path.with_suffix(".json").write_text(json.dumps(words, ensure_ascii=False), "utf-8")
        print(path.name, " ".join(w[2] for w in words))


if __name__ == "__main__":
    if sys.argv[1] == "listen":
        listen(sys.argv[2])
    else:
        main(*sys.argv[1:3])
