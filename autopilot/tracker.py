"""Records every Short's views, likes and comments once a day for its first 7 days,
and writes state/performance.md so you can see how each video grows."""
from datetime import date, datetime

from . import config

REPORT_FILE = config.ROOT / "state" / "performance.md"


def _day(entry: dict, moment: datetime) -> int:
    """Day 1 is the upload day."""
    return (moment.date() - date.fromisoformat(entry["date"])).days + 1


def update(youtube, entries: list[dict], moment: datetime) -> bool:
    """Adds today's numbers to each Short that is 7 days old or younger. Costs 1 unit of YouTube quota."""
    young = [e for e in entries if e.get("video_id") and 1 <= _day(e, moment) <= config.TRACK_DAYS]
    if not young:
        return False
    response = youtube.videos().list(part="statistics", id=",".join(e["video_id"] for e in young[-50:])).execute()
    found = {item["id"]: item.get("statistics", {}) for item in response.get("items", [])}
    for entry in young:
        stats = found.get(entry["video_id"])
        if stats is None:
            continue
        numbers = {
            "views": int(stats.get("viewCount", 0)),
            "likes": int(stats.get("likeCount", 0)),
            "comments": int(stats.get("commentCount", 0)),
        }
        entry.setdefault("daily", {})[str(_day(entry, moment))] = numbers
        entry["stats"] = {**numbers, "checked": moment.isoformat(timespec="minutes")}
    return True


def report(entries: list[dict], moment: datetime) -> str:
    tracked = [e for e in entries if e.get("daily")]
    days = range(1, config.TRACK_DAYS + 1)
    lines = [
        "# 7-day performance",
        "",
        f"Updated {moment.strftime('%d %b %Y, %I:%M %p')} India time. Views at the end of each day since upload "
        "(Day 1 is the upload day). Updated automatically with every run.",
        "",
    ]
    if not tracked:
        return "\n".join(lines + ["No numbers yet: the first ones appear on the run after a Short is uploaded.", ""])

    week = [e for e in tracked if _day(e, moment) <= config.TRACK_DAYS]
    latest = lambda e: e["daily"][max(e["daily"], key=int)]  # noqa: E731
    if week:
        best = max(week, key=lambda e: latest(e)["views"])
        lines += [
            f"**Last 7 days:** {len(week)} Shorts, {sum(latest(e)['views'] for e in week):,} views, "
            f"{sum(latest(e)['likes'] for e in week):,} likes, {sum(latest(e)['comments'] for e in week):,} comments.",
            "",
            f"**Best so far:** [{best['title']}](https://www.youtube.com/shorts/{best['video_id']}) with "
            f"{latest(best)['views']:,} views.",
            "",
        ]
    lines += [
        "| Uploaded | Title | " + " | ".join(f"Day {d}" for d in days) + " | Likes | Comments |",
        "|---|---|" + "---|" * (config.TRACK_DAYS + 2),
    ]
    for entry in sorted(tracked, key=lambda e: (e["date"], e.get("slot", "")), reverse=True)[:60]:
        cells = [f"{entry['daily'][str(d)]['views']:,}" if str(d) in entry["daily"] else "" for d in days]
        title = entry["title"].replace("|", "/")
        lines.append(f"| {entry['date']} {entry.get('slot', '')} | [{title}](https://www.youtube.com/shorts/"
                     f"{entry['video_id']}) | " + " | ".join(cells) +
                     f" | {latest(entry)['likes']:,} | {latest(entry)['comments']:,} |")
    return "\n".join(lines + [""])


def write_report(entries: list[dict], moment: datetime) -> None:
    REPORT_FILE.parent.mkdir(parents=True, exist_ok=True)
    REPORT_FILE.write_text(report(entries, moment), encoding="utf-8")
