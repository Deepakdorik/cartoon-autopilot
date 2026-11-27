"""Makes a fresh cast and colour theme for every episode from one number (the seed).

The same seed always draws the same characters, so the script writer and the renderer agree on names and looks."""
import random

ROLES = ("learner", "guide", "friend")

SKIN = [(241, 194, 150), (226, 170, 112), (214, 164, 116), (198, 142, 96), (176, 120, 80), (150, 98, 62)]
HAIR = [(34, 26, 24), (58, 36, 24), (20, 20, 26), (92, 56, 32)]
GREY = (226, 226, 232)
OUTFITS = [(255, 128, 36), (232, 64, 140), (120, 64, 200), (40, 160, 96), (30, 144, 255), (230, 57, 70),
           (255, 183, 3), (0, 170, 170), (140, 82, 255), (255, 99, 72), (46, 196, 182), (214, 40, 120)]
LEGS = [(46, 74, 140), (40, 40, 52), (90, 80, 70), (240, 214, 150), (70, 110, 90), (120, 60, 60), (60, 60, 90)]

# Common first names only (no famous people). Elders are addressed the way Indians really do.
NAMES = {
    "male": ["Aarav", "Rohan", "Kabir", "Arjun", "Vivek", "Sameer", "Kunal", "Nikhil", "Aditya", "Yash", "Ishaan",
             "Dev", "Karan", "Manav", "Tanmay", "Harsh", "Pranav", "Faizan"],
    "female": ["Ananya", "Priya", "Neha", "Simran", "Riya", "Kavya", "Meera", "Isha", "Tanya", "Sana", "Pooja",
               "Nisha", "Aditi", "Zoya", "Diya", "Shruti", "Mahi", "Ira"],
}
ELDERS = {
    "male": ["Sharma Uncle", "Mehra Sir", "Nanaji", "Khanna Uncle", "Iyer Sir", "Bose Uncle", "Dadaji"],
    "female": ["Dadi", "Gupta Aunty", "Kapoor Ma'am", "Nani", "Joshi Aunty", "Reddy Ma'am"],
}
STYLES = {"male": ("spiky", "short", "curly", "cap"), "female": ("ponytail", "long", "bun", "curly")}

# Bright themes: accent (chips, highlighted word, cards) and the two colours of the studio backdrop
THEMES = [
    {"name": "electric", "accent": (255, 214, 40), "sky": ((40, 20, 90), (255, 60, 140))},
    {"name": "mint", "accent": (60, 230, 170), "sky": ((10, 60, 80), (40, 160, 200))},
    {"name": "sunset", "accent": (255, 150, 50), "sky": ((90, 20, 60), (255, 120, 60))},
    {"name": "neon", "accent": (200, 140, 255), "sky": ((20, 10, 50), (110, 40, 200))},
    {"name": "lime", "accent": (180, 240, 70), "sky": ((20, 50, 40), (30, 140, 90))},
    {"name": "sky", "accent": (90, 210, 255), "sky": ((10, 30, 80), (60, 120, 230))},
    {"name": "candy", "accent": (255, 110, 180), "sky": ((60, 10, 60), (230, 60, 120))},
    {"name": "gold", "accent": (255, 200, 30), "sky": ((30, 30, 40), (90, 70, 160))},
]


def _darker(color, amount=.6):
    return tuple(int(c * amount) for c in color)


def _person(rng: random.Random, gender: str, elder: bool, used_names: set, used_tops: set) -> dict:
    pool = [name for name in (ELDERS if elder else NAMES)[gender] if name not in used_names]
    name = rng.choice(pool)
    top = rng.choice([color for color in OUTFITS if color not in used_tops])
    used_names.add(name)
    used_tops.add(top)
    look = {"name": name, "gender": gender, "elder": elder, "skin": rng.choice(SKIN), "top": top,
            "legs": rng.choice(LEGS), "cap_color": _darker(top), "glasses": False, "moustache": False,
            "beard": False, "sari": False}
    if elder:
        look.update(hair_color=GREY, height=rng.uniform(.84, .92), width=rng.uniform(1.0, 1.25),
                    hair=rng.choice(("bald", "short")) if gender == "male" else "bun",
                    glasses=rng.random() < .7, moustache=gender == "male" and rng.random() < .6,
                    sari=gender == "female" and rng.random() < .6)
    else:
        look.update(hair_color=rng.choice(HAIR), height=rng.uniform(.92, 1.04), width=rng.uniform(.9, 1.18),
                    hair=rng.choice(STYLES[gender]), glasses=rng.random() < .25,
                    beard=gender == "male" and rng.random() < .25)
    return look


def generate(seed: int) -> dict:
    """{"looks": {role: look}, "theme": theme} for this episode."""
    rng = random.Random(seed)
    used_names, used_tops = set(), set()
    genders = {role: rng.choice(("male", "female")) for role in ROLES}
    guide_elder = rng.random() < .4
    looks = {
        "learner": _person(rng, genders["learner"], False, used_names, used_tops),
        "guide": _person(rng, genders["guide"], guide_elder, used_names, used_tops),
        "friend": _person(rng, genders["friend"], False, used_names, used_tops),
    }
    return {"looks": looks, "theme": rng.choice(THEMES)}


def describe(cast: dict) -> str:
    """The cast as the script writer sees it. Gender matters: Hindi verbs change with it."""
    roles = {
        "learner": "has the problem or the wrong idea; relatable",
        "guide": "explains clearly and kindly, with a little wit",
        "friend": "optional third character who adds a funny reaction",
    }
    lines = []
    for role in ROLES:
        look = cast["looks"][role]
        who = ("an older " if look["elder"] else "a young ") + ("man" if look["gender"] == "male" else "woman")
        lines.append(f"- {role}: {look['name']}, {who}; {roles[role]}")
    return "\n".join(lines)
