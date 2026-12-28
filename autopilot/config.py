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
# Back to "Toon Dhamaka" and desi comedy on 21 Dec 2026: the horror week (14-20 Dec, as "Bhootiya Dhamaka") got
# 2-42 views a Short, because YouTube kept testing the horror on the channel's comedy audience, while the comedy
# Shorts before it got 359-1,484. The handle never changed.
CHANNEL_NAME = "Toon Dhamaka"
CHANNEL_HANDLE = "@toondhamakaofficial"  # Uploads are refused on any other channel
NICHE = ("original animated desi comedy stories: funny everyday Indian office, family, hostel and phone life "
         "with big reactions and a twist punchline")
LANGUAGE = "Hinglish"
REGION = "IN"
TIMEZONE = timezone(timedelta(hours=5, minutes=30))
PRIVACY_STATUS = os.getenv("PRIVACY_STATUS", "public")
# Comedy (since 21 Dec 2026, when the channel went back to desi comedy): tells YouTube which viewers to test each
# Short on. It was Film & Animation (1).
YOUTUBE_CATEGORY_ID = "23"

# The viral lookup before every new story (trends.py): the most-viewed Hindi Shorts of the last TREND_DAYS days for
# these searches, kept if they are about our kind of video (TREND_WORDS) and reached TREND_MIN_VIEWS. The two
# channels share 100 free searches a day; every story costs one per line here.
TREND_QUERIES = ("hindi cartoon comedy", "desi comedy cartoon", "pati patni cartoon comedy", "funny animation hindi")
TREND_WORDS = "toon|animat|कार्टून|एनिमेशन"
TREND_DAYS = 10
TREND_MIN_VIEWS = 50_000

# Two cartoons a day (three from 10 to 28 Dec 2026). Since the comedy came back on 22 Dec every noon Short got about
# 1,000 views; the three that YouTube never showed to anyone (2 views) all came on days with three. The owner left the
# number open on 28 Dec: two better ones, far apart, instead of three.
# Both channels share one free Google project: 10,000 upload units a day, about 1,650 per Short, so the two
# channels together can post at most about 5 Shorts a day (2 here + 2 science).
MAX_UPLOADS_PER_DAY = 2
# Good viewing windows (India time, start hour to end hour): lunch break and the evening. From the channel's own Shorts
# (26 Dec 2026, without the horror week): noon to 3 PM about 1,090 views each, 8 to 9 PM about 1,000, 7 PM about 800,
# 2 to 5 AM about 60; 75% of the viewers are 25 to 44 and most live in India and Pakistan. A cartoon finished outside
# the windows is uploaded as private and YouTube makes it public in the next one (GitHub often runs the job hours late).
LIVE_WINDOWS = ((12, 15), (19, 23))
LIVE_GAP = timedelta(hours=4)  # between two of our Shorts: one per window, so never more than two on one day
SLOTS = (("noon", 15), ("evening", 24))  # slot name, ends before this hour

# Hashtags on an upload: the story's own, then the viral ones that are true for it, then these. Viral Hindi cartoon
# Shorts carry about 9 (23 Dec 2026); YouTube ignores all of them on a video with more than 60.
BASE_HASHTAGS = ("#Shorts", "#ToonDhamaka", "#DesiComedy", "#HindiCartoon")
MAX_HASHTAGS = 12
# Popular hashtags that are true for every cartoon here, and for every comedy one. The viral lookup decides which of
# them each upload carries: the ones most of this week's viral Shorts use.
TRUE_HASHTAGS = ("HindiCartoon", "Cartoon", "CartoonShorts", "CartoonVideo", "Animation", "HindiAnimation",
                 "2DAnimation", "HindiStory", "HindiKahani")
COMEDY_HASHTAGS = ("Comedy", "HindiComedy", "DesiComedy", "ComedyShorts", "ComedyVideo", "Funny", "FunnyShorts",
                   "FunnyVideo", "FunnyCartoon", "CartoonComedy", "FunnyStory")
TITLE_HASHTAGS = 2  # how many of them end the title, as in 79% of the viral ones (23 Dec 2026)
# Hashtags that say nothing about the video; YouTube treats them as spam and they waste the 3 shown above the title
SPAM_HASHTAGS = {"viral", "viralvideo", "viralshorts", "trending", "trend", "fyp", "foryou", "foryoupage", "explore",
                 "explorepage", "shortsfeed", "youtubeshorts", "subscribe", "like", "ytshorts", "shortsvideo",
                 "shortvideo", "viralshorts", "trendingshorts", "shortsviral", "viralvideos", "trendingvideo"}
# Search tags that say nothing about the video (compared without spaces): the spam hashtags plus "shorts" itself
SPAM_TAGS = SPAM_HASHTAGS | {"shorts", "short", "entertainment", "video", "funnyvideo", "comedyshorts"}
# Always-on search phrases, added after the story's own tags while there is room
BASE_TAGS = ("toon dhamaka", "desi comedy cartoon", "hindi funny cartoon", "3d cartoon hindi")
TRACK_DAYS = 7  # Each Short's views, likes and comments are recorded every day for its first 7 days
REPEAT_SIMILARITY = 0.6
# The review runs every day (the user does not want to wait a week): it judges every Short that is at least
# 20 hours old, so each new day's story already learns from yesterday's numbers.
STRATEGY_DAYS = 1
MIN_REVIEW_AGE_HOURS = 20
MIN_REVIEW_VIDEOS = 3
# A Short that beats the channel's usual views by this much (and has at least SEQUEL_MIN_VIEWS) counts as a hit
SEQUEL_FACTOR = 3
SEQUEL_MIN_VIEWS = 300
# Part 2s are switched off: both we made flopped (38 and 119 views against 1,192 and 1,149 for their originals),
# because new viewers skip a "Part 2" of something they never saw. Hits get fresh stand-alone stories instead.
MAKE_PART_TWOS = False
# The same hits also steer the next stories toward similar everyday situations for this many days
FOLLOW_DAYS = 7

# Free Gemini models, tried in this order if one is busy or hits its free limit
TEXT_MODELS = ("gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite")
TTS_MODELS = ("gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts")
RETRY_WAITS = (0, 60, 180, 420)
# Shares one free Gemini key with the science channel (20 requests a day per model): 5 rewrites here ran out the
# free requests for both channels (12-15 Dec 2026). The best attempt still posts if none reaches the viral bar.
MAX_ATTEMPTS = 3

# Voice: one lively storyteller who performs every character
TTS_PROVIDER = os.getenv("TTS_PROVIDER", "gemini")
TTS_VOICE = "Puck"
# Big cartoon voices (21 Dec 2026): the Hindi cartoon Shorts with millions of views sound like a cartoon dub, every
# character a clearly different, exaggerated voice, with real laughs, gasps and "arre!" reactions
TTS_STYLE = ("a fun Indian cartoon dubbing artist performing natural Hinglish comedy: every character gets a big, "
             "clearly different cartoon voice (a squeaky nervous young guy, a bossy deep-voiced dad or boss, a sharp "
             "fast-talking mummy, a sweet sing-song friend), with over-the-top reactions: a real gasp on a shock, a "
             "proper belly laugh on 'hahaha', a dramatic wail on 'nahiiin', a smug chuckle on 'hehe'. Quick comic "
             "timing and a brisk pace; the very first line said with full energy and no pause before it; a short "
             "pause before the punchline, which lands loud and clear. The voice acts the body too: a line said while "
             "running or panicking is breathless and shouted, a celebrating or dancing line is sing-song and bouncy, "
             "a line said while pointing is sharp and urgent. The closing thank-you is warm, cheerful and excited.")
# Said by the main character at the very end of every Short, over a big Subscribe button (kept short: every extra
# second at the end lowers the share of viewers who watch to the end)
OUTRO_VOICE = f"Thank you dosto! Aisi aur comedy ke liye, {CHANNEL_NAME} ko subscribe karo!"
TTS_SAMPLE_RATE = 24000

# Look: "3d" paints every scene as a Pixar-style 3D picture with Cloudflare's free Workers AI (10,000 free units a
# day, no card), when the CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN secrets are set. Without them, or if a
# picture fails, the Short is drawn in the 2D style. "2d" always draws in 2D.
# "2d" (the drawn characters) or "3d" (Pixar-style AI pictures). 2D is the default: in Dec 2026 five 3D Shorts in a
# row got 0-3 views (YouTube never showed them in the Shorts feed) while the 2D Shorts got 1,000+ each.
ART_STYLE = os.getenv("ART_STYLE", "2d")
# flux-1-schnell (tested 10 Dec 2026): true Pixar-style pictures, 1024x1024, about 100 neurons each, so about
# 100 free pictures a day. The FLUX.2 models refused even a harmless family scene ("output flagged"), so they are
# only a backup.
ART_MODELS = tuple(filter(None, os.getenv("ART_MODELS", "@cf/black-forest-labs/flux-1-schnell,"
                                                       "@cf/black-forest-labs/flux-2-klein-4b").split(",")))
ART_WIDTH, ART_HEIGHT = 768, 1344
# Pictures per scene: 2 adds a reaction close-up the camera cuts to. The free Cloudflare allowance turned out to be
# only about 40 pictures a day, so 2 (12 a Short, 36 a day) left no room for retries and Shorts fell back to 2D.
# 1 keeps every daily Short in 3D (6 a Short, 18 a day); the camera still cuts between wide and close framings.
ART_SHOTS_PER_SCENE = int(os.getenv("ART_SHOTS_PER_SCENE", "1"))

# A new cast is drawn for every episode (see cast.py); the script only uses these roles
ROLES = ("learner", "guide", "friend")
SPEAKERS = (*ROLES, "narrator")
# "black" is a plain black screen with one line of white text and no characters: only for a quiet, emotional
# closing line (never the opening: viewers swipe away from a black first frame)
SETTINGS = ("studio", "home", "kitchen", "street", "office", "park", "night_terrace", "market", "railway", "black")
EMOTIONS = ("happy", "smug", "angry", "shocked", "sad", "laughing", "confused", "neutral")
# Body acting (21 Dec 2026): characters never just stand and talk. Every action is drawn with bending arms and legs;
# the running ones have footsteps, dust and a camera that follows, the dance has a dhol beat.
ACTIONS = ("idle", "jump", "shake", "walk_in", "squash", "facepalm", "wave", "dance", "point", "run_in", "run_away",
           "run_around", "celebrate")
# Slapstick "gags" (21 Dec 2026): the comedy beat that makes desi cartoon Shorts get replayed is visual and over
# the top, not a clever line. Each one fires right after the speaker's line, with its own sounds:
#   chappal: mummy's chappal flies in from off-screen and smacks the speaker (DHAPP!, birds, dizzy stars)
#   dramatic_zoom: a crash zoom on the speaker's horrified face, red tint, "dun dun DUNNN"
#   launch: an explosion blasts the speaker off into the sky, spinning, with a twinkle where they vanish
#   lightning: a storm cloud gathers over a liar and a bolt strikes (ZAAP!): left charred, hair frizzled, smoking
#   soul_out: the speaker freezes, goes pale with blank eyes, and their soul floats out of the body with a halo
# The user found the chappal and the comic "KYA?!" stars old and repetitive (21 Dec 2026), so the last two were
# added, and each emotion got a modern effect of its own (render.draw_face_fx and draw_reaction).
GAGS = ("none", "chappal", "dramatic_zoom", "launch", "lightning", "soul_out")
CARD_KINDS = ("none", "tip", "steps", "number", "wrong_right", "word")

# The 3D society series (from 25 Dec 2026, society.py and film.py): the owner approved switching the daily videos to it.
# Its hashtags must be true for a 3D cartoon, so not "2DAnimation".
SOCIETY_HASHTAGS = ("HindiCartoon", "Cartoon", "CartoonShorts", "CartoonVideo", "Animation", "HindiAnimation",
                    "3DAnimation", "HindiStory", "HindiKahani")
SOCIETY_SECONDS = (20, 110)  # shorter since the closing question moved to the description (28 Dec 2026)

# The series. They rotate, and the daily review shows the ones that work more often.
# Every episode is a STORY first (our own numbers: comedy stories got ~1,000 views, plain lessons got under 60);
# the series only decides what life problem the story is about.
PILLARS = {
    # A study on 24 Dec 2026 showed what very viral 3D Hindi Shorts share: a danger everybody knows, many short shots,
    # a voice for every character, and something useful at the end. Our own characters, stories and pictures.
    "society": {
        "label": "Dhamaka Heights",
        "about": "short 3D films about one housing society: an everyday danger or a silly family fight, one lovable "
                 "person doing the worst possible thing, someone clever saving the day, a funny twist, and three true "
                 "safety rules; and once a day a story with feeling about a secret kept out of love.",
        "hashtags": ("#DhamakaHeights",),
        "note": "Kahani kalpanik hai. Emergency mein 112 par call karein.",
        "formats": ("society_danger", "society_comedy", "society_love"),
    },
    # The horror series (from 14 Dec 2026). A study of Hindi Shorts that day: comedy cartoons are crowded (RB toons,
    # 53K subscribers, now 1-3K views a Short; our own comedy got 100-1,500), while AI-illustrated Hindi horror
    # stories break out even on brand-new channels: "Hindi horror shorts part 1" (Clipnova, 6K subscribers) 5.6M
    # views in 11 days, Darr With Harveer (252 subscribers) 84K-152K a Short, and "bhoot wala" horror-comedy Shorts
    # 30-200M. The winners: a first-person "this happened to me" night story, dark moody pictures that change every
    # 2-3 seconds, 2-3 word captions, a creepy sound bed and a twist in the last line.
    "horror": {
        "label": "Bhootiya Raat",
        "about": "a first-person Indian night-time horror story that feels true: a house in the gaon or an old "
                 "flat, a night train or highway dhaba, a hostel, a hospital night shift, a lift, a wedding house, "
                 "a mirror, a phone call at 3 AM, a mother's voice from the wrong room. Slow dread, small creepy "
                 "details, one scare, and a twist in the last line that changes everything (the helper was the "
                 "ghost, the narrator was dead all along, 'woh dono main nahi thi'). Spooky, never gory.",
        "hashtags": ("#HindiHorror", "#BhootKiKahani"),
        "note": "Yeh ek kalpanik (fictional) kahani hai, sirf manoranjan ke liye.",
        "formats": ("first_person_horror", "horror_twist"),
    },
    "horror_comedy": {
        "label": "Bhoot Comedy",
        "about": "funny desi horror: a chudail, bhoot or haunted house meets everyday Indian life and the scare "
                 "turns into a laugh: the bhoot is scared of mummy's chappal, the chudail steals the chips, the "
                 "ghost cannot find Wi-Fi in the haunted haveli, the hostel ghost does the night attendance. "
                 "Spooky set-up, real jump-scare beat, then a punchline people send to friends. Never gory.",
        "hashtags": ("#BhootComedy", "#HorrorComedy"),
        "note": "Yeh ek kalpanik (fictional) kahani hai, sirf manoranjan ke liye.",
        "formats": ("bhoot_comedy",),
    },
    "self_growth": {
        "label": "Zindagi Ki Kahani",
        "about": "a young person's everyday struggle with discipline and habits: phone and reel addiction, "
                 "procrastination, waking up late, giving up too early, comparing yourself with others, loneliness, "
                 "anger, starting again on Day 1. Show the struggle honestly and end with a small, real change.",
        "hashtags": ("#Motivation", "#SelfImprovement"),
        "note": "",
    },
    "comedy": {
        "label": "Desi Comedy",
        # Our biggest hits were phone, AI and office panics: "Jab AI se leave letter likhwaya" 1,212 views, "Jab
        # interview mein script hi bhool gaya" 1,195 (vs 15 for a horror Short). Lean on them (22 Dec 2026).
        "about": "funny everyday Indian situations, above all phone, AI and office panics (the kind of situation "
                 "behind our biggest hits, never the same story): a message sent to the wrong person or group, an "
                 "AI answer trusted blindly, autocorrect, a screen shared at the wrong moment, the boss calling "
                 "mid-excuse. Also relatives, hostel life, bargaining, exams, traffic, Wi-Fi, festivals at home (no "
                 "religion jokes). Big reactions and a twist punchline; a small honest life lesson may hide inside "
                 "the joke.",
        "hashtags": ("#DesiComedy", "#FunnyCartoon"),
        "note": "",
    },
    "family": {
        "label": "Ghar Ki Comedy",
        # Our top Short ever is a family phone panic: "Jab TV par saare photos chal gaye" (1,484 views, 22 Dec 2026)
        "about": "funny desi family and school life that every Indian viewer has lived, above all phone panics at "
                 "home (the kind of situation behind our top Short, never the same story): a private photo or chat "
                 "the whole family ends up seeing, a sibling who reads a private message out loud, papa's first week "
                 "with a smartphone. Also 'sharma ji ka beta' "
                 "comparisons, papa and the TV remote or AC temperature, sibling fights, exam results day, homework "
                 "excuses, the teacher who catches everything, guests at home, phone battery at 1%. Big reactions, "
                 "fast escalation and a twist punchline people forward to family and friends (no religion, caste or "
                 "region jokes; nobody is hurt).",
        "hashtags": ("#DesiFamily", "#IndianParents"),
        "note": "",
    },
    "kismat": {
        "label": "Kismat Ki Kahani",
        "about": "a desi twist-of-fate story like the Hindi cartoon stories getting millions of views right now: a "
                 "poor but honest, hard-working person (a chaiwala, a rickshaw driver, a poor daughter-in-law, a "
                 "village student) is looked down on by a greedy or proud relative, neighbour or boss; one small "
                 "act of kindness, honesty or cleverness changes everything, and the proud one gets a fitting, "
                 "funny comeuppance. Emotional, satisfying, never preachy. No magic money, no lottery, no get-rich "
                 "schemes: the change comes from the character's own goodness or skill.",
        "hashtags": ("#HindiKahani", "#MoralStory"),
        "note": "",
    },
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

# Mass-appeal series. On this channel comedy stories got about 1,000 views each and plain lessons under 60; the
# Hindi animated Shorts getting millions of views (studied 10 Dec 2026) are desi comedy, family nok-jhok and
# twist-of-fate "garib vs ghamandi" stories. Two of every three Shorts come from these series; the third rotates
# through the others so the channel stays varied.
MASS_PILLARS = ("comedy", "family", "kismat")
# The channel's focus: every Short comes from these series in this repeating order, so the channel has one clear
# niche the Shorts feed can learn. Desi comedy since 21 Dec 2026: the channel's hits (TV photos 1,484, AI leave
# letter 1,212, interview script 1,193, smart home 1,155) were all everyday desi comedy. The horror series stay
# below, unused: ("horror", "horror_comedy", "horror") switches them back on. Empty () goes back to the mix above.
FOCUS_PILLARS = ("comedy", "family", "comedy")
HORROR_PILLARS = ("horror", "horror_comedy")
# These series are always painted as AI pictures (dark illustrated art), whatever ART_STYLE says: the bright 2D
# puppets cannot be scary. Without the free Cloudflare account they fall back to 2D.
PICTURE_PILLARS = HORROR_PILLARS
# The horror narrator: a different voice and delivery from the comedy storyteller
# The first demo's breathy "Enceladus" read sounded robotic to the owner (14 Dec 2026): a gravelly, warmer voice
# and a performance brief that asks for a real person reliving a memory, not a reading
HORROR_VOICE = "Algenib"
HORROR_TTS_STYLE = ("a real young Indian person telling friends, late at night, something terrifying that happened "
                    "to them, in natural spoken Hinglish with native Hindi pronunciation. Not a reading and not an "
                    "announcer: it is a memory they are reliving. Their voice is warm and human but uneasy; it "
                    "breathes, hesitates on '...', trembles a little when they are scared, drops to a hushed, "
                    "intimate whisper on the creepy details, and speeds up with real panic on the scare. Every line "
                    "has a different feeling: curious, confused, frightened, then frozen. Each character sounds "
                    "different: an old woman's voice sounds older and softer, a ghost's line slow and cold. Start "
                    "the first line at once with tension; leave a heavy pause before the last line. In a funny "
                    "horror story, the scare is real and the punchline has quick comic timing.")
HORROR_OUTRO_VOICE = "Agli bhootiya raat ki kahani ke liye subscribe karo... agar himmat hai!"
HORROR_OUTRO_LINE = "Agli bhootiya kahani ke liye"
# Each series keeps the same characters (same names, faces and colours) in every episode, like the big Hindi
# cartoon channels' recurring stars, so returning viewers recognise them. Changing a number gives a new cast.
RECURRING_CAST_SEEDS = {"comedy": 1101, "family": 2202, "kismat": 3303}

# Viral QC: after the editor approves, a second judge scores the episode like a top Hindi Shorts creator would
# (1 to 10 each on hook, relatability, emotion, escalation, ending and title). It is posted only if the average is
# at least VIRAL_PASS_AVERAGE with no score under VIRAL_PASS_MIN; otherwise it is rewritten with the judge's fixes.
# If no attempt passes, the best one is still posted when it averages at least VIRAL_FALLBACK_AVERAGE (an empty
# slot earns nothing); below that the slot is skipped.
VIRAL_PASS_AVERAGE = 8.0
VIRAL_PASS_MIN = 7
VIRAL_FALLBACK_AVERAGE = 7.0
VIRAL_REPAIR_AVERAGE = 6.0  # the next attempt improves a draft this close; a weaker one is dropped for a new story
EXTRA_REPAIRS = 2  # more rounds on the best close draft before a slot stays empty (26 Dec 2026)

# Story styles, rotated so the channel stays varied; the daily review favours the ones that work.
# All of them are stories with one main character and an ending that lands; none of them is a lecture.
FORMATS = {
    "emotional_story": "An emotional story: open on the character at their lowest moment, saying one powerful "
                       "line, show the struggle, a turning point, and end by calling back the opening line with a "
                       "new meaning (a black screen is allowed only for that last line).",
    "comedy_skit": "A fast funny skit: an everyday situation escalates with big reactions and ends on a twist "
                   "punchline people want to send to a friend.",
    "twist_story": "The story seems to go one way, then a final twist flips its meaning and teaches the lesson "
                   "without saying it out loud.",
    "day_one": "The character fails again and again, then starts Day 1 with one tiny change; show the counter of "
               "days and what changes.",
    "two_paths": "Two friends face the same choice and choose differently; cut between them and show where each "
                 "ends up.",
    "inner_voice": "The character argues with their own inner voice (the friend role plays the inner voice); "
                   "funny or emotional, it ends with the character choosing better.",
    # Horror styles: only the horror series use them (see each series' "formats")
    "first_person_horror": "The main character tells what happened to them one night, in the first person "
                           "('Us raat main...'), as if it really happened: an ordinary start with one wrong detail "
                           "in the first line, dread that builds scene by scene, the scare, and a last line that "
                           "flips the whole story and makes people replay it.",
    "horror_twist": "Everything looks normal and someone helps or talks to the main character; small clues are "
                    "hidden in plain sight; the last line reveals who (or what) they really were.",
    "bhoot_comedy": "A real spooky set-up and a jump-scare beat, then the bhoot or chudail turns out to be funny "
                    "and very desi; the last line is a punchline people send to friends.",
}
HORROR_FORMATS = ("first_person_horror", "horror_twist", "bhoot_comedy")

# Quick gags (from 21 Dec 2026): 10-15 second one-joke Shorts. Many of the biggest desi cartoon Shorts are this
# short ("Indian Local Train Mein Jagah Hai", 10 s, 66K views; "Bihar Ka Desi Geyser Jugaad", 8.8M): people
# watch them to the end and replay them, which is what makes YouTube push a Short. Every GAG_EVERY-th comedy
# Short is one; the others stay 25-30 second stories.
GAG_FORMAT = "quick_gag"
SOCIETY_FORMATS = ("society_danger", "society_comedy", "society_love")  # only for the 3D society series
FORMATS["society_danger"] = "A 3D society story: an everyday danger, a funny fight about it, the right way out."
FORMATS["society_comedy"] = "A 3D society story: a family fight about one thing on the table, with a twist."
FORMATS["society_love"] = "A 3D society story with feeling: a strange little habit whose secret reason is love."
FORMATS[GAG_FORMAT] = ("A 10 to 15 second quick gag: ONE instantly relatable desi situation, set up in the first "
                       "second, one escalation at most, and a punchline (a line or a big visual reaction) by "
                       "second 10. No lesson, no backstory, nothing to explain.")
GAG_EVERY = 3
GAG_PILLARS = ("comedy", "family")
GAG_OUTRO_VOICE = f"{CHANNEL_NAME} ko subscribe karo!"  # a long thank-you would be a third of a 12-second gag

# Video
WIDTH = 1080
HEIGHT = 1920
FPS = 30
# Big captions, 2 words at a time: easy to read on a phone with the sound off
CAPTION_WORDS = 2
CAPTION_SIZE = 96
MIN_SECONDS = 8  # quick gags run 10-15 s; a slightly short finished story is still posted, never thrown away
MAX_SECONDS = 58
