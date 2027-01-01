"""The last look at a finished video before any upload (the user's rule since 25 Dec 2026: check every small thing in
every video). Three parts: the opening second, a second pair of eyes on the pictures, and the words of the upload.

film.check() has already looked at size, length, black pictures, silences and loudness."""
import base64
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

from . import config, errors, gemini, quality, trends

LOOK_SCHEMA = {
    "type": "object",
    "required": ["broken", "problems", "opening", "clear_text", "tips"],
    "properties": {
        "broken": {"type": "boolean"},
        "problems": {"type": "array", "items": {"type": "string"}},
        "opening": {"type": "integer"},
        "clear_text": {"type": "integer"},
        "tips": {"type": "array", "items": {"type": "string"}},
    },
}


COVER = {"cover_fits": {"type": "boolean"}, "cover_strength": {"type": "integer"}, "cover_note": {"type": "string"}}

# the kids' channel has rubber animals and no words: what looks odd there is part of the joke
KINDS = {"kids": ("wordless 3D animal cartoon Short for small children", """ Also on purpose here: a round hole in
plain sky blue that opens to the next scene, stretched arms, an animal upside
down in a hole, floating on its back in the pond, blown up like a balloon or flying, spiral eyes, and food as big as a house. There
is no text except one big sound word now and then: judge only that, and give clear_text 10 when there is none. Do report
anything that is not suitable for small children as broken.""")}
KINDS["kids-long"] = ("wordless 3D animal cartoon of four minutes for small children, made for the wide screen", KINDS["kids"][1] + """
Also on purpose: a hamster and at the end a chick with enormous round cheeks full of food, a walking bush with eyes, animals
rolling inside a giant snowball, a trunk that comes out of another hole, and a purple picture with a round hole at the end.""")

KINDS["kidtrip"] = ("animated 3D animal cartoon Short in simple English for small children", """ Also on purpose here: a small grey paw
that takes a cookie from the glass jar behind the elephant, two eyes in the dark trunk of the car, a bear with round cheeks full
of berries, an elephant that looks into its own trunk, a hamster on the head of the elephant, a wet road that mirrors
everything, a raccoon that jumps out of the trunk and leans out of the car window, cookie crumbs on the belly of the elephant, a
cookie that rolls down a hill, and a big green rock with one open eye. Do report anything that is not suitable for small children as broken.""")
KINDS["kidday"] = (KINDS["kidtrip"][0], """ Also on purpose here: a present box, a giant egg, a heap, a hole or a walking
ball that has eyes or feet because an animal hides in it, an animal that jumps out of it with confetti, a tower of animals that
stand on each other, a red balloon in a tree, a ball on the head of the elephant, animals that lie on their backs in a heap and
laugh, an elephant that sneezes so hard that animals fly through the air, heaps of snow, sand or leaves with eyes, a car whose
wheels spin or that shoots off, animals that dance with closed eyes, big coloured numbers, and a road that mirrors everything. Do
report anything that is not suitable for small children as broken.""")

KINDS["kiddayquiz"] = ("animated 3D animal quiz Short in simple English for small children", """ Also on purpose here: animals that stand
on high towers of coloured pillows (one pillow for each hour of sleep), numbers over their heads, big letters Z over sleeping
animals with closed eyes, a koala with a golden crown and a green branch, a hamster in front of the others, and an elephant that
cheers. Do report anything that is not suitable for small children as broken.""")


KINDS["episode"] = ("animated 3D Hindi family cartoon of about four minutes, made for the wide screen", """ Also on purpose here: a giant
golden coin with a rupee sign that rolls over the picture between two scenes, dark blue rooms at night, a hand that comes out of
the dark over a clay money pot, broken glasses with a red thread, a cork board or a paper photo with the word SHAK, only feet and
coins on the floor, a magnifying glass that makes an eye huge, a grandmother with a broom, pictures with a pale golden edge
(memories), tears, a hug seen from behind the boy, and a red SUBSCRIBE button at the end.""")

KINDS["teaser"] = ("animated 3D Hindi teaser Short that makes people curious about a longer family cartoon", KINDS["episode"][1] + """
Also on purpose: a zoom blur between two moments, a wall clock at midnight, a red stamp with the word SHAK, a question that is
not answered, and a red box at the end that says where the whole story is.""")


def _ffmpeg(*arguments: str) -> str:
    done = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *arguments], capture_output=True, text=True, check=False)
    if done.returncode:
        raise RuntimeError(f"ffmpeg failed: {done.stderr.strip()[-500:]}")
    return done.stderr


def opening_faults(sound_log: str, picture_log: str) -> list[str]:
    """Half of all viewers decide in the first second: it must move and it must be heard."""
    issues = []
    loud = re.search(r"max_volume: (-?[\d.]+) dB", sound_log)
    if not loud or float(loud[1]) < -30:
        issues.append(f"the first second is almost silent ({loud[1] if loud else 'no sound'} dB)")
    if re.search(r"freeze_start: 0(\.\d+)?\b", picture_log):
        issues.append("the picture stands still at the start")
    return issues


def opening(video: Path) -> list[str]:
    return opening_faults(_ffmpeg("-t", "1", "-i", str(video), "-vn", "-af", "volumedetect", "-f", "null", "-"),
                          _ffmpeg("-t", "2", "-i", str(video), "-an", "-vf", "freezedetect=n=-60dB:d=0.7", "-f", "null",
                                  "-"))


def upload_faults(snippet: dict) -> tuple[list[str], list[str]]:
    """(what must stop the upload, what is only worth knowing) in the title, description and tags."""
    title, tags = snippet["title"], snippet.get("tags", [])
    everything = " ".join([title, snippet["description"], *tags])
    stop, note = [], []
    borrowed = trends.NOT_OURS.search(everything)
    if borrowed:
        stop.append(f"somebody else's show or character: {borrowed.group(0)}")
    if re.search(r"[<>]", title + snippet["description"]):
        stop.append("< or > in the title or description (YouTube refuses them)")
    if quality.CLICKBAIT.search(title):
        stop.append("the title reads as clickbait")
    words = title.split("#")[0].strip()
    if not 20 <= len(words) <= 70:
        note.append(f"the title without hashtags has {len(words)} characters (best: 25 to 60)")
    if title.count("#") > 3:
        note.append("more than 3 hashtags in the title")
    if not 5 <= len(tags) <= 20 or sum(len(tag) + 1 for tag in tags) > 500:
        note.append(f"{len(tags)} search tags")
    return stop, note


def sheet(video: Path, seconds: float, folder: Path, later: float = 0) -> list[bytes]:
    """The very first picture alone, then two sheets of pictures from the whole video."""
    first, rest = folder / "first.jpg", folder / "sheet-%d.jpg"
    _ffmpeg("-y", "-i", str(video), "-frames:v", "1", "-vf", "scale=540:-1", "-q:v", "4", str(first))
    _ffmpeg("-y", "-ss", str(later), "-i", str(video), "-vf", f"fps={16 / seconds:.4f},scale=360:-1,tile=4x2", "-q:v", "4", str(rest))
    return [first.read_bytes(), *(path.read_bytes() for path in sorted(folder.glob("sheet-*.jpg"))[:2])]


def look(session, video: Path, story: dict, seconds: float, later: float = 0, cover: Path | None = None) -> dict:
    """Gemini looks at the pictures like a strict editor. It uses the small models first: the writer needs the others."""
    with tempfile.TemporaryDirectory() as folder:
        pictures = sheet(video, seconds, Path(folder), later)
    schema, about = LOOK_SCHEMA, ""
    if cover:  # the thumbnail is looked at in the same request, so it costs nothing extra
        pictures.append(cover.read_bytes())
        schema = {**schema, "required": [*schema["required"], *COVER], "properties": {**schema["properties"], **COVER}}
        about = """

The LAST picture is not from the video: it is its thumbnail, put together on purpose from a scene of the video, a big face
with a white edge, a few big words, and perhaps a red arrow or a magnifying glass. Judge it only here:
cover_fits: false ONLY if it is clearly wrong: it shows a person, animal, thing or place that has nothing to do with this
video, its words promise something that the video or its title is not about, or its words cannot be read. Otherwise true.
cover_strength: 1 to 10, how much this thumbnail makes somebody want to tap it.
cover_note: one short sentence: what is wrong with it, or what would make it stronger."""
    kind, more = KINDS.get(story.get("show"), ("animated 3D Hindi Short", ""))
    prompt = f"""You are the last quality check before this {kind} goes public. Picture 1 is the very first
picture of the video; the next pictures are sheets with pictures from the whole video in order (left to right, top to
bottom). Title: {json.dumps(story['title'], ensure_ascii=False)}

broken: true ONLY for a clear technical fault that a viewer would notice at once: an empty or black picture, a character
with missing or torn body parts, the wrong place floating in nothing, text that is cut off at the edge or lies on top of
other text so that it cannot be read. These are made on purpose and never broken: a soft, blurred background behind the
people, style, camera angles close to a face, people cut by the edge in a close-up and cartoon faces.{more}
problems: each such fault with the sheet and the place, or empty.
opening: 1 to 10, how strongly picture 1 alone would stop a scrolling thumb (a big face, something strange, clear words).
clear_text: 1 to 10, how easily the text can be read on a phone.
tips: at most 3 short, concrete tips that would make the next video cleaner, more beautiful or stronger. Name the place in
the video where something covers a face or where there is too much to look at.{about}"""
    parts = [{"text": prompt}, *({"inlineData": {"mimeType": "image/jpeg", "data": base64.b64encode(data).decode()}}
                                 for data in pictures)]
    headers = {"x-goog-api-key": os.environ["GEMINI_API_KEY"], "Content-Type": "application/json"}
    reply = errors.call_models(lambda model: session.post(
        gemini.FALLBACK_URL.format(model=model), headers=headers, timeout=180, json={
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {"responseMimeType": "application/json", "responseJsonSchema": schema,
                                 "maxOutputTokens": 4000}}), tuple(reversed(config.TEXT_MODELS)), "Picture check")
    answer = json.loads(gemini._text(reply.json()))
    gemini._matches(answer, schema)
    return answer


def review(video: Path, story: dict, seconds: float, cover: Path | None = None) -> dict:
    """Stops a broken video and prints what was checked. A picture check that cannot be done (free limit used up) never
    costs the day's video: the plain checks have already passed."""
    issues, report = opening(video), {"seconds": round(seconds, 1)}
    if not issues and os.getenv("GEMINI_API_KEY"):
        import requests

        # a single "broken" may be a mistake of the checker, or a swipe between two scenes that one picture happened to
        # catch (25 Dec 2026): it has to say it twice, the second time about other moments of the video
        for later in (0, .45):
            try:
                seen = look(requests.Session(), video, story, seconds, later, cover)
            except Exception as error:  # noqa: BLE001
                print(f"Picture check skipped: {type(error).__name__}: {str(error)[:200]}")
                seen = None
                break
            report["pictures"] = seen
            if not seen["broken"]:
                break
            print("Picture check, look again: " + "; ".join(seen["problems"]))
        else:
            issues += seen["problems"] or ["the pictures look broken"]
    print("Quality check before the upload:")
    print(f"  length {seconds:.1f}s, size, loudness, silences, black pictures: fine")
    print("  first second: " + ("; ".join(issues) if issues else "moves and can be heard"))
    if report.get("pictures"):
        seen = report["pictures"]
        print(f"  pictures: {'BROKEN' if seen['broken'] else 'fine'}, first picture {seen['opening']}/10, "
              f"text {seen['clear_text']}/10; for the next video: {' | '.join(seen['tips']) or '-'}")
        if "cover_fits" in seen:
            print(f"  thumbnail: {'matches the video' if seen['cover_fits'] else 'DOES NOT FIT, not used'}, "
                  f"{seen['cover_strength']}/10; {seen['cover_note']}")
    if issues:
        raise RuntimeError("The finished video failed the last quality check: " + "; ".join(issues))
    return report


def words(snippet: dict) -> None:
    """Called right before the upload with exactly what YouTube will get."""
    stop, note = upload_faults(snippet)
    print(f"  title: {snippet['title']}\n  search tags: {', '.join(snippet.get('tags', []))}")
    for line in note:
        print(f"  worth knowing: {line}")
    if stop:
        raise RuntimeError("Not uploaded: " + "; ".join(stop))
