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
NICHE = "animated Hinglish explainer mini-stories that teach AI and tech, money, English and career skills"
LANGUAGE = "Hinglish"
REGION = "IN"
TIMEZONE = timezone(timedelta(hours=5, minutes=30))
PRIVACY_STATUS = os.getenv("PRIVACY_STATUS", "public")
YOUTUBE_CATEGORY_ID = "27"  # Education
TREND_CATEGORY_IDS = ("27", "28")  # Education, Science & Technology

# One cartoon a day at about 8 PM India time: fewer, better videos are safer for monetization
MAX_UPLOADS_PER_DAY = 1
SLOTS = (("noon", 14), ("afternoon", 18), ("evening", 24))  # slot name, ends before this hour

# Story hashtags come first (YouTube shows the first 3 above the title), then these. Keep the total under 10:
# YouTube ignores every hashtag on a video that has more than 15.
BASE_HASHTAGS = ("#Shorts", "#ToonDhamaka", "#HinglishTips", "#Animation")
MAX_HASHTAGS = 10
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
TTS_STYLE = ("a lively, friendly Indian explainer storyteller speaking natural Hinglish with energy and comic timing, "
             "giving each character a clearly different voice and stressing the key tip")
TTS_SAMPLE_RATE = 24000

# A new cast is drawn for every episode (see cast.py); the script only uses these roles
ROLES = ("learner", "guide", "friend")
SPEAKERS = (*ROLES, "narrator")
SETTINGS = ("studio", "home", "kitchen", "street", "office", "park", "night_terrace", "market", "railway")
EMOTIONS = ("happy", "smug", "angry", "shocked", "sad", "laughing", "confused", "neutral")
ACTIONS = ("idle", "jump", "shake", "walk_in", "squash", "facepalm", "wave")
CARD_KINDS = ("none", "tip", "steps", "number", "wrong_right", "word")

# The four series. They rotate, and the weekly review shows the ones that work more often.
PILLARS = {
    "ai_tech": {
        "label": "AI & Tech",
        "about": "using AI chat assistants and technology smartly and safely for study, work and daily life: "
                 "writing good prompts, checking AI answers, spotting fake photos and messages, phone and online "
                 "safety, useful everyday tech habits. Talk about AI tools in general; never name a product.",
        "hashtags": ("#AITools", "#TechTips"),
        "note": "Never share OTPs, passwords or bank details with any app, AI tool or unknown link.",
    },
    "money": {
        "label": "Money Tips",
        "about": "personal finance basics for young Indians: budgeting (for example the 50-30-20 rule), saving first, "
                 "emergency fund, how compound interest works, avoiding debt traps, impulse buying and money scams, "
                 "smart spending habits. General education only.",
        "hashtags": ("#MoneyTips", "#PersonalFinance"),
        "note": "Sirf general jaankari (education) ke liye, yeh financial advice nahi hai. Paisa lagane se pehle "
                "khud research karein ya kisi registered advisor se baat karein.",
    },
    "english": {
        "label": "English Seekho",
        "about": "spoken English for Hindi speakers: common mistakes and their correct forms, useful daily and "
                 "office phrases, word meanings with examples, polite ways to say things, interview English.",
        "hashtags": ("#SpokenEnglish", "#EnglishSeekho"),
        "note": "",
    },
    "career": {
        "label": "Career Tips",
        "about": "careers, jobs and skills: resume tips, interview answers, communication and soft skills, "
                 "learning a new skill, workplace manners, spotting fake job offers.",
        "hashtags": ("#CareerTips", "#JobTips"),
        "note": "General career tips only. No job or salary is promised.",
    },
}

# Episode styles, rotated so the channel stays varied; the weekly review favours the ones that work
FORMATS = {
    "mistake_fix": "The learner makes a common mistake; the guide shows the right way and why it matters.",
    "problem_solution": "The learner has a relatable everyday problem; the guide solves it in 2 or 3 clear steps.",
    "myth_buster": "The learner believes a popular myth; the guide busts it with the simple truth.",
    "quick_hack": "One powerful, practical tip, shown as a before-and-after.",
    "quiz_time": "The guide asks a quick question, the learner guesses wrong, then the right answer is revealed.",
    "story_lesson": "A tiny story with a twist ending that teaches the lesson, for example two friends who "
                    "choose differently.",
}

# Video
WIDTH = 1080
HEIGHT = 1920
FPS = 30
MIN_SECONDS = 25
MAX_SECONDS = 58
