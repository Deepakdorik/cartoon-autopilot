"""Connects to the channel and uploads the finished Short."""
import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

from . import config

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]
TOKEN_FILE = config.ROOT / "secrets" / "token.json"
RETRY_STATUSES = {500, 502, 503, 504}


def service():
    raw = os.getenv("YOUTUBE_TOKEN_JSON")
    if not raw and TOKEN_FILE.exists():
        raw = TOKEN_FILE.read_text(encoding="utf-8")
    if not raw:
        raise RuntimeError("YouTube is not connected. Run: python -m autopilot.connect")
    credentials = Credentials.from_authorized_user_info(json.loads(raw), SCOPES)
    if not credentials.valid:
        credentials.refresh(Request())
    return build("youtube", "v3", credentials=credentials, cache_discovery=False)


def check_channel(youtube) -> None:
    """Stop unless the signed-in channel is the one this tool is allowed to post to."""
    items = youtube.channels().list(part="snippet", mine=True).execute().get("items", [])
    handles = [item["snippet"].get("customUrl", "").lower() for item in items]
    if config.CHANNEL_HANDLE not in handles:
        found = ", ".join(handle or "(no handle)" for handle in handles) or "no channel"
        raise RuntimeError(f"Wrong YouTube channel: expected {config.CHANNEL_HANDLE}, signed in to {found}")


def hashtags(short: dict) -> list[str]:
    """Topic hashtags first (YouTube shows the first 3 above the title), then the channel's own."""
    found, seen = [], set()
    series = config.PILLARS.get(short.get("pillar", ""), {}).get("hashtags", ())
    title = short.get("title", "")
    question = [tag for pattern, tags in (
        (r"\b(kyun|kyon|why)\b", ("#Why", "#Kyun")), (r"\b(kaise|how)\b", ("#How", "#Kaise")),
        (r"\b(kahan|kaha|where)\b", ("#Where",)), (r"\b(possible|sambhav)\b", ("#Possible",)),
        (r"\b(rupees?|rs\.?|paisa|paise|salary|money)\b", ("#Rupees", "#Paisa")),
    ) if re.search(pattern, title, re.IGNORECASE) for tag in tags]  # only tags that match the video
    for raw in [*short.get("hashtags", [])[:4], *question, *series, *config.BASE_HASHTAGS]:
        tag = "#" + re.sub(r"[^0-9A-Za-z]", "", raw)
        if len(tag) > 2 and tag.lower() not in seen:
            seen.add(tag.lower())
            found.append(tag)
    return found[:config.MAX_HASHTAGS]


def build_body(short: dict, publish_at: datetime | None = None) -> dict:
    tags = hashtags(short)
    note = config.PILLARS.get(short.get("pillar", ""), {}).get("note", "")
    description = (
        f"{' '.join(tags)}\n\n"
        f"{short['description'].strip()}\n\n"
        + (f"{note}\n\n" if note else "")
        + "Original animated characters, new in every episode. Script, voice and animation are made with AI tools.\n"
        "The characters and their story are fictional."
    )
    keywords = list(dict.fromkeys([*short["tags"], *(t[1:] for t in tags[:3])]))
    body = {
        "snippet": {
            "title": short["title"].strip()[:100],
            "description": description[:4900],
            "tags": keywords[:15],
            "categoryId": config.YOUTUBE_CATEGORY_ID,
            "defaultLanguage": "hi",
            "defaultAudioLanguage": "hi",
        },
        "status": {
            "privacyStatus": config.PRIVACY_STATUS,
            "selfDeclaredMadeForKids": False,
            # The animations are clearly not realistic footage of real people, places or events.
            "containsSyntheticMedia": False,
            "embeddable": True,
        },
    }
    if publish_at:
        # Private now; YouTube itself makes it public at this time
        body["status"]["privacyStatus"] = "private"
        body["status"]["publishAt"] = publish_at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return body


def set_thumbnail(youtube, video_id: str, image_path: Path) -> bool:
    """Sets the custom thumbnail. Never fails the run: the video is already up (YouTube may refuse custom
    thumbnails until the channel is phone-verified)."""
    try:
        youtube.thumbnails().set(videoId=video_id,
                                 media_body=MediaFileUpload(str(image_path), mimetype="image/jpeg")).execute()
        print("Custom thumbnail set")
        return True
    except Exception as error:  # noqa: BLE001
        print(f"Custom thumbnail not set: {error}")
        return False


def upload(youtube, short: dict, video_path: Path, publish_at: datetime | None = None) -> str:
    media = MediaFileUpload(str(video_path), mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
    request = youtube.videos().insert(part="snippet,status", body=build_body(short, publish_at), media_body=media)
    response, failures = None, 0
    while response is None:
        try:
            _, response = request.next_chunk()
            failures = 0
        except HttpError as error:
            if error.status_code not in RETRY_STATUSES or failures >= 5:
                raise
            failures += 1
            time.sleep(2 ** failures)
    if "id" not in response:
        raise RuntimeError(f"Upload returned no video id: {response}")
    return response["id"]


def go_live_time(moment: datetime) -> datetime | None:
    """When the video should go public. None means right now (we are inside a good viewing window).
    GitHub sometimes starts the job hours late; a Short that goes live at 3 AM gets almost no first-hour views,
    so outside the windows it is scheduled for the start of the next one instead."""
    if config.PRIVACY_STATUS != "public":
        return None
    if any(start <= moment.hour < end for start, end in config.LIVE_WINDOWS):
        return None
    day = moment.replace(minute=0, second=0, microsecond=0)
    for offset in (0, 1):
        for start, _ in sorted(config.LIVE_WINDOWS):
            candidate = (day + timedelta(days=offset)).replace(hour=start)
            if candidate > moment:
                # Too close to schedule (the upload itself takes minutes): just go live now
                return None if candidate - moment < timedelta(minutes=20) else candidate
    return None
