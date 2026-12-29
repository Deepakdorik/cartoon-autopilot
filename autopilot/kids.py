"""Munchy Meadow (@MunchyMeadow), the wordless animal channel for small children: one new 3D episode a day.

  python -m autopilot.kids slot                          is today's episode still to be made?
  python -m autopilot.kids write WORK [--trial]          plans the episode                    -> WORK/daily.json
  python -m autopilot.kids post WORK PARTS [--upload]    joins, checks and uploads it         -> output/munchy-....mp4

In between, autopilot.film draws the pictures and the sound (studio/munchy.js). No text model is needed for the story:
an episode is built from scenes that fit together, never twice the same way, and never the same animals two days
running. YouTube does not pay for copies of one story with swapped animals, so the plot itself changes every day too.

The videos are truly for children, so they are always declared "made for kids". YouTube then switches off comments and
the notification bell on them. That is the law (COPPA) and not a strike; declaring anything else would be one."""
import argparse
import json
import random
import statistics
import sys
from datetime import datetime, timedelta, timezone
from itertools import permutations, product
from pathlib import Path
from zoneinfo import ZoneInfo

from . import config, history

HANDLE = "@munchymeadow"  # uploads are refused on any other channel
STATE = config.ROOT / "state" / "kids.json"
TOKEN = "KIDS_TOKEN_JSON"
SECONDS = (15, 32)
# Goes public when children in the United States are free: after school, or on a weekend morning (New York time)
VIEWERS = ZoneInfo("America/New_York")
WEEKDAY, WEEKEND = (15, 19), (9, 13)

BIG = {"elephant": "🐘", "lion": "🦁", "bear": "🐻", "panda": "🐼", "pig": "🐷", "hippo": "🦛", "koala": "🐨"}
SMALL = {"mouse": "🐭", "rabbit": "🐰", "frog": "🐸", "monkey": "🐵", "cat": "🐱", "hamster": "🐹"}
FOODS = {"watermelon": ("Watermelons", "🍉"), "donut": ("Donuts", "🍩"), "cookie": ("Cookies", "🍪"), "cheese": ("Cheese", "🧀"),
         "strawberry": ("Strawberries", "🍓"), "cupcake": ("Cupcakes", "🧁"), "pizza": ("Pizza", "🍕"),
         "ice cream": ("Ice Cream", "🍦"), "carrot": ("Carrots", "🥕"), "banana": ("Bananas", "🍌"), "corn": ("Corn", "🌽"),
         "apple": ("Apples", "🍎")}
PLACES = ("meadow", "autumn", "snow", "sunset", "candy")

# The same names as in studio/munchy-scenes.js
OPENINGS, SHARES, BONUSES = ("tug", "stare", "nap"), ("half", "please"), ("giant", "rain", "orchard")
PLOTS = {"tree": (("blow", "stomp", "tower", "bend"), ("seesaw", "toss")),
         "pond": (("lean", "hop", "drink"), ("boat",)),
         "burrow": (("stuck", "whack", "arm"), ("fountain",))}

# What a title may promise: only what this episode really shows ("" fits every episode)
TITLES = (
    ("", "{B} vs {S}: Who Gets the LAST {F}? {f}"), ("", "{B} and {S} Both Want the Last {F}! {f}"),
    ("", "Will {B} and {S} Share the Last {F}? {f}"),
    ("tree", "The Last {F} Is Stuck in a Tree! {f}🌳"), ("pond", "Oh No, the {F} Fell in the Pond! {f}💦"),
    ("burrow", "The {F} Fell Down a Hole! {f}🕳️"), ("drink", "{B} Drinks the Whole Pond! {b}💦"),
    ("boat", "{B} Is a Boat Now! {b}⛵"), ("hop", "Hop, Hop, Hop... Splash! {s}💦"),
    ("stuck", "{B} Got Stuck in a Hole! {b}😂"), ("arm", "Whose Hand Is THAT? {s}😱"),
    ("whack", "Catch {S} If You Can! {s}🕳️"), ("bend", "{B}'s Biggest Sneeze Ever! {b}🤧"),
    ("tower", "Do Not Sneeze Now, {B}! {b}🦋"), ("stomp", "{B} Jumps and the Whole Tree Shakes! {b}🌳"),
    ("blow", "{B} Takes a Very Deep Breath! {b}🌬️"), ("seesaw", "{S} Flies to the Last {F}! {s}🚀"),
    ("toss", "3, 2, 1... Throw {S}! {s}🚀"), ("fountain", "{S} Rides a Giant Fountain! {s}⛲"),
    ("giant", "The Biggest {F} in the World! {f}😱"), ("rain", "It Is Raining {P}! {f}🌧️"),
    ("orchard", "A Whole Tree Full of {P}! {f}🌳"))
SERIES = " | Funny Animal Cartoon"
WHAT = {"tree": "it flies into the top of a tree", "pond": "it lands in the middle of the pond", "burrow": "it falls down a deep hole"}
GIFT = {"giant": "the biggest {f} in the world", "rain": "a cloud that rains {p}", "orchard": "a whole tree full of {p}"}
HASHTAGS = ("#Shorts", "#MunchyMeadow", "#FunnyAnimals", "#CartoonForKids", "#KidsCartoon")
# Popular hashtags that are true for every episode; today's viral ones among them come first
TRUE_HASHTAGS = ("FunnyAnimals", "CartoonForKids", "KidsCartoon", "Cartoon", "CartoonShorts", "Animation", "3DAnimation",
                 "AnimalCartoon", "FunnyCartoon", "KidsVideos", "ForKids", "CuteAnimals", "Animals", "Toddlers", "Kids")
SEARCHES = ("funny animal cartoon for kids", "3d animation animals kids no dialogue")


# ---------- which day ----------
def next_slot(entries: list[dict], moment: datetime) -> tuple[str, datetime | None] | None:
    """(day of the episode, when it goes public; None means at once), or None when there is nothing to make.
    With today's episode done it makes tomorrow's: a day in hand, because GitHub often starts hours late."""
    local = moment.astimezone(VIEWERS)
    for offset in (0, 1):
        day = (local + timedelta(days=offset)).replace(minute=0, second=0, microsecond=0)
        start, end = WEEKEND if day.weekday() >= 5 else WEEKDAY
        if local >= day.replace(hour=end):
            continue
        if any(entry["date"] == day.date().isoformat() for entry in entries):
            continue
        opens = day.replace(hour=start)
        return day.date().isoformat(), opens if opens - local > timedelta(minutes=20) else None
    return None


# ---------- which story ----------
def _since(entries: list[dict], field: str, value: str) -> int:
    """How many episodes ago something was last used."""
    return next((ago for ago, entry in enumerate(reversed(entries), 1) if entry.get(field) == value), len(entries) + 4)


def boost(entries: list[dict], uses) -> float:
    """Things that brought more views than usual come back a little sooner, and weak ones later."""
    seen = [entry for entry in entries if entry.get("views") is not None and entry.get("days", 0) >= 2]
    ours = [entry["views"] + 5 for entry in seen if uses(entry)]
    if len(seen) < 6 or len(ours) < 2:
        return 1.0
    return min(1.7, max(.6, statistics.mean(ours) / statistics.median(entry["views"] + 5 for entry in seen)))


def _pick(chance: random.Random, entries: list[dict], field: str, options) -> str:
    """Something that has rested, most likely what has rested longest."""
    options = [value for value in options if _since(entries, field, value) > 2] or list(options)
    weights = [_since(entries, field, value) ** 2 * boost(entries, lambda entry, v=value: entry.get(field) == v) for value in options]
    return chance.choices(options, weights)[0]


def all_plots() -> list[tuple[str, ...]]:
    return [(opening, loss, *tries, team, share, bonus)
            for opening, share, bonus in product(OPENINGS, SHARES, BONUSES)
            for loss, (ways, teams) in PLOTS.items() for tries in permutations(ways, 2) for team in teams]


def _likeness(plot, entries: list[dict]) -> float:
    """How much a plot looks like the last two weeks: yesterday counts most."""
    total = 0.0
    for ago, entry in enumerate(reversed(entries[-14:]), 1):
        old = entry["scenes"]
        same = 1.5 * (plot[0] == old[0]) + 3 * (plot[1] == old[1]) + 2.5 * len(set(plot[2:4]) & set(old[2:4]))
        total += (same + 1.5 * (plot[6] == old[6]) + (plot[4] == old[4]) + .7 * (plot[5] == old[5])) / ago
    return total


def make_title(chance: random.Random, entries: list[dict], story: dict) -> str:
    plural, food = FOODS[story["food"]]
    words = {"B": story["big"].title(), "S": story["small"].title(), "F": story["food"].title(), "P": plural,
             "b": BIG[story["big"]], "s": SMALL[story["small"]], "f": food}
    used = {entry["title"] for entry in entries}
    recent = [entry.get("title_kind") for entry in entries[-10:]]
    fitting = [(kind, text.format(**words)) for kind, text in TITLES if not kind or kind in story["scenes"]]
    fresh = [(kind, title) for kind, title in fitting if title not in used] or fitting
    kind, title = min(fresh, key=lambda pair: (len(recent) - 1 - recent[::-1].index(pair[0]) if pair[0] in recent else -1,
                                               chance.random()))
    story["title_kind"] = kind
    return title


def create(entries: list[dict], day: str) -> dict:
    chance = random.Random(f"{day}/{len(entries)}")
    story = {"show": "kids", "day": day, "seed": len(entries), "seconds": SECONDS, "thumb": .5}
    pairs = {(entry["big"], entry["small"]) for entry in entries[-20:]}
    for _ in range(40):
        story["big"], story["small"] = _pick(chance, entries, "big", BIG), _pick(chance, entries, "small", SMALL)
        if (story["big"], story["small"]) not in pairs:
            break
    story["food"], story["place"] = _pick(chance, entries, "food", FOODS), _pick(chance, entries, "place", PLACES)
    told = {tuple(entry["scenes"]) for entry in entries}
    plots = [plot for plot in all_plots() if plot not in told
             and not (story["food"] == "apple" and "blow" in plot)  # that tree is full of other apples
             and not (story["small"] == "frog" and "hop" in plot)]  # a frog can swim
    score = {plot: _likeness(plot, entries) / boost(entries, lambda entry, p=plot: entry["scenes"][1] == p[1]) for plot in plots}
    best = min(score.values())
    story["scenes"] = list(chance.choice([plot for plot in plots if score[plot] <= best + .15]))
    story["title"] = make_title(chance, entries, story)
    plural, _ = FOODS[story["food"]]
    gift = GIFT[story["scenes"][6]].format(f=story["food"], p=plural.lower())
    story["description"] = (
        f"One last {story['food']}, two hungry friends! {story['big'].title()} and {story['small'].title()} fight over it... "
        f"and {WHAT[story['scenes'][1]]}! Alone they cannot get it back. Together they can. And whoever shares gets "
        f"{gift}! {BIG[story['big']]}{SMALL[story['small']]}")
    return story


# ---------- the words of the upload ----------
def viral_hashtags(youtube) -> list[str]:
    """Today's viral lookup among children's animal cartoons: which hashtags that are true for us do they carry?"""
    from . import trends

    since = (datetime.now(timezone.utc) - timedelta(days=30)).strftime("%Y-%m-%dT%H:%M:%SZ")

    def search(query: str) -> list[str]:
        found = youtube.search().list(part="id", q=query, type="video", videoDuration="short", order="viewCount",
                                      publishedAfter=since, regionCode="US", relevanceLanguage="en", maxResults=50).execute()
        return [item["id"]["videoId"] for item in found.get("items", []) if "videoId" in item.get("id", {})]

    ids = list(dict.fromkeys(video for query in SEARCHES for video in trends._hint(f"Viral search '{query}'", search, query)))
    votes, shown = {}, 0
    for start in range(0, len(ids), 50):
        for video in sorted(trends._hint("Viral video details", trends._details, youtube, ids[start:start + 50]),
                            key=trends._view_count, reverse=True):
            snippet = video["snippet"]
            if trends._view_count(video) < 100_000 or trends.NOT_OURS.search(snippet["title"]):
                continue
            if shown < 12:
                shown += 1
                print(f"  viral now: {snippet['title'][:90]} ({trends._views(trends._view_count(video))} views)")
            for tag in trends._hashtags(snippet):
                votes.setdefault(tag, set()).add(snippet.get("channelId"))
    spelling = {name.lower(): f"#{name}" for name in TRUE_HASHTAGS}
    return [spelling[tag] for tag in sorted(votes, key=lambda tag: (-len(votes[tag]), tag)) if tag in spelling]


def build_body(story: dict, publish_at: datetime | None = None) -> dict:
    if story.get("song"):
        return song_body(story)
    if story.get("long"):
        return long_body(story)
    names = f"{story['big']} and {story['small']}"
    hashtags = list(dict.fromkeys([*HASHTAGS[:2], *story.get("viral_hashtags", [])[:4], *HASHTAGS[2:],
                                   f"#{story['big'].title()}", f"#{story['small'].title()}"]))[:10]
    title = story["title"] + (SERIES if len(story["title"]) + len(SERIES) <= 70 else "")
    body = {
        "snippet": {
            "title": f"{title} #Shorts"[:100],
            "description": (f"{story['description']}\n\nA new funny animal story every day, with new animals, in Munchy Meadow! "
                            f"No words, so children everywhere can enjoy it. 🌍\n\n{' '.join(hashtags)}\n\n"
                            "Original characters, stories, sounds and 3D animation, made with a computer."),
            "tags": [f"{names} cartoon", f"funny {story['big']}", f"funny {story['small']}", f"{story['big']} vs {story['small']}",
                     f"{story['food']} cartoon", "funny animal cartoon", "cartoon for kids", "3d animation for kids",
                     "no dialogue cartoon", "wordless cartoon", "cute animals", "sharing story for kids", "munchy meadow"],
            "categoryId": "1",  # Film & Animation
            "defaultLanguage": "en",
        },
        "status": {"privacyStatus": config.PRIVACY_STATUS, "selfDeclaredMadeForKids": True, "containsSyntheticMedia": False,
                   "embeddable": True},
    }
    if publish_at:
        body["status"].update(privacyStatus="private", publishAt=publish_at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
    return body


def long_body(story: dict) -> dict:
    """The words of a long episode: a wide video, so no #Shorts."""
    return {
        "snippet": {
            "title": f"{story['title']}{SERIES} for Kids"[:100],
            "description": (f"{story['description']}\n\nNo words, so children everywhere can enjoy it. 🌍\n\n"
                            "#MunchyMeadow #FunnyAnimals #CartoonForKids\n\n"
                            "Original characters, story, sounds and 3D animation, made with a computer."),
            "tags": ["funny animal cartoon", "cartoon for kids", "hamster cartoon", "elephant cartoon", "3d animation for kids",
                     "no dialogue cartoon", "wordless cartoon", "animated short film for kids", "funny hamster",
                     "sharing story for kids", "caring and sharing", "munchy meadow"],
            "categoryId": "1", "defaultLanguage": "en"},
        "status": {"privacyStatus": config.PRIVACY_STATUS, "selfDeclaredMadeForKids": True, "containsSyntheticMedia": False,
                   "embeddable": True}}


def lyrics(name: str) -> str:
    """The words of a song, one line for every bar, as parents and teachers look for them."""
    from . import sing

    song, lines = sing.load(name), []
    for line in song["lines"]:
        said = list(dict.fromkeys(note[3] for note in line["notes"]))
        times = max(1, sum(note[3] == said[0] and note[4] == 0 for note in line["notes"]))
        lines.append(" ".join(song["phrases"][phrase][0] for phrase in said for _ in range(times)))
    return "\n".join(lines)


def song_body(story: dict) -> dict:
    """The words of a song: a wide video, so no #Shorts. The searches are the ones parents and teachers really type."""
    return {
        "snippet": {
            "title": f"{story['title']} {story['subtitle']}"[:100],
            "description": (f"{story['description']}\n\n🎵 Sing along:\n{lyrics(story['song'])}\n\n"
                            "👏 Clap, hop, stomp and count along: a movement song and brain break for toddlers, preschool and "
                            "kindergarten.\n\n#KidsSongs #AnimalSong #MunchyMeadow\n\n"
                            "Original song, characters and 3D animation, made with a computer."),
            "tags": story["tags"],
            "categoryId": "1", "defaultLanguage": "en"},
        "status": {"privacyStatus": config.PRIVACY_STATUS, "selfDeclaredMadeForKids": True, "containsSyntheticMedia": False,
                   "embeddable": True}}


# ---------- the jobs ----------def _connect():
    from . import youtube as youtube_api

    youtube = youtube_api.service(TOKEN)
    youtube_api.check_channel(youtube, HANDLE)
    return youtube


def track(youtube, entries: list[dict], moment: datetime) -> None:
    """Writes down how the last episodes are doing, so the next ones can learn from it."""
    recent = [entry for entry in entries[-45:] if entry.get("video_id")]
    found = {item["id"]: int(item["statistics"].get("viewCount", 0)) for item in youtube.videos().list(
        part="statistics", id=",".join(entry["video_id"] for entry in recent)).execute().get("items", [])}
    for entry in recent:
        if entry["video_id"] in found:
            entry["views"] = found[entry["video_id"]]
            entry["days"] = (moment.astimezone(VIEWERS).date() - datetime.fromisoformat(entry["date"]).date()).days
            print(f"  {entry['date']}  {entry['views']:>8} views  {entry['title']}")


def write(work: Path, trial: bool, sample: str = "") -> None:
    if sample:  # a long episode saved in studio/samples, only to look at
        from . import film

        if not trial:
            raise ValueError("A saved sample can only be made as a trial")
        work.mkdir(parents=True, exist_ok=True)
        (work / "daily.json").write_text(json.dumps(film.sample(sample), ensure_ascii=False, indent=2), encoding="utf-8")
        return
    entries, moment = history.load(STATE), history.now()
    slot = next_slot(entries, moment)
    if trial:
        slot = slot or (f"trial-{moment:%d%H%M}", None)
    if not slot:
        raise RuntimeError("Today's episode is already made")
    tags = []
    if not trial:
        youtube = _connect()
        track(youtube, entries, moment)
        history.save(entries, STATE)
        tags = viral_hashtags(youtube)
    story = {**create(entries, slot[0]), "viral_hashtags": tags}
    work.mkdir(parents=True, exist_ok=True)
    (work / "daily.json").write_text(json.dumps(story, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{story['title']}\n  {story['big']} + {story['small']}, {story['food']}, {story['place']}: {', '.join(story['scenes'])}")


def post(work: Path, parts: Path, upload: bool) -> None:
    from . import film, qc
    from . import youtube as youtube_api

    video = config.OUTPUT_DIR / f"munchy-{history.now():%Y%m%d-%H%M}.mp4"
    thumb = video.with_name(video.stem + "-thumb.jpg")
    story = film.finish(work, parts, video, thumb)
    if story.get("long") and upload:
        raise RuntimeError("A long episode is only uploaded after the user has seen it")
    qc.words(build_body(story)["snippet"])
    if not upload:
        return
    entries = history.load(STATE)
    slot = next_slot(entries, history.now())
    if not slot:  # another run was faster
        print("Not uploaded: this day already has its episode")
        return
    day, publish_at = slot
    youtube = _connect()
    video_id = youtube_api.upload(youtube, story, video, body=build_body(story, publish_at))
    entries.append({"date": day, "video_id": video_id,
                    **{key: story[key] for key in ("title", "title_kind", "big", "small", "food", "place", "scenes")}})
    history.save(entries, STATE)
    print(f"Uploaded: https://www.youtube.com/shorts/{video_id}"
          + (f" (goes public {publish_at:%a %d %b %I %p} New York time)" if publish_at else ""))
    youtube_api.set_thumbnail(youtube, video_id, thumb)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Make today's Munchy Meadow episode")
    parser.add_argument("step", choices=("slot", "write", "post"))
    parser.add_argument("work", type=Path, nargs="?")
    parser.add_argument("parts", type=Path, nargs="?")
    parser.add_argument("--trial", action="store_true")
    parser.add_argument("--sample", default="")
    parser.add_argument("--upload", action="store_true")
    args = parser.parse_args(argv)
    if args.step == "slot":
        slot = next_slot(history.load(STATE), history.now())
        print(slot[0] if slot else "")
    elif args.step == "write":
        write(args.work, args.trial, args.sample)
    else:
        post(args.work, args.parts, args.upload)
    return 0


if __name__ == "__main__":
    sys.exit(main())
