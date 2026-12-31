"""Uploads one hand-made Munchy Meadow Short, exactly the file the owner has watched and said yes to.

  python -m autopilot.kids_approved FOLDER NAME           checks everything and uploads it
  python -m autopilot.kids_approved FOLDER NAME --check   only checks, uploads nothing

FOLDER holds NAME.mp4 and NAME.jpg (the cover), studio/samples/NAME.json its words. It comes on top of the daily
episode, two hours after it, so the two never compete for the same children."""
import argparse
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import config, film, history, kids, qc

STATE = config.ROOT / "state" / "kids-approved.json"
AFTER = 2  # hours after the daily episode


def free_time(moment: datetime) -> datetime:
    """The next time children in the United States are free and the daily episode is already two hours old."""
    local = moment.astimezone(kids.VIEWERS)
    for days in range(3):
        day = (local + timedelta(days=days)).replace(minute=0, second=0, microsecond=0)
        start, _ = kids.WEEKEND if day.weekday() >= 5 else kids.WEEKDAY
        when = day.replace(hour=start + AFTER)
        if when - local >= timedelta(minutes=30):
            return when
    raise RuntimeError("No free time found")


def earliest(story: dict) -> datetime:
    """Now, or the start of the day the owner chose ("not_before": "2027-01-02" in its saved words)."""
    day = story.get("not_before")
    return max(history.now(), datetime.fromisoformat(day).replace(tzinfo=kids.VIEWERS)) if day else history.now()


def build_body(story: dict, publish_at: datetime, viral=()) -> dict:
    hashtags = list(dict.fromkeys([*story["hashtags"][:3], *viral[:3], *story["hashtags"][3:]]))[:8]
    return {
        "snippet": {"title": story["title"], "description": f"{story['description']}\n\n{' '.join(hashtags)}\n\n{story['made']}",
                    "tags": story["tags"], "categoryId": "1", "defaultLanguage": "en"},
        # truly for children, so always declared (COPPA); a cartoon is not realistic footage, and "made" names the AI openly
        "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": True, "containsSyntheticMedia": False,
                   "embeddable": True, "publishAt": publish_at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}}


def post(folder: Path, name: str, only_check: bool = False) -> None:
    from . import youtube as youtube_api

    story, done = film.sample(name), json.loads(STATE.read_text(encoding="utf-8")) if STATE.is_file() else {}
    if name in done:
        print(f"Not uploaded: already posted as {done[name]['video_id']}")
        return
    video, cover, publish_at = folder / f"{name}.mp4", folder / f"{name}.jpg", free_time(earliest(story))
    seconds = film.check(video, story["seconds"])
    faults = qc.opening(video)
    if faults or not film.good_cover(cover):
        raise RuntimeError("Not uploaded: " + "; ".join(faults or ["the cover is missing or broken"]))
    print(f"Checked: {seconds:.1f} seconds, size, sound, no black or frozen pictures; public {publish_at:%a %d %b %I %p} New York time")
    if only_check:
        qc.words(build_body(story, publish_at)["snippet"])
        return
    youtube = youtube_api.service(kids.TOKEN)
    youtube_api.check_channel(youtube, kids.HANDLE)
    body = build_body(story, publish_at, kids.viral_hashtags(youtube))
    qc.words(body["snippet"])
    video_id = youtube_api.upload(youtube, story, video, body=body)
    done[name] = {"video_id": video_id, "public": publish_at.isoformat(), "title": story["title"]}
    STATE.write_text(json.dumps(done, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Uploaded: https://www.youtube.com/shorts/{video_id} (goes public {publish_at:%a %d %b %I %p} New York time)")
    youtube_api.set_thumbnail(youtube, video_id, cover)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Upload an approved Munchy Meadow Short")
    parser.add_argument("folder", type=Path)
    parser.add_argument("name")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)
    post(args.folder, args.name, args.check)
    return 0


if __name__ == "__main__":
    sys.exit(main())
