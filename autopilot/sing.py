"""Lets the animals of Munchy Meadow sing real words.

  python -m autopilot.sing record SONG RAW      records every phrase with free Gemini voices   -> RAW/hamster-box.wav, ...
  python -m autopilot.sing tune SONG RAW OUT    puts the words on the notes and the beat       -> OUT/SONG.wav
  python -m autopilot.sing hear SONG OUT        writes down what a listener understands

A free voice can speak but not hold a tune. So each phrase is spoken once, taken apart into pitch and mouth shape (the
WORLD vocoder), stretched until every vowel starts on its beat, and put together again at the height of its note.
The song itself is in studio/songs/SONG.js, which the pictures read too, so mouths and words always agree."""
import argparse
import json
import re
import sys
import wave
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np

from . import config

RATE = config.TTS_SAMPLE_RATE
STEP = .005  # seconds between two pictures of the voice
GROUPS = (("hamster", "bear"), ("pig", "elephant"))  # a high and a low voice share one request
# How each animal sings: whose recording, half tones from the written note, size of the mouth (more = smaller animal), loudness, place
SINGERS = {"hamster": ("hamster", -12, 1.0, 1.0, -.18), "pig": ("pig", -12, 1.0, .8, .28), "bear": ("bear", -24, .93, .85, .42),
           "elephant": ("elephant", -24, 1.0, .8, -.42), "hippo": ("pig", 0, 1.22, .85, 0.0)}


def load(name: str) -> dict:
    text = (config.ROOT / "studio" / "songs" / f"{name}.js").read_text(encoding="utf-8")
    return json.loads(text.split("export const SONG = ", 1)[1].strip().rstrip(";"))


def syllables(phrase: list[str]) -> list[str]:
    return phrase[1].split()


def words(phrase: list[str]) -> list[tuple[int, int]]:
    """(first syllable, last syllable + 1) of every word."""
    found, start = [], 0
    for number, part in enumerate(syllables(phrase), 1):
        if not part.endswith("-") or part.lower() == "uh-":
            found.append((start, number))
            start = number
    return found


def needed(song: dict, singer: str) -> list[str]:
    """The phrases one recorded voice has to say (the hippo borrows the pig's)."""
    return [name for name in song["phrases"] if any(name == note[3] for line in song["lines"] for note in line["notes"]
                                                    if any(SINGERS[who][0] == singer for who in line["who"]))]


# ---------- recording ----------
def plain(text: str) -> str:
    text = text.lower().replace("3", "three").replace("2", "two").replace("1", "one")
    return re.sub(r"[^a-z]", "", text)


def save_wav(path: Path, sound: np.ndarray, rate: int = RATE) -> None:
    with wave.open(str(path), "wb") as audio:
        audio.setnchannels(1 if sound.ndim == 1 else sound.shape[1])
        audio.setsampwidth(2)
        audio.setframerate(rate)
        audio.writeframes((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes())


def listener(size: str):
    from faster_whisper import WhisperModel

    return WhisperModel(size, device="cpu", compute_type="int8")


def understand(model, sound: np.ndarray) -> list[list]:
    at = np.interp(np.arange(0, len(sound), RATE / 16000), np.arange(len(sound)), sound).astype(np.float32)
    parts, _ = model.transcribe(at, language="en", word_timestamps=True, condition_on_previous_text=False)
    return [[round(word.start, 3), round(word.end, 3), word.word.strip()] for part in parts for word in part.words or []]


def pieces(sound: np.ndarray, count: int) -> list[tuple[float, float]]:
    """The recording cut into its phrases: the longest pauses are the ones between them."""
    from . import dub

    length, quiet = len(sound) / RATE, dub.silences(sound)
    first = quiet[0][1] if quiet and quiet[0][0] < .02 else 0.0
    last = quiet[-1][0] if quiet and quiet[-1][1] > length - .03 else length
    inner = [gap for gap in quiet if gap[0] > first and gap[1] < last]
    if len(inner) < count - 1:
        return []
    chosen = sorted(sorted(inner, key=lambda gap: gap[0] - gap[1])[:count - 1])
    starts, ends = [first, *(gap[1] for gap in chosen)], [*(gap[0] for gap in chosen), last]
    return [(max(0.0, start - .06), min(length, end + .12)) for start, end in zip(starts, ends)]


def record(name: str, raw: Path) -> None:
    from . import dub

    song, model, best = load(name), listener("medium"), {}
    raw.mkdir(parents=True, exist_ok=True)
    for group in GROUPS:
        lines = [{"who": who, "phrase": phrase, "voice": song["phrases"][phrase][0], "style": song["styles"][who]}
                 for phrase in song["phrases"] for who in group if phrase in needed(song, who)]
        for take in (1, 2):
            sound = dub.record(lines, song["voices"])
            save_wav(raw / f"take-{group[0]}-{take}.wav", sound)
            cuts = pieces(sound, len(lines))
            print(f"{' + '.join(group)}: take {take}, {len(sound) / RATE:.1f}s, {len(cuts)} of {len(lines)} phrases")
            for line, (start, end) in zip(lines, cuts):
                part = sound[int(start * RATE):int(end * RATE)]
                heard = understand(model, part)
                alike = SequenceMatcher(None, plain(line["voice"]), plain("".join(word[2] for word in heard)), autojunk=False).ratio()
                key = (line["who"], line["phrase"])
                if key not in best or alike > best[key][0]:
                    best[key] = (alike, part, heard)
            weak = [f"{who}-{phrase} {best[who, phrase][0]:.2f}" if (who, phrase) in best else f"{who}-{phrase} missing"
                    for who in group for phrase in needed(song, who) if best.get((who, phrase), (0,))[0] < .7]
            print("  not clear yet: " + (", ".join(weak) or "nothing"))
            if not weak:
                break
    for (who, phrase), (alike, part, heard) in best.items():
        save_wav(raw / f"{who}-{phrase}.wav", part)
        (raw / f"{who}-{phrase}.json").write_text(json.dumps({"alike": round(alike, 2), "words": heard}), encoding="utf-8")
        print(f"  {who:9}{phrase:8}{len(part) / RATE:5.2f}s  {alike:.2f}  {' '.join(word[2] for word in heard)}")
    missing = [f"{who}-{phrase}" for group in GROUPS for who in group for phrase in needed(song, who) if (who, phrase) not in best]
    if missing:
        raise RuntimeError("Not recorded: " + ", ".join(missing))


# ---------- taking a phrase apart ----------
def loudness(sound: np.ndarray, frames: int) -> np.ndarray:
    """How strongly a vowel sounds at every step (300 to 3200 Hz), from 0 to 1."""
    size, hop = 480, int(RATE * STEP)
    padded = np.pad(sound, size // 2)
    window, band = np.hanning(size), slice(int(300 * size / RATE), int(3200 * size / RATE))
    power = np.array([np.sum(np.abs(np.fft.rfft(padded[i * hop:i * hop + size] * window)[band]) ** 2)
                      if i * hop + size <= len(padded) else 0 for i in range(frames)])
    level = np.sqrt(np.convolve(power, np.ones(5) / 5, "same"))
    return level / (level.max() or 1)


def borders(level: np.ndarray, spec: np.ndarray, voiced: np.ndarray, phrase: list[str], heard: list[list]) -> list[int]:
    """The step where every syllable starts (and where the last one ends): quiet places and changes of sound, near the
    times the listener heard the words."""
    parts, spans, loud = syllables(phrase), words(phrase), np.flatnonzero(level > .06)
    first, last = int(loud[0]), int(loud[-1]) + 1
    while first > 0 and level[first] > .015:
        first -= 1
    hiss = np.sqrt(np.sum(spec[:, spec.shape[1] // 6:], axis=1))  # the end of "box" and "hop" is only a soft, high noise
    soft = np.flatnonzero(hiss[last:last + 60] > .02 * hiss.max())
    last = min(len(level) - 2, last + (int(soft[-1]) + 4 if len(soft) else 0))
    count, size = len(parts), last - first
    letters = np.array([len(re.sub(r"[^a-z]", "", part.lower())) + 2.5 for part in parts], float)
    usual = letters / letters.sum() * size
    prior = {}
    if len(heard) == len(spans):
        prior = {start: heard[number][0] / STEP for number, (start, _) in enumerate(spans) if number}
    logs = np.log(spec[:, 4:200:4] + 1e-12)
    change = np.zeros(len(level))
    change[3:-3] = np.mean(np.abs(logs[6:] - logs[:-6]), axis=1)
    change /= change.max() or 1
    cost = 1.6 * level - .7 * change + .2 * voiced
    best, back = {0: {first: 0.0}}, {}
    for number in range(1, count + 1):
        best[number] = {}
        ends = [last] if number == count else range(first + 8 * number, last - 8 * (count - number))
        for end in ends:
            place = 0.0 if number == count else float(cost[end]) + (min(3.0, (abs(end - prior[number]) / 14) ** 2) if number in prior else 0)
            options = [(value + place + .9 * np.log((end - start) / usual[number - 1]) ** 2, start)
                       for start, value in best[number - 1].items() if end - start >= 8]
            if options:
                best[number][end], back[number, end] = min(options)
    marks = [last]
    for number in range(count, 0, -1):
        marks.append(back[number, marks[-1]])
    return marks[::-1]


class Phrase:
    """A spoken phrase, ready to be sung at any height and length."""

    def __init__(self, folder: Path, who: str, name: str, phrase: list[str]):
        import pyworld

        with wave.open(str(folder / f"{who}-{name}.wav"), "rb") as audio:
            sound = np.frombuffer(audio.readframes(audio.getnframes()), "<i2").astype(np.float64) / 32768
        heard = json.loads((folder / f"{who}-{name}.json").read_text(encoding="utf-8"))["words"]
        pitch, times = pyworld.harvest(sound, RATE, f0_floor=65, f0_ceil=800, frame_period=STEP * 1000)
        pitch = pyworld.stonemask(sound, pitch, times, RATE)
        self.spec, self.air = pyworld.cheaptrick(sound, pitch, times, RATE), pyworld.d4c(sound, pitch, times, RATE)
        self.pitch, self.level = pitch, loudness(sound, len(pitch))
        self.marks = borders(self.level, self.spec, pitch > 0, phrase, heard)
        self.middle = float(np.median(pitch[pitch > 0]))
        self.vowels, self.closes = [], []
        for start, end in zip(self.marks, self.marks[1:]):  # the vowel begins where the syllable gets loud and has a pitch
            part, tone = self.level[start:end], pitch[start:end] > 0
            top = part.max()
            ready = np.flatnonzero((part > .33 * top) & tone)
            self.vowels.append(start + int(ready[0] if len(ready) else np.argmax(part)))
            self.closes.append(max(self.vowels[-1] + 4, start + int(ready[-1] if len(ready) else np.argmax(part)) + 1))


def path(phrase: Phrase, notes: list[tuple[int, float, float]], at: float, frames: int) -> tuple[np.ndarray, np.ndarray]:
    """For every step of the sung line: which step of the recording is heard (-1 = nothing), and how loud.
    Only vowels are stretched. The consonants before and after them keep their own speed, or nobody would understand a word."""
    source, gain = np.full(frames, -1.0), np.zeros(frames)

    def joined(index: int) -> bool:  # does this note follow the one before it without a breath?
        if not 0 < index < len(notes):
            return False
        (part, start, long), (next_part, next_start, _) = notes[index - 1], notes[index]
        return next_part == part + 1 and next_start - (start + long) < .09

    def lead(index: int) -> float:  # how long the consonants before the vowel take
        part = notes[index][0]
        return min(phrase.vowels[part] - phrase.marks[part], 26 if joined(index) else 36)

    for index, (part, start, long) in enumerate(notes):
        vowel, close, end = phrase.vowels[part], phrase.closes[part], phrase.marks[part + 1]
        close = min(close, end)
        beat, before = int(round((at + start) / STEP)), int(round(lead(index)))
        for step in range(max(0, beat - before), beat):
            source[step], gain[step] = vowel - (beat - step), 1
        if index == 0 or not joined(index):
            first = max(0, beat - before)
            gain[first:first + 3] *= np.linspace(.3, 1, len(gain[first:first + 3]))
        rest = min(end - close, 44)
        if joined(index + 1):  # the vowel gives way to its own last consonants and to the first ones of the next syllable
            room = (at + notes[index + 1][1]) / STEP - round(lead(index + 1)) - beat
            after = min(rest, .5 * room)
            hold = room - after
        else:  # the last consonants may ring on into the breath after the note
            free = (at + notes[index + 1][1]) / STEP - lead(index + 1) - beat if index + 1 < len(notes) else 1e9
            room = long / STEP
            hold = max(6.0, room - .4 * min(rest, .6 * room))
            after = max(0.0, min(rest, free - hold))
        inside, head = close - vowel, min(10, .35 * (close - vowel), .35 * hold)
        for step in range(beat, min(frames, int(round(beat + hold + after)))):
            done = step - beat
            if done < head:
                spot = done
            elif done < hold:
                spot = head + (done - head) / (hold - head) * (inside - head)
            else:
                spot = inside + (done - hold) / after * rest
            source[step] = vowel + min(spot, end - vowel - .01)
            gain[step] = 1 if joined(index + 1) else min(1.0, (beat + hold + after - step) / 5)
    return source, gain

def tune_line(phrases: dict, line: dict, who: str, beat: float) -> np.ndarray:
    """One bar of the song by one animal, with half a second of air before and after."""
    import pyworld

    voice, shift, mouth, _, _ = SINGERS[who]
    frames, runs = int((4 * beat + 1.5) / STEP), []
    for start, note, long, name, part in line["notes"]:  # notes of the same phrase that follow each other are sung in one breath
        if runs and runs[-1][0] == name and runs[-1][1][-1][0] == part - 1:
            runs[-1][1].append((part, start * beat, long * beat))
        else:
            runs.append((name, [(part, start * beat, long * beat)]))
    total = np.zeros(int(frames * STEP * RATE) + 400)
    for name, notes in runs:
        phrase = phrases[voice, name]
        source, gain = path(phrase, notes, .5, frames)
        heard = source >= 0
        low = np.clip(np.floor(source).astype(int), 0, len(phrase.pitch) - 2)
        part = np.clip(source - low, 0, 1)[:, None]
        spec = np.exp(np.log(phrase.spec[low] + 1e-16) * (1 - part) + np.log(phrase.spec[low + 1] + 1e-16) * part)
        air = phrase.air[low] * (1 - part) + phrase.air[low + 1] * part
        bins = np.arange(spec.shape[1])
        warp = lambda table: np.stack([np.interp(bins / mouth, bins, row) for row in table])  # noqa: E731
        spec, air = warp(spec), np.clip(warp(air), 1e-6, 1)
        moments = np.arange(frames) * STEP - .5
        if line.get("spoken"):
            wanted = 440 * 2 ** ((np.mean([note[1] for note in line["notes"]]) + shift + line["up"] - 69) / 12)
            pitch = phrase.pitch[low] * wanted / phrase.middle
        else:
            height = np.full(frames, np.nan)
            for start, note, long, other, _ in line["notes"]:
                if other == name:
                    height[moments >= start * beat - .045] = note + shift + line["up"]
            height = np.where(np.isnan(height), next(note[1] for note in line["notes"] if note[3] == name) + shift + line["up"], height)
            soft = np.hanning(13)
            height = np.convolve(np.pad(height, 6, "edge"), soft / soft.sum(), "valid")
            for start, _, long, other, _ in line["notes"]:
                if other == name:
                    since = moments - start * beat
                    inside = (since >= -.03) & (since < long * beat)
                    height[inside] += -.7 * np.exp(-np.maximum(0, since[inside]) * 32)  # slides up into the note
                    height[inside] += .22 * np.sin(since[inside] * 2 * np.pi * 5.6) * np.clip((since[inside] - .18) * 5, 0, 1)
            pitch = 440 * 2 ** ((height - 69) / 12)
        voiced = (phrase.pitch[low] > 0) & heard
        gain = np.where(voiced, gain, gain * 1.7)  # clear consonants carry the words through the music
        pitch = np.where(voiced, pitch, 0.0)
        spec = np.where(heard[:, None], spec, 1e-16)
        sound = pyworld.synthesize(np.ascontiguousarray(pitch), np.ascontiguousarray(spec), np.ascontiguousarray(air), RATE, STEP * 1000)
        steps = np.arange(len(sound)) / RATE / STEP
        sound = sound * np.interp(steps, np.arange(frames), gain)
        total[:len(sound)] += sound[:len(total)]
    strong = np.abs(total) > .02 * (np.abs(total).max() or 1)
    return total / (np.sqrt(np.mean(total[strong] ** 2)) or 1) * .16


def tune(name: str, raw: Path, out: Path) -> None:
    song, beat = load(name), 0.0
    beat = song["beat"]
    phrases = {(who, phrase): Phrase(raw, who, phrase, song["phrases"][phrase]) for group in GROUPS for who in group
               for phrase in needed(song, who)}
    for (who, phrase), found in phrases.items():
        marks = [f"{part}@{start * STEP:.2f}/{vowel * STEP:.2f}" for part, start, vowel in
                 zip(syllables(song["phrases"][phrase]), found.marks, found.vowels)]
        print(f"{who:9}{phrase:8}{found.middle:5.0f} Hz  {' '.join(marks)} |{found.marks[-1] * STEP:.2f}")
    length = int((song["bars"] * 4 * beat + 1) * RATE)
    both = np.zeros((length, 2))
    for line in song["lines"]:
        many = len(line["who"])
        for number, who in enumerate(line["who"]):
            _, _, _, loud, place = SINGERS[who]
            if many == 1:
                loud, place = 1.05, 0.0
            sound = tune_line(phrases, line, who, beat) * loud * ((1.0 if number == 0 else 1.05 / many ** .5) if many > 1 else 1)  # one leads
            at = int((line["bar"] * 4 * beat - .5 + number * .006) * RATE)  # never exactly together: it is a choir
            sound = sound[max(0, -at):]
            at = max(0, at)
            sound = sound[:length - at]
            both[at:at + len(sound), 0] += sound * np.cos((place + 1) * np.pi / 4) * 1.41
            both[at:at + len(sound), 1] += sound * np.sin((place + 1) * np.pi / 4) * 1.41
    chance = np.random.default_rng(3)
    tail = np.exp(-np.arange(int(.32 * RATE)) / (.075 * RATE))
    size = 2 ** int(np.ceil(np.log2(length + len(tail))))
    for side in (0, 1):  # a small room around the choir
        room = chance.standard_normal(len(tail)) * tail
        room[:int(.012 * RATE)] = 0
        room /= np.sqrt(np.sum(room ** 2))
        both[:, side] += .16 * np.fft.irfft(np.fft.rfft(both[:, side], size) * np.fft.rfft(room, size), size)[:length]
    drive = np.tanh(both * 1.5) / 1.5  # the loudest syllables are rounded off a little
    drive *= .89 / np.abs(drive).max()
    out.mkdir(parents=True, exist_ok=True)
    save_wav(out / f"{name}.wav", drive)
    print(f"{length / RATE:.1f}s, average level {20 * np.log10(np.sqrt(np.mean(drive ** 2))):.1f} dB")


def hear(name: str, out: Path, bars: bool) -> None:
    """Can the words be understood? The song is played to the listener as a whole, or (harder) bar by bar."""
    song, model, marks = load(name), listener("small"), []
    with wave.open(str(out / f"{name}.wav"), "rb") as audio:
        sound = np.frombuffer(audio.readframes(audio.getnframes()), "<i2").reshape(-1, 2).mean(axis=1) / 32768
    print("whole song:", " ".join(word[2] for word in understand(model, sound)))
    for line in song["lines"] if bars else []:
        start = line["bar"] * 4 * song["beat"]
        part = sound[int(max(0, start - .3) * RATE):int((start + 4 * song["beat"] + .1) * RATE)]
        said = " ".join(word[2] for word in understand(model, np.concatenate([np.zeros(RATE // 2), part, np.zeros(RATE // 2)])))
        text = " ".join(syllables(song["phrases"][note[3]])[note[4]] for note in line["notes"]).replace("- ", "")
        marks.append(SequenceMatcher(None, plain(text), plain(said), autojunk=False).ratio())
        print(f"bar {line['bar']:2}  {marks[-1]:.2f}  {text}  ->  {said}")
    if marks:
        print(f"understood: {np.mean(marks):.2f}")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Sing a song with real words")
    parser.add_argument("step", choices=("record", "tune", "hear"))
    parser.add_argument("song")
    parser.add_argument("folder", type=Path)
    parser.add_argument("out", type=Path, nargs="?")
    parser.add_argument("--bars", action="store_true")
    args = parser.parse_args(argv)
    if args.step == "record":
        record(args.song, args.folder)
    elif args.step == "tune":
        tune(args.song, args.folder, args.out)
    else:
        hear(args.song, args.folder, args.bars)
    return 0


if __name__ == "__main__":
    sys.exit(main())
