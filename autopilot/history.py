"""Remembers past uploads so stories never repeat and a re-run cannot double-post."""
import json
import re
from datetime import datetime
from pathlib import Path

from . import config


def now() -> datetime:
    return datetime.now(config.TIMEZONE)


def slot_for(moment: datetime) -> str:
    return next(name for name, ends in config.SLOTS if moment.hour < ends)


def load(path: Path = config.HISTORY_FILE) -> list[dict]:
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8"))


def can_upload(entries: list[dict], moment: datetime) -> tuple[bool, str]:
    today = moment.date().isoformat()
    todays = [e for e in entries if e["date"] == today]
    if len(todays) >= config.MAX_UPLOADS_PER_DAY:
        return False, f"daily limit of {config.MAX_UPLOADS_PER_DAY} already reached"
    slot = slot_for(moment)
    if any(e["slot"] == slot for e in todays):
        return False, f"the {slot} Short is already uploaded"
    return True, slot


def next_choice(entries: list[dict], field: str, options, favour=(), avoid=()) -> str:
    """Pick the option used least recently, leaning toward this week's winners
    while still using every option now and then so the channel never looks repetitive."""
    recent = [e.get(field) for e in reversed(entries)]
    # Least recently used first; never-used options first of all, in config order
    by_age = sorted(options, key=lambda f: recent.index(f) if f in recent else len(recent), reverse=True)
    favour = [f for f in by_age if f in favour]
    # A favoured option fills at most every other video, and never two of the last three
    if favour and not (recent and recent[0] in favour):
        for name in favour:
            if name not in recent[:2]:
                return name
    for name in by_age:
        if not (name in avoid and name in recent[:10]):  # weak options still appear about once in 10
            return name
    return by_age[0]


def formats_for(pillar: str = "") -> list[str]:
    """The story styles a series may use: its own list, or every style except the horror ones."""
    own = config.PILLARS.get(pillar, {}).get("formats")
    return list(own) if own else [name for name in config.FORMATS
                                  if name not in config.HORROR_FORMATS + config.SOCIETY_FORMATS
                                  and name != config.GAG_FORMAT]


def gag_due(entries: list[dict], pillar: str) -> bool:
    """A quick gag every GAG_EVERY-th Short of the comedy series: after GAG_EVERY - 1 Shorts without one."""
    if pillar not in config.GAG_PILLARS or not config.GAG_EVERY:
        return False
    since = 0
    for entry in reversed(entries):
        if entry.get("format") == config.GAG_FORMAT:
            break
        since += 1
    return since >= config.GAG_EVERY - 1


def next_format(entries: list[dict], strategy: dict | None = None, pillar: str = "") -> str:
    strategy = strategy or {}
    if gag_due(entries, pillar):
        return config.GAG_FORMAT
    options = formats_for(pillar)
    if len(options) == 1:
        return options[0]
    return next_choice(entries, "format", options, strategy.get("favour_formats", []),
                       set(strategy.get("avoid_formats", [])))


def next_pillar(entries: list[dict], strategy: dict | None = None) -> str:
    """With a focus set, the focus series in their fixed repeating order (one clear niche). Otherwise two of every
    three Shorts are mass-appeal series (our clear winners) and the third rotates through the rest."""
    strategy = strategy or {}
    if config.FOCUS_PILLARS:
        done = sum(1 for entry in entries if entry.get("pillar") in config.FOCUS_PILLARS)
        return config.FOCUS_PILLARS[done % len(config.FOCUS_PILLARS)]
    recent = [e.get("pillar") for e in reversed(entries)][:2]
    laughs = len(recent) == 2 and all(p in config.MASS_PILLARS for p in recent)
    options = [p for p in config.PILLARS if p != "society" and (p in config.MASS_PILLARS) != laughs]
    return next_choice(entries, "pillar", options, strategy.get("favour_pillars", []),
                       set(strategy.get("avoid_pillars", [])))


STOPWORDS = {
    "the", "and", "for", "with", "how", "why", "what", "from", "that", "this", "into", "your", "are", "was",
    "hai", "kya", "kaise", "kyun", "aur", "mein", "main", "par", "sakta", "sakti", "hota", "hoti", "jaata",
    "wala", "wali", "ek", "ka", "ki", "ke", "ko", "se", "bhi", "nahi", "kitna", "kitni", "poore", "poora",
}


def _words(text: str) -> set[str]:
    words = {w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 2 and w not in STOPWORDS}
    return {w[:-1] if w.endswith("s") and len(w) > 4 else w for w in words}


def similarity(a: str, b: str) -> float:
    left, right = _words(a), _words(b)
    if not left or not right:
        return 0.0
    return len(left & right) / min(len(left), len(right))


def repeat_problem(entries: list[dict], text: str, url: str = "") -> str:
    """Returns why this topic or title repeats an earlier Short, or "" when it is new."""
    for entry in entries:
        if url and url in (entry.get("news_url"), *entry.get("sources", [])):
            return f"this news story was already used for: {entry['topic']}"
        for old in (entry["topic"], entry.get("title", "")):
            if similarity(text, old) >= config.REPEAT_SIMILARITY:
                return f"too similar to an earlier Short: {old}"
    return ""


def public_times(entries: list[dict]) -> list[datetime]:
    """When our latest Shorts went public or will go public (written down since 26 Dec 2026)."""
    return [datetime.fromisoformat(entry["public"]) for entry in entries[-20:] if entry.get("public")]


def record(entries: list[dict], moment: datetime, short: dict, video_id: str,
           path: Path = config.HISTORY_FILE, public: datetime | None = None) -> None:
    entries.append({
        "date": moment.date().isoformat(),
        "slot": slot_for(moment),
        "public": (public or moment).isoformat(timespec="minutes"),
        "topic": short["topic"],
        "format": short["format"],
        "pillar": short.get("pillar", ""),
        "sequel_of": short.get("sequel_of", ""),
        "title": short["title"],
        "video_id": video_id,
        "sources": short["sources"],
        "news_url": short.get("news_url", ""),
        **{field: short[field] for field in ("situation", "hero", "smart") if field in short},  # 3D society stories
    })
    save(entries, path)


def save(entries: list[dict], path: Path = config.HISTORY_FILE) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
