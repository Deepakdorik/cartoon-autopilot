"""The daily road trip on Munchy Meadow: every day answers yesterday's mystery and ends on a new one.

  python -m autopilot.kidtrip slot                        the day to make now, or nothing
  python -m autopilot.kidtrip write WORK [--trial]        plans, writes and records it   -> WORK/daily.json, WORK/voice/
  python -m autopilot.kidtrip post WORK PARTS [--upload]  joins, checks and uploads it   -> output/trip-....mp4

Plain code chooses the friend, the place, the game and the next hiding place, so words and pictures always fit
(studio/kidday.js draws exactly these). Gemini only writes the wording. Every line it writes is checked, and a line that
fails is replaced by one from autopilot/kidtrip.json, so a bad answer can never reach a child or cost the day.

state/kids-trip.json remembers the trip. Nothing is made or uploaded while its "on" is false: the owner switches it on
after watching a test episode."""
import argparse
import json
import random
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

from . import config, gemini, history, kids, quality, trends

BOOK = json.loads((Path(__file__).with_name("kidtrip.json")).read_text(encoding="utf-8"))
STATE = config.ROOT / "state" / "kids-trip.json"
SECONDS = (28, 100)
BEFORE = 5  # the friends of the first three days, made by hand: hamster, bear, elephant, raccoon and the one of day 3
AFTER = 2  # hours after the wordless daily episode, so the two never compete for the same children
START = {"land": "snow", "hide": "egg"}  # where a test episode begins when the trip has no yesterday yet
MADE = "Our own story, characters and pictures. The voices are made with AI."
SYSTEM = ("You write very short, warm, funny lines for a cartoon for children of 3 to 7 in the United States. Simple words, "
          "short sentences, kind to everybody. Never scary, mean, rude, violent or sad for long; no brands, no real people, "
          "no other cartoons, nothing to buy, nothing dangerous that a child could copy.")
SCARY = re.compile(r"\b(peppa|bluey|bingo|paw patrol|cocomelon|elsa|mickey|minnie|disney|pokemon|pikachu|mario|spongebob|dora|pooh|simba|nemo|minions?|barbie|monster|ghost|die|dies|dead|death|hate|stupid|dumb|ugly|fat|idiot|shut up|scary|knife|fire|hurt|"
                   r"kill\w*|blood\w*|devil|hell|damn|god|poop|pee|butt|drunk|drugs?|weapon\w*|naked|alone at home)\b", re.I)


# ---------- the memory ----------
def load(path: Path = STATE) -> dict:
    if not path.is_file():
        return {"on": False, "next": None, "days": []}
    state = json.loads(path.read_text(encoding="utf-8"))
    return {"on": state.get("on") is True, "from": state.get("from"), "next": state.get("next"), "days": state.get("days", [])}


def save(state: dict, path: Path = STATE) -> None:
    path.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def booked(path: Path = STATE.with_name("kids-approved.json")) -> set[datetime]:
    """When the videos the owner approved by hand go public."""
    if not path.is_file():
        return set()
    return {datetime.fromisoformat(video["public"]) for video in json.loads(path.read_text(encoding="utf-8")).values()}


def next_slot(state: dict, moment: datetime, taken=()) -> tuple[str, datetime] | None:
    """(New York day, when it goes public), or None: switched off, no yesterday to answer, today and tomorrow are done,
    or both lie before "from", the first day of the automatic trip. Never at the same hour as a video in `taken`."""
    if not state["on"] or not state["next"]:
        return None
    local, done = moment.astimezone(kids.VIEWERS), {day["date"] for day in state["days"]}
    for offset in (0, 1):
        day = (local + timedelta(days=offset)).replace(minute=0, second=0, microsecond=0)
        opens = day.replace(hour=(kids.WEEKEND if day.weekday() >= 5 else kids.WEEKDAY)[0] + AFTER)
        while opens in taken:
            opens += timedelta(hours=AFTER)
        if day.date().isoformat() < (state.get("from") or ""):
            continue
        if opens - local >= timedelta(minutes=30) and day.date().isoformat() not in done:
            return day.date().isoformat(), opens
    return None


# ---------- the plan of a day ----------
def _choose(chance: random.Random, days: list[dict], field: str, options, rest: int) -> str:
    """Something that has not been seen for `rest` days; what children liked comes back a little more often."""
    recent = [day[field] for day in days[-rest:]]
    fresh = [value for value in options if value not in recent] or list(options)
    return chance.choices(fresh, [kids.boost(days, lambda day, v=value: day.get(field) == v) for value in fresh])[0]


def thing(hide: str, land: str) -> str:
    return BOOK["hides"][hide]["thing"] or BOOK["places"][land][hide]


def plan(state: dict, chance: random.Random) -> dict:
    days, old = state["days"], state["next"] or START
    number = max([day["day"] for day in days] + [(state["next"] or {}).get("day", 3)]) + 1
    friend = _choose(chance, days, "friend", BOOK["friends"], len(BOOK["friends"]) - 1)
    land = _choose(chance, days, "land", [name for name in BOOK["places"] if name != old["land"]], 3)
    hides = [name for name in BOOK["hides"] if name != old["hide"]]
    # after the big sneeze the new hiding place is always the heap that is one too many
    game = _choose(chance, days, "game", [name for name in BOOK["games"] if name != "sneeze" or "pile" in hides], 3)
    hide = "pile" if game == "sneeze" else _choose(chance, days, "hide", hides, 2)
    met = {day["friend"] for day in days} | {friend}
    return {"day": number, "friend": friend, "friends": BEFORE + len(met), "game": game, "old": old, "land": land, "hide": hide}


# ---------- the words ----------
def slots(day: dict) -> list[dict]:
    """Every line of the day in order, with everything that is already decided filled in."""
    game, rows = BOOK["games"][day["game"]], []
    for part in (BOOK["before"], game["slots"], BOOK["after"]):
        for row in part:
            row = {"land": "b", "show": "land", "beat": "talk", **row}
            if row["slot"] == "spot":
                row.update(game.get("spot", {}))
            hide = {"hook": day["old"]["hide"], "bye": day["hide"]}.get(row["slot"])
            row["lines"] = BOOK["hides"].get(hide, {}).get(row["slot"], row["lines"])
            rows.append({key: _fill(value, day) for key, value in row.items()})
    rows[0]["beat"] = "hook"
    return rows


def _fill(value, day: dict):
    if isinstance(value, list):
        return [_fill(item, day) for item in value]
    if not isinstance(value, str):
        return value
    if value == "FRIEND":
        return day["friend"]
    place, old, new = BOOK["places"][day["land"]], thing(day["old"]["hide"], day["old"]["land"]), thing(day["hide"], day["land"])
    names = {"old": old.lower(), "OLD": old, "new": new.lower(), "NEW": new, "name": BOOK["friends"][day["friend"]]["name"],
             "kind": day["friend"], "KIND": day["friend"].upper(), "place": place["name"].title(), "PLACE": place["name"],
             "stuff": place["stuff"]}
    return re.sub(r"\{(\w+)\}", lambda match: names[match[1]], value)


def faults(text: str, row: dict, day: dict) -> list[str]:
    """Why a written line may not be used."""
    low, found = text.lower(), []
    said = re.findall(r"[a-z']+", low)
    if not text.isascii() or re.search(r"[\d<>*_#@/\\\"\n]", text) or not re.search(r"[.!?]$", text.strip()):
        found.append("odd signs, digits or no end")
    if not 2 <= len(said) <= row["most"]:
        found.append(f"{len(said)} words, at most {row['most']}")
    missing = [word for word in row["need"] if word.lower() not in low]
    if missing:
        found.append("missing: " + ", ".join(missing))
    if row.get("cue") and not any(word.startswith(row["cue"]) for word in said):
        found.append(f"the word {row['cue']} is missing")
    if row["slot"] == "hook" and (day["friend"] in said or BOOK["friends"][day["friend"]]["name"].lower() in said):
        found.append("tells who it is too early")
    where = {"hook": day["old"]["hide"], "spot": day["hide"], "bye": day["hide"]}.get(row["slot"])
    if "under" in said and where in ("box", "egg", "hole"):
        found.append("somebody hides in it, not under it")
    if sum(word.isupper() and len(word) > 1 for word in re.findall(r"[A-Za-z]+", text)) > 4:
        found.append("too much shouting")
    others = [place["name"].lower() for land, place in BOOK["places"].items() if land not in (day["land"], day["old"]["land"])]
    if any(name in low for name in others):
        found.append("a place that is not in this video")
    for pattern, label in ((quality.BLOCKED, "blocked word"), (quality.GORE, "violent"), (SCARY, "not for small children"),
                           (trends.NOT_OURS, "somebody else's character")):
        hit = pattern.search(text)
        if hit:
            found.append(f"{label}: {hit.group(0)}")
    return found


def _prompt(day: dict, rows: list[dict], before: list[str]) -> str:
    friend, game = BOOK["friends"][day["friend"]], BOOK["games"][day["game"]]
    wanted = "\n".join(f"- {row['slot']} | said by the {row['who']} | at most {row['most']} words"
                       + (f" | must contain: {', '.join(row['need'])}" if row["need"] else "")
                       + f" | {row['goal']} | example: {row['lines'][0]}" for row in rows if not row.get("fixed"))
    known = "\n".join(f"- {row['slot']}: {row['lines'][0]}" for row in rows if row.get("fixed"))
    return f"""Day {day['day']} of the funny animal road trip. Travelling together: a tiny excited hamster, a big jolly bear, a big
friendly elephant and a raccoon. Yesterday ended in {BOOK['places'][day['old']['land']]['name'].title()} with somebody hiding: the
{thing(day['old']['hide'], day['old']['land']).lower()}. Today {friend['name']} the {day['friend']} ({friend['how']}) comes out of it and joins the trip.
They drive to {BOOK['places'][day['land']]['name'].title()} and there {game['about']}. The day ends with a new mystery: the {thing(day['hide'], day['land']).lower()}.

Write one line for each of these moments, in this order. The pictures are already fixed, so say nothing that the goal does not
say: no other things, places or animals.
{wanted}

These lines are already written and stand between yours:
{known or '- none'}

Rules: spoken American English that a child of 4 understands. Funny through sounds, surprise and character. Write ONE word per
line in CAPITALS, the one to stress. No digits, no emojis, no stage directions. Do not copy the examples word for word. Do not
use these older lines again:
{chr(10).join('- ' + line for line in before[-24:]) or '- none'}"""


WRITTEN = {"type": "object", "required": ["lines"], "properties": {"lines": {"type": "array", "items": {
    "type": "object", "required": ["slot", "text"], "properties": {"slot": {"type": "string"}, "text": {"type": "string"}}}}}}
JUDGED = {"type": "object", "required": ["bad"], "properties": {"bad": {"type": "array", "items": {
    "type": "object", "required": ["slot", "why"], "properties": {"slot": {"type": "string"}, "why": {"type": "string"}}}}}}


def wording(session, day: dict, rows: list[dict], state: dict, chance: random.Random) -> dict[str, str]:
    """{slot: text}. The saved lines are the safety net: they stand wherever a new line is missing or not good enough."""
    before = [line for old in state["days"][-4:] for line in old.get("said", [])]
    texts = {}
    for row in rows:
        unused = [line for line in row["lines"] if line not in before] or row["lines"]
        texts[row["slot"]] = chance.choice(unused)
    if session is None:
        return texts
    free, new = {row["slot"]: row for row in rows if not row.get("fixed")}, {}
    try:
        for line in gemini.ask(session, _prompt(day, rows, before), WRITTEN, SYSTEM)["lines"]:
            if line["slot"] not in free or line["slot"] in new:
                continue
            text = " ".join(line["text"].replace("\u2019", "'").replace("\u2026", "...").split())
            wrong = faults(text, free[line["slot"]], day)
            if wrong:
                print(f"  not used, {line['slot']}: {text!r} ({'; '.join(wrong)})")
            else:
                new[line["slot"]] = text
        story = "\n".join(f"{row['slot']} | {row['who']}: {new.get(row['slot'], texts[row['slot']])} | meant: {row['goal']}"
                          for row in rows)
        for bad in gemini.ask(session, f"""Check this cartoon script for children of 3 to 7 before it is recorded. List only lines
that are really bad: not suitable for small children, bad English, not understandable, against what is meant, or contradicting
another line. An empty list is the normal answer.
{story}""", JUDGED, SYSTEM)["bad"]:
            if new.pop(bad["slot"], None):
                print(f"  not used, {bad['slot']}: {bad['why']}")
    except Exception as error:  # noqa: BLE001  without a second look only our own saved lines are used
        print(f"Written with the saved lines: {type(error).__name__}: {str(error)[:200]}")
        return texts
    print(f"New lines: {len(new)} of {len(free)}")
    return {**texts, **new}


def spoken(text: str) -> str:
    """The same line for the voice: capitals are only there for the eye."""
    text = re.sub(r"\b[A-Z]{2,}\b", lambda match: match[0].lower(), text)
    for name in [place["name"] for place in BOOK["places"].values()]:
        text = re.sub(re.escape(name), name.title(), text, flags=re.I)
    return re.sub(r"(^|[.!?]\s+)([a-z])", lambda match: match[1] + match[2].upper(), text)


# ---------- title, description, tags ----------
def make_title(day: dict, state: dict, chance: random.Random) -> str:
    used = [old.get("title", "").split(" Road Trip")[0] for old in state["days"][-15:]]
    hide, game = BOOK["hides"][day["old"]["hide"]], BOOK["games"][day["game"]]
    name = thing(day["old"]["hide"], day["old"]["land"]).title()
    options = [f"{text.replace('{OLD}', name)} {part['emoji']}" for part in (hide, hide, game) for text in part["titles"]]
    fresh = [text for text in options if text not in used] or options
    return f"{chance.choice(fresh)} Road Trip Day {day['day']}"


def build(day: dict, state: dict, texts: dict[str, str], chance: random.Random) -> dict:
    friend, game = BOOK["friends"][day["friend"]], BOOK["games"][day["game"]]
    old, new = thing(day["old"]["hide"], day["old"]["land"]), thing(day["hide"], day["land"])
    yesterday, today = BOOK["places"][day["old"]["land"]]["name"], BOOK["places"][day["land"]]["name"]
    people, lines = {**BOOK["crew"], day["friend"]: friend}, []
    for number, row in enumerate(slots(day), 1):
        who = people[row["who"]]
        line = {"id": number, "slot": row["slot"], "beat": row["beat"], "who": row["who"], "voice": spoken(texts[row["slot"]]),
                "text": texts[row["slot"]], "style": f"{who['how']}, {row['style']}, American English",
                "place": yesterday if row["land"] == "a" else today}
        line.update({key: row[key] for key in ("face", "act", "to", "others", "show", "land", "cam", "gap", "lead", "cue", "count")
                     if key in row})
        if who.get("speed"):
            line["speed"] = who["speed"]
        lines.append(line)
    cast = ["hamster", "bear", "elephant", day["friend"]]
    about = game["about"][0].upper() + game["about"][1:]
    return {
        "kind": "trip", "show": "kidday", "language": "en", "seconds": list(SECONDS), "day": day["day"], "tail": 1.3,
        "title": make_title(day, state, chance), "hook": ["WHO IS IN", f"THE {old}?"], "ask": ["WHO IS IN", f"THAT {new}?"],
        "cover": ["WHO IS IN", f"THIS {new}?"], "hero": "hamster", "smart": "hamster", "friend": day["friend"],
        "friends": day["friends"], "game": day["game"], "crew": ["hamster", "bear", "elephant", "raccoon", day["friend"]],
        "cast": cast, "sex": {name: people[name]["sex"] for name in cast}, "voices": {name: people[name]["voice"] for name in cast},
        "apart": True, "from": {**{key: day["old"][key] for key in ("land", "hide")}, "name": yesterday},
        "to": {"land": day["land"], "hide": day["hide"], "name": today},
        "topic": f"Day {day['day']} of the funny animal road trip: {friend['name']} the {day['friend']} joins, and {game['about']}.",
        "description": (f"Surprise! {friend['name']} the {day['friend']} was hiding there! {friend['emoji']} Now everybody drives to "
                        f"{today.title()}. {about}!\nAnd who is hiding in the {new.lower()}? Tomorrow we find out!\n"
                        f"Day {day['day']} of a funny animal road trip for kids."),
        "made": MADE,
        "tags": ["funny animal cartoon", "cartoon for kids", "animal road trip", f"{day['friend']} cartoon", f"funny {day['friend']}",
                 "elephant cartoon", "freeze dance for kids" if day["game"] == "dance" else "counting for kids",
                 "guess who for kids", "3d animation for kids", "munchy meadow"],
        "hashtags": ["#kids", "#cartoon", "#animals"], "pillar": "kids", "format": "trip", "situation": f"kids-trip-{day['day']}",
        "lines": lines}


# ---------- the jobs ----------
def create(session, state: dict, date: str) -> dict:
    chance = random.Random(f"{date}/{len(state['days'])}")
    day = plan(state, chance)
    print(f"Day {day['day']}: {day['friend']}, {day['old']['hide']} in {day['old']['land']} -> {day['game']} in {day['land']}, "
          f"then the {day['hide']}")
    return build(day, state, wording(session, day, slots(day), state, chance), chance)


def write(work: Path, trial: bool) -> None:
    import requests

    from . import dub, film
    from .run import USER_AGENT

    state, moment = load(), history.now()
    slot = next_slot(state, moment, booked())
    if not trial and not slot:
        raise RuntimeError("There is no trip day to make now")
    session, tags = requests.Session(), []
    session.headers["User-Agent"] = USER_AGENT
    if not trial:
        youtube = kids._connect()
        if any(day.get("video_id") for day in state["days"]):
            kids.track(youtube, state["days"], moment)
            save(state)
        tags = kids.viral_hashtags(youtube)
    date = slot[0] if slot else moment.astimezone(kids.VIEWERS).date().isoformat()
    story = {**create(session, state, date), "viral_hashtags": tags}
    work.mkdir(parents=True, exist_ok=True)
    film.save(work, dub.perform(story, work / "voice"))


def post(work: Path, parts: Path, upload: bool) -> None:
    from . import film, kids_approved, qc
    from . import youtube as youtube_api

    video = config.OUTPUT_DIR / f"trip-{history.now():%Y%m%d-%H%M}.mp4"
    thumb = video.with_name(video.stem + "-thumb.jpg")
    story = film.finish(work, parts, video, thumb)
    state = load()
    slot = next_slot(state, history.now(), booked())
    qc.words(kids_approved.build_body(story, slot[1] if slot else history.now(), story.get("viral_hashtags", []))["snippet"])
    if not upload:
        return
    if not slot or any(day["day"] == story["day"] for day in state["days"]):
        print("Not uploaded: the trip is switched off, or this day already has its video")
        return
    if {key: story["from"][key] for key in ("land", "hide")} != {key: state["next"][key] for key in ("land", "hide")}:
        raise RuntimeError("Not uploaded: this video does not answer yesterday's mystery")
    date, publish_at = slot
    youtube = kids._connect()
    video_id = youtube_api.upload(youtube, story, video,
                                  body=kids_approved.build_body(story, publish_at, story.get("viral_hashtags", [])))
    state["days"].append({"day": story["day"], "date": date, "video_id": video_id, "title": story["title"], "friend": story["friend"],
                          "game": story["game"], "land": story["to"]["land"], "hide": story["to"]["hide"],
                          "said": [line["text"] for line in story["lines"]]})
    state["next"] = {"day": story["day"], "land": story["to"]["land"], "hide": story["to"]["hide"]}
    save(state)
    print(f"Uploaded: https://www.youtube.com/shorts/{video_id} (goes public {publish_at:%a %d %b %I %p} New York time)")
    youtube_api.set_thumbnail(youtube, video_id, thumb)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Make today's part of the Munchy Meadow road trip")
    parser.add_argument("step", choices=("slot", "write", "post"))
    parser.add_argument("work", type=Path, nargs="?")
    parser.add_argument("parts", type=Path, nargs="?")
    parser.add_argument("--trial", action="store_true")
    parser.add_argument("--upload", action="store_true")
    args = parser.parse_args(argv)
    if args.step == "slot":
        slot = next_slot(load(), history.now(), booked())
        print(slot[0] if slot else "")
    elif args.step == "write":
        write(args.work, args.trial)
    else:
        post(args.work, args.parts, args.upload)
    return 0


if __name__ == "__main__":
    sys.exit(main())
