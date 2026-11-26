"""Cartoon channel settings. Change the values here; secrets stay in environment variables."""
import os
from datetime import timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = ROOT / "output"
HISTORY_FILE = ROOT / "state" / "history.json"
STRATEGY_FILE = ROOT / "state" / "strategy.json"
REPORT_FILE = ROOT / "state" / "weekly-report.md"

# Channel: the cartoons have their own channel, separate from the science Shorts
CHANNEL_NAME = "Toon Dhamaka"
CHANNEL_HANDLE = "@toondhamakaofficial"  # Uploads are refused on any other channel
NICHE = "original funny cartoon mini-stories about everyday Indian life"
LANGUAGE = "Hinglish"
REGION = "IN"
TIMEZONE = timezone(timedelta(hours=5, minutes=30))
PRIVACY_STATUS = os.getenv("PRIVACY_STATUS", "public")
YOUTUBE_CATEGORY_ID = "23"  # Comedy
TREND_CATEGORY_IDS = ("23", "24")  # Comedy, Entertainment

# One cartoon a day at about 8 PM India time: fewer, better videos are safer for monetization
MAX_UPLOADS_PER_DAY = 1
SLOTS = (("noon", 14), ("afternoon", 18), ("evening", 24))  # slot name, ends before this hour

# Story hashtags come first (YouTube shows the first 3 above the title), then these. Keep the total under 10:
# YouTube ignores every hashtag on a video that has more than 15.
BASE_HASHTAGS = ("#Shorts", "#ToonDhamaka", "#HindiCartoon", "#DesiComedy", "#Funny", "#Comedy")
TRACK_DAYS = 7  # Each Short's views, likes and comments are recorded every day for its first 7 days
REPEAT_SIMILARITY = 0.6
STRATEGY_DAYS = 7
MIN_REVIEW_AGE_HOURS = 48
MIN_REVIEW_VIDEOS = 4

# Free Gemini models, tried in this order if one is busy or hits its free limit
TEXT_MODELS = ("gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite")
TTS_MODELS = ("gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts")
RETRY_WAITS = (0, 60, 180, 420)
MAX_ATTEMPTS = 3

# Voice: one lively storyteller who performs every character
TTS_PROVIDER = os.getenv("TTS_PROVIDER", "gemini")
TTS_VOICE = "Puck"
TTS_STYLE = ("a playful Indian cartoon storyteller speaking natural Hinglish with comic timing, "
             "giving each character a clearly different voice and pausing before the punchline")
TTS_SAMPLE_RATE = 24000

# Recurring original cast: a familiar cast is what makes viewers come back for the next episode
CAST = {
    "bunty": "Bunty, 24, overconfident roommate whose genius plans always backfire",
    "pinky": "Pinky, 23, Bunty's sharp, sarcastic friend who is usually right",
    "dadi": "Dadi, Bunty's savage grandmother who wins every argument with one line",
    "uncle": "Verma Uncle, the nosy neighbour who has advice about everything",
    "moti": "Moti, Bunty's lazy dog who reacts silently with expressions (never speaks)",
}
SPEAKERS = (*CAST, "narrator")
SETTINGS = ("home", "kitchen", "street", "office", "park", "night_terrace", "market", "railway")
EMOTIONS = ("happy", "smug", "angry", "shocked", "sad", "laughing", "confused", "neutral")
ACTIONS = ("idle", "jump", "shake", "walk_in", "squash", "facepalm", "wave")

# Story styles, rotated so the channel stays varied; the weekly review favours the ones that work
FORMATS = {
    "plan_backfires": "Bunty has a genius plan to make life easier; it backfires in a funny way.",
    "dadi_wins": "Someone tries to outsmart Dadi; Dadi wins with one savage line.",
    "relatable_desi": "An everyday Indian situation everyone knows (relatives, traffic, bills, Wi-Fi), exaggerated.",
    "misunderstanding": "One word or message is misunderstood and the confusion snowballs.",
    "twist_ending": "The story seems to go one way, then a final twist flips it.",
    "uncle_advice": "Verma Uncle gives confident advice that goes hilariously wrong.",
    "moti_reacts": "A human situation told so that Moti the dog's silent reaction is the punchline.",
}

# Video
WIDTH = 1080
HEIGHT = 1920
FPS = 30
MIN_SECONDS = 25
MAX_SECONDS = 58
