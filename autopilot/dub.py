"""Records a story with a different free Gemini voice per character and cuts the recording into its lines.

Google allows two characters per request, so three or four people need two requests. Whisper (a free listening
program that runs on GitHub's computer) then finds which words belong to which line, and the silence between two
lines gives the exact place to cut. A bad recording is made once more; a second bad one stops the video."""
import io
import json
import os
import re
import subprocess
import wave
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
import requests

from . import config, errors
from .situations import PEOPLE
from .voice import TTS_URL, _audio_from

RATE = config.TTS_SAMPLE_RATE
GOOD_MATCH = .55  # how alike the heard words and the written line must be, on average
WORST_MATCH = .25  # and for every single line
PAUSE = .2  # the longest pause inside a line; the free voices like to stop for a second in the middle
CALM_PAUSE = .55  # the same in a quiet, sad or loving line
FASTEST = 1.3  # how much a slow line may be sped up (the pitch stays)


def groups(cast: list[str], sex: dict | None = None, apart: bool = False) -> list[list[str]]:
    """Pairs for the recording: a man with a woman where possible, so the two voices can never be mixed up unnoticed.
    "apart" records everybody who is left over alone: two women in one recording could be swapped unnoticed."""
    men = [name for name in cast if _sex(name, sex) == "m"]
    women = [name for name in cast if _sex(name, sex) == "f"]
    pairs = [[men.pop(0), women.pop(0)] for _ in range(min(len(men), len(women)))]
    rest = men + women
    size = 1 if apart else 2
    return pairs + [rest[start:start + size] for start in range(0, len(rest), size)]


def takes(story: dict, lines: list[dict]) -> list[tuple[list[str], list[dict]]]:
    """(who, their lines) per recording. A long story names its own "takes" ({"who": [...], "from": 1, "to": 27}),
    because one recording must not get too long."""
    named = story.get("takes")
    if not named:
        return [(people, [line for line in lines if line["who"] in people])
                for people in groups(story["cast"], story.get("sex"), bool(story.get("apart")))]
    result = [(take["who"], [line for line in lines if line["who"] in take["who"]
                             and take["from"] <= line["id"] <= take["to"]]) for take in named]
    if sorted(line["id"] for _, mine in result for line in mine) != sorted(line["id"] for line in lines):
        raise ValueError("Every line must be in exactly one recording")
    return result


def _sex(name: str, sex: dict | None) -> str:
    """A story with animals says itself who has a deep and who has a high voice."""
    return (sex or {}).get(name) or PEOPLE[name][1]


def decode(data: bytes) -> np.ndarray:
    """The recording as numbers from -1 to 1 at RATE; Gemini answers with a sound file or with bare numbers."""
    rate = RATE
    if data[:4] == b"RIFF":
        with wave.open(io.BytesIO(data), "rb") as audio:
            rate, channels, data = audio.getframerate(), audio.getnchannels(), audio.readframes(audio.getnframes())
        if channels != 1:
            raise ValueError("Expected one voice channel")
    sound = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768
    if rate != RATE:
        sound = np.interp(np.arange(0, len(sound), rate / RATE), np.arange(len(sound)), sound).astype(np.float32)
    return sound


def record(lines: list[dict], voices: dict) -> np.ndarray:
    people = list(dict.fromkeys(line["who"] for line in lines))
    content = [{"type": "text", "text": line["voice"] + " <long pause>",
                "annotations": [{"type": "speech_metadata", "speaker": line["who"], "style": line["style"]}]}
               for line in lines]
    speech = {"speakers": [{"speaker": who, "voice": voices[who]} for who in people]}
    if len(people) == 1:  # one character alone is a simpler request, and never the wrong voice
        speech = [{"voice": voices[people[0]]}]
        for item in content:
            del item["annotations"][0]["speaker"]
    headers = {"x-goog-api-key": os.environ["GEMINI_API_KEY"], "Content-Type": "application/json"}
    reply = errors.call_models(lambda model: requests.post(TTS_URL, headers=headers, timeout=300, json={
        "model": model,
        "input": [{"type": "user_input", "content": content}],
        "response_format": {"type": "audio", "sample_rate": RATE},
        "generation_config": {"speech_config": speech},
    }), config.TTS_MODELS, "Voice")
    return decode(_audio_from(reply.json()))


# ---------- listening ----------
_model = None


def listen(sound: np.ndarray, language: str = "hi") -> list[list]:
    """[[start, end, word], ...] in seconds, or [] if the listening program is not there or fails."""
    global _model
    try:
        if _model is None:
            from faster_whisper import WhisperModel

            _model = WhisperModel("medium", device="cpu", compute_type="int8")
        at = np.interp(np.arange(0, len(sound), RATE / 16000), np.arange(len(sound)), sound).astype(np.float32)
        segments, _ = _model.transcribe(at, language=language, word_timestamps=True, condition_on_previous_text=False)
        return [[round(word.start, 2), round(word.end, 2), word.word.strip()] for part in segments
                for word in part.words or []]
    except Exception as error:  # noqa: BLE001  the silences alone can still cut the recording
        print(f"Listening skipped: {error}")
        return []


def sounds(text: str, english: bool = False) -> str:
    """Only what can be heard: no signs, spaces or spelling variants."""
    if english:
        return re.sub(r"[^a-z0-9]", "", text.lower())
    text = text.replace("़", "").replace("ँ", "ं").replace("ी", "ि").replace("ू", "ु")
    return re.sub(r"[^ऀ-ॣ]", "", text)


def in_english(lines: list[str]) -> bool:
    return not any(sounds(line) for line in lines)


def assign(words: list[list], lines: list[str]) -> list[tuple[int, int, float]]:
    """Splits the heard words, in order, over the written lines: (first word, last word + 1, how alike) per line.
    A pause before a line's first word counts too, because the voices leave one between lines."""
    english = in_english(lines)
    heard, want = [sounds(word[2], english) for word in words], [sounds(line, english) for line in lines]
    total = len(words)
    if total < len(lines):
        return []
    best = [[(-1.0, 0, 0.0)] * (total + 1) for _ in range(len(lines) + 1)]
    best[0][0] = (0.0, 0, 0.0)
    for row, line in enumerate(want, 1):
        size = max(1, len(lines[row - 1].split()))
        for end in range(row, total - (len(want) - row) + 1):
            for start in range(max(row - 1, end - size * 2 - 4), end):
                before = best[row - 1][start][0]
                if before < 0:
                    continue
                alike = SequenceMatcher(None, line, "".join(heard[start:end]), autojunk=False).ratio()
                pause = min(.6, max(0, words[start][0] - words[start - 1][1])) if start else 0
                score = before + alike * (len(line) + 4) + pause * 8
                if score > best[row][end][0]:
                    best[row][end] = (score, start, alike)
    if best[len(lines)][total][0] < 0:
        return []
    result, end = [], total
    for row in range(len(lines), 0, -1):
        _, start, alike = best[row][end]
        result.append((start, end, alike))
        end = start
    return result[::-1]


# ---------- cutting ----------
def silences(sound: np.ndarray, shortest: float = .1) -> list[tuple[float, float]]:
    """(start, end) in seconds of every quiet place."""
    step = RATE // 100
    count = len(sound) // step
    if not count:
        return []
    loud = np.sqrt(np.mean(sound[:count * step].reshape(count, step) ** 2, axis=1))
    quiet = loud < max(.003, float(np.percentile(loud, 95)) * .045)
    edges = np.flatnonzero(np.diff(np.concatenate([[0], quiet.astype(np.int8), [0]])))
    return [(start / 100, end / 100) for start, end in zip(edges[::2], edges[1::2]) if (end - start) / 100 >= shortest]


def cut(sound: np.ndarray, lines: list[str], words: list[list]) -> tuple[list[tuple[float, float]], float, float]:
    """The (start, end) of every line, the average match and the worst match. No cuts if it cannot be done."""
    length, quiet = len(sound) / RATE, silences(sound)
    first = quiet[0][1] if quiet and quiet[0][0] < .02 else 0.0
    last = quiet[-1][0] if quiet and quiet[-1][1] > length - .03 else length
    inner = [gap for gap in quiet if gap[0] > first and gap[1] < last]
    matches = assign(words, lines) if words else []
    chosen = []
    if matches:
        average = sum(match[2] for match in matches) / len(matches)
        worst = min(match[2] for match in matches)
        for (_, end, _), _next in zip(matches, matches[1:]):
            before, after = words[end - 1][1], words[end][0]
            near = [gap for gap in inner if gap[1] > min(before, after) - .4 and gap[0] < max(before, after) + .4
                    and (not chosen or gap[0] > chosen[-1][1])]
            if near:
                chosen.append(max(near, key=lambda gap: min(gap[1] - gap[0], .8)
                                  - abs((gap[0] + gap[1]) / 2 - (before + after) / 2) * .5))
            else:
                middle = (before + after) / 2
                chosen.append((middle, middle))
    elif len(inner) >= len(lines) - 1:  # nothing was heard: the longest pauses are the ones between lines
        chosen = sorted(sorted(inner, key=lambda gap: gap[0] - gap[1])[:len(lines) - 1])
        average = worst = GOOD_MATCH
    else:
        return [], 0.0, 0.0
    starts = [first, *(gap[1] for gap in chosen)]
    ends = [*(gap[0] for gap in chosen), last]
    cuts = [(round(max(0, start - .05), 2), round(min(length, end + .09), 2)) for start, end in zip(starts, ends)]
    # a line nobody could say that fast or that slowly was cut in the wrong place
    english = in_english(lines)
    for (start, end), line in zip(cuts, lines):
        letters = len(sounds(line, english))
        if not letters / 34 <= end - start <= letters / 3.2 + 2.5:
            return cuts, average, 0.0
    return cuts, average, worst


def faster(sound: np.ndarray, tempo: float) -> np.ndarray:
    """The same voice at the same pitch, only quicker."""
    form = ["-f", "f32le", "-ar", str(RATE), "-ac", "1"]
    done = subprocess.run(["ffmpeg", "-loglevel", "error", *form, "-i", "-", "-af", f"atempo={tempo:.3f}", *form, "-"],
                          input=sound.astype("<f4").tobytes(), capture_output=True, check=True)
    return np.frombuffer(done.stdout, dtype="<f4")


def brisk(sound: np.ndarray, words: list[list], place: tuple[float, float], text: str,
          calm: bool = False) -> tuple[np.ndarray, list[list]]:
    """One line without long pauses and at a lively speed, with its words' new times (from the start of the line).
    A calm line (a story with feeling) keeps its own speed and longer pauses."""
    start, end = place
    pause = CALM_PAUSE if calm else PAUSE
    kept, at = [], start
    for low, high in silences(sound):
        if low > start + .06 and high < end - .1 and high - low > pause + .06:
            kept.append((at, low + pause / 2))
            at = high - pause / 2
    kept.append((at, end))
    piece = np.concatenate([sound[int(low * RATE):int(high * RATE)] for low, high in kept])
    tempo = min(FASTEST, len(piece) / RATE / (.6 + .33 * len(text.split())))
    if calm or tempo < 1.04:
        tempo = 1.0
    else:
        piece = faster(piece, tempo)

    def moved(moment: float) -> float:
        return round(sum(min(max(moment, low), high) - low for low, high in kept) / tempo, 2)

    return piece, [[moved(first), moved(last), word] for first, last, word in words
                   if start <= (first + last) / 2 <= end]


def pitch(sound: np.ndarray) -> float:
    """How high a voice is, in Hz (the middle value), or 0."""
    size, found = int(RATE * .04), []
    for start in range(0, len(sound) - size, size * 2):
        part = sound[start:start + size]
        if np.sqrt(np.mean(part ** 2)) < .02:
            continue
        part = part - part.mean()
        wave_ = np.correlate(part, part, "full")[size - 1:]
        low, high = RATE // 400, RATE // 75
        peak = low + int(np.argmax(wave_[low:high]))
        if wave_[peak] > .45 * wave_[0]:
            found.append(RATE / peak)
    return float(np.median(found)) if len(found) >= 5 else 0.0


def mixed_up(sound: np.ndarray, cuts: list, lines: list[dict], sex: dict | None = None) -> bool:
    """True if a man speaks with the woman's voice and the other way round (Gemini sometimes swaps them)."""
    high = {"m": [], "f": []}
    for (start, end), line in zip(cuts, lines):
        height = pitch(sound[int(start * RATE):int(end * RATE)])
        if height:
            high[_sex(line["who"], sex)].append(height)
    return bool(high["m"] and high["f"]) and float(np.median(high["f"])) < .92 * float(np.median(high["m"]))


def _good_take(lines: list[dict], voices: dict, sex: dict | None = None, language: str = "hi") -> tuple | None:
    """(sound, words, cuts) of a recording that matches the script, after at most two tries."""
    texts, options = [line["voice"] for line in lines], []
    for attempt in (1, 2):
        sound = record(lines, voices)
        words = listen(sound, language)
        cuts, average, worst = cut(sound, texts, words)
        swapped = bool(cuts) and mixed_up(sound, cuts, lines, sex)
        names = ", ".join(dict.fromkeys(line["who"] for line in lines))
        print(f"Voices {names}: take {attempt}, {len(sound) / RATE:.1f}s, match {average:.2f}, worst line {worst:.2f}"
              + (", voices swapped" if swapped else ""))
        if len(cuts) == len(lines) and worst >= WORST_MATCH and not swapped:
            options.append((average, sound, words, cuts))
            if average >= GOOD_MATCH:
                break
    if not options:
        return None
    _, sound, words, cuts = max(options, key=lambda option: option[0])
    return sound, words, cuts


def perform(story: dict, folder: Path) -> dict:
    """Records everything and gives each line its "cut": [recording number, start, end]."""
    folder.mkdir(parents=True, exist_ok=True)
    lines = [dict(line) for line in story["lines"]]
    waiting, number = takes(story, lines), 0
    while waiting:
        people, mine = waiting.pop(0)
        take = _good_take(mine, story["voices"], story.get("sex"), story.get("language", "hi"))
        if take is None:
            if len(people) == 1:
                raise RuntimeError(f"The voice of {people[0]} could not be recorded cleanly")
            waiting = [([name], [line for line in mine if line["who"] == name]) for name in people] + waiting  # one at a time cannot be mixed up
            continue
        sound, words, cuts = take
        number += 1
        parts, spoken, at = [], [], 0.0
        for line, place in zip(mine, cuts):
            piece, said = brisk(sound, words, place, line["voice"], bool(line.get("calm")))
            spoken += [[round(at + first, 2), round(at + last, 2), word] for first, last, word in said]
            line["cut"] = [number, round(at, 3), round(at + len(piece) / RATE, 3)]
            parts += [piece, np.zeros(int(.3 * RATE), dtype=np.float32)]
            at += (len(piece) + len(parts[-1])) / RATE
        sound = np.concatenate(parts)
        print("Line lengths: " + ", ".join(f"{end - start:.1f}->{line['cut'][2] - line['cut'][1]:.1f}s"
                                           for line, (start, end) in zip(mine, cuts)))
        with wave.open(str(folder / f"voice-{number}.wav"), "wb") as audio:
            audio.setnchannels(1)
            audio.setsampwidth(2)
            audio.setframerate(RATE)
            audio.writeframes((np.clip(sound, -1, 1) * 32767).astype(np.int16).tobytes())
        (folder / f"voice-{number}.json").write_text(json.dumps(spoken, ensure_ascii=False), encoding="utf-8")
    return {**story, "lines": lines}
