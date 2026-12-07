"""Every day: reads how each Short performed, works out why, sets the strategy for the next uploads,
and picks a clear hit for a Part 2.

The strategy only steers topic choice, hooks, titles and which formats appear more often.
It can never switch off a safety rule, the fact-check or format variety."""
import json
from datetime import date, datetime
from pathlib import Path

from . import config, history

SLOT_TIMES = {"noon": (12, 0), "afternoon": (16, 0), "evening": (20, 0)}


def load(path: Path = config.STRATEGY_FILE) -> dict:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def is_due(strategy: dict, today: date, entries: list[dict]) -> bool:
    if not entries:
        return False
    since = strategy.get("updated") or entries[0]["date"]
    return (today - date.fromisoformat(since)).days >= config.STRATEGY_DAYS


def uploaded_at(entry: dict) -> datetime:
    hour, minute = SLOT_TIMES.get(entry.get("slot"), (12, 0))
    return datetime.fromisoformat(entry["date"]).replace(hour=hour, minute=minute, tzinfo=config.TIMEZONE)


def fetch_stats(youtube, entries: list[dict], moment: datetime) -> None:
    """Adds current views, likes and comments to each entry that has a video."""
    ids = [e["video_id"] for e in entries if e.get("video_id")]
    found = {}
    for start in range(0, len(ids), 50):
        response = youtube.videos().list(part="statistics", id=",".join(ids[start:start + 50])).execute()
        for item in response.get("items", []):
            stats = item.get("statistics", {})
            found[item["id"]] = {
                "views": int(stats.get("viewCount", 0)),
                "likes": int(stats.get("likeCount", 0)),
                "comments": int(stats.get("commentCount", 0)),
                "checked": moment.isoformat(timespec="minutes"),
            }
    for entry in entries:
        if entry.get("video_id") in found:
            entry["stats"] = found[entry["video_id"]]


def _rows(entries: list[dict], moment: datetime) -> list[dict]:
    rows = []
    for entry in entries:
        if "stats" not in entry:
            continue
        hours = (moment - uploaded_at(entry)).total_seconds() / 3600
        if hours < config.MIN_REVIEW_AGE_HOURS:
            continue
        stats = entry["stats"]
        rows.append({
            "date": entry["date"], "format": entry.get("format", ""), "pillar": entry.get("pillar", ""),
            "title": entry["title"], "topic": entry["topic"],
            "views": stats["views"], "likes": stats["likes"], "comments": stats["comments"],
            "days_live": round(hours / 24, 1),
        })
    return rows


def _summary_by(rows: list[dict], field: str, options) -> dict:
    summary = {}
    for name in options:
        views = [r["views"] for r in rows if r[field] == name]
        if views:
            summary[name] = {"videos": len(views), "average_views": round(sum(views) / len(views))}
    return summary


def _format_summary(rows: list[dict]) -> dict:
    return {"series": _summary_by(rows, "pillar", config.PILLARS),
            "styles": _summary_by(rows, "format", config.FORMATS)}


REVIEW_SCHEMA = {
    "type": "object",
    "required": ["diagnosis", "plan", "favour_pillars", "avoid_pillars", "favour_formats", "avoid_formats"],
    "properties": {
        "diagnosis": {"type": "array", "items": {"type": "string"}},
        "plan": {"type": "string"},
        "favour_pillars": {"type": "array", "items": {"type": "string", "enum": list(config.PILLARS)}},
        "avoid_pillars": {"type": "array", "items": {"type": "string", "enum": list(config.PILLARS)}},
        "favour_formats": {"type": "array", "items": {"type": "string", "enum": list(config.FORMATS)}},
        "avoid_formats": {"type": "array", "items": {"type": "string", "enum": list(config.FORMATS)}},
    },
}


def _ask_for_review(session, rows: list[dict], summary: dict, previous: dict) -> dict:
    from . import brain

    best = sorted(rows, key=lambda r: r["views"], reverse=True)
    table = "\n".join(
        f"- {r['date']} | {r['pillar'] or 'old comedy'} | {r['format']} | {r['views']} views, {r['likes']} likes, "
        f"{r['comments']} comments, "
        f"{r['days_live']} days live | {r['title']}" for r in best
    )
    old_plan = previous.get("plan", "(no earlier strategy: this is the first review)")
    return brain.ask(session, f"""You are reviewing our YouTube Shorts channel every day to find what gets views.
Remember what our numbers already showed: funny or emotional STORIES got about 20 times the views of plain lessons.

Every Short we published, best first:
<videos>
{table}
</videos>

Average views per series (pillar) and per episode style (format):
<summary>
{json.dumps(summary, ensure_ascii=False)}
</summary>

The previous strategy, which these numbers partly reflect:
<previous_strategy>
{old_plan}
</previous_strategy>

1. diagnosis: 3 to 5 short points explaining, from these numbers only, what the best Shorts have in common
   (series, story idea, main character, opening line, ending, title wording, style) and what the weakest ones did
   wrong. Say plainly if there is too little data to be sure. Do not invent numbers.
2. plan: the strategy for the next few uploads (it is reviewed again every day) in at most 150 words: which kinds
   of stories to lean into, how to open the first 2 seconds, what kind of ending lands, which title patterns to
   copy, and ONE new thing to test next so the following review can measure it.
   Keep everything honest and safe: no clickbait, no misleading titles, no asking for likes, no copying other
   channels, no repeating topics, no financial advice or promises. Variety of series and styles must stay.
3. favour_pillars: 1 or 2 series that did best. avoid_pillars: 0 or 1 series that clearly did worst.
   favour_formats: 1 or 2 styles that did best. avoid_formats: 0 to 2 styles that clearly did worst.
   Everything still appears now and then. Leave these empty if the data cannot tell.""", REVIEW_SCHEMA)


def _report(moment: datetime, rows: list[dict], summary: dict, review: dict) -> str:
    rows = sorted(rows, key=lambda r: r["views"], reverse=True)
    lines = [
        f"# Daily review: {moment.date().isoformat()}",
        "",
        "Made automatically from YouTube view counts, every day. The plan below steers the next Shorts.",
        "",
        "## Why some Shorts did better",
        "",
        *[f"- {point}" for point in review["diagnosis"]],
        "",
        "## Plan for the next uploads",
        "",
        review["plan"],
        "",
        f"Shown more often: {', '.join(review['favour_pillars'] + review['favour_formats']) or 'no change'}. "
        f"Shown less often: {', '.join(review['avoid_pillars'] + review['avoid_formats']) or 'none'}.",
        "",
        "## Series and styles",
        "",
        "| Series or style | Shorts | Average views |",
        "|---|---|---|",
        *[f"| {name} | {s['videos']} | {s['average_views']} |"
          for group in summary.values() for name, s in group.items()],
        "",
        "## Every Short, best first",
        "",
        "| Date | Views | Likes | Comments | Series | Style | Title |",
        "|---|---|---|---|---|---|---|",
        *[f"| {r['date']} | {r['views']} | {r['likes']} | {r['comments']} | {r['pillar'] or 'old comedy'} | "
          f"{r['format']} | {r['title'].replace('|', '/')} |" for r in rows],
        "",
    ]
    return "\n".join(lines)


def pick_sequel(rows: list[dict], entries: list[dict]) -> dict | None:
    """The Short that clearly beat the others gets a Part 2, once (successful story channels do exactly this)."""
    if len(rows) < 3:
        return None
    views = sorted(r["views"] for r in rows)
    median = views[len(views) // 2]
    best = max(rows, key=lambda r: r["views"])
    done = {entry.get("sequel_of") for entry in entries}
    if best["views"] < max(config.SEQUEL_MIN_VIEWS, config.SEQUEL_FACTOR * max(1, median)) or best["title"] in done:
        return None
    return {"title": best["title"], "topic": best["topic"],
            "pillar": best["pillar"] if best["pillar"] in config.PILLARS else "comedy"}


def pick_winners(rows: list[dict]) -> list[dict]:
    """Recent Shorts that clearly beat the channel's usual views. The next few stories take on similar everyday
    situations (never the same story), until the hit is more than FOLLOW_DAYS old."""
    if len(rows) < config.MIN_REVIEW_VIDEOS:
        return []
    views = sorted(r["views"] for r in rows)
    median = views[len(views) // 2]
    bar = max(config.SEQUEL_MIN_VIEWS, config.SEQUEL_FACTOR * max(1, median))
    hits = [r for r in rows if r["views"] >= bar and r["days_live"] <= config.FOLLOW_DAYS]
    hits.sort(key=lambda r: r["views"], reverse=True)
    return [{"title": r["title"], "topic": r["topic"], "views": r["views"]} for r in hits[:3]]


def plan_text(strategy: dict) -> str:
    """The plan the writer follows, plus our recent hits to build on."""
    plan = strategy.get("plan", "")
    winners = strategy.get("winners") or []
    if not winners:
        return plan
    hits = "\n".join(f"- {w['title']} ({w['views']} views): {w['topic']}" for w in winners)
    return f"""{plan}

Our recent hits, far above our usual views:
{hits}
Double down on what made them work: a NEW everyday situation of the same kind (the same sort of moment viewers
live through, the same kind of main character and twist), with a title in the same pattern. Never repeat or
reword their stories, and never call the new one a "Part 2": it must stand on its own for a viewer who never saw
the hit.""".strip()


def review_if_due(session, youtube, entries: list[dict], moment: datetime) -> dict:
    """Returns the strategy to use now. Never stops an upload: on any problem it keeps the old strategy."""
    strategy = load()
    if not is_due(strategy, moment.date(), entries):
        return strategy
    try:
        fetch_stats(youtube, entries, moment)
        history.save(entries)
        rows = _rows(entries, moment)
        if len(rows) < config.MIN_REVIEW_VIDEOS:
            print(f"Daily review waits: only {len(rows)} Shorts are at least {config.MIN_REVIEW_AGE_HOURS} hours old")
            return strategy
        sequel = pick_sequel(rows, entries) if config.MAKE_PART_TWOS else None
        if sequel:
            print(f"Clear hit found, next episode is its Part 2: {sequel['title']}")
        winners = pick_winners(rows)
        if winners:
            print("Recent hits to build on: " + "; ".join(f"{w['title']} ({w['views']})" for w in winners))
        strategy = {**strategy, "sequel": sequel, "winners": winners}  # kept even if the AI review below fails
        summary = _format_summary(rows)
        review = _ask_for_review(session, rows, summary, strategy)
        strategy = {"updated": moment.date().isoformat(), **review, "sequel": sequel, "winners": winners}
        config.STRATEGY_FILE.parent.mkdir(parents=True, exist_ok=True)
        config.STRATEGY_FILE.write_text(json.dumps(strategy, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        config.REPORT_FILE.write_text(_report(moment, rows, summary, review), encoding="utf-8")
        print(f"Daily review done. New plan: {review['plan']}")
    except Exception as error:  # a failed review must never block the day's Short
        print(f"Daily review skipped: {error}")
    return strategy
