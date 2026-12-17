"""Pixar-style 3D scene pictures for every Short, made with Cloudflare's free Workers AI image models.

Each scene gets one cinematic picture of the same characters (described the same way every time, from the
episode's cast), and render.py moves the camera over it. If the free account is not connected, or any picture
fails, the Short is drawn in the old 2D style instead: a Short is never lost because of the pictures.

Secrets come only from the environment (GitHub secrets): CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
They are never printed or saved."""
import base64
import io
import os
import time
from pathlib import Path

from PIL import Image

from . import config

API = "https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{model}"
STYLE = ("3D animated movie still, Pixar and Disney style CGI render, stylized cartoon characters with big expressive "
         "eyes and exaggerated, readable facial expressions, soft subsurface skin, cinematic lighting with warm rim "
         "light, shallow depth of field, rich saturated colours, highly detailed, the main character large in the "
         "centre of the frame, shown from the waist up, any other character close beside them. Everyone is in their twenties or older. Not photorealistic. No text, no letters, "
         "no logos, no watermark.")
# The horror series' look, modelled on the AI-illustrated Hindi horror Shorts getting millions of views (Dec 2026):
# a dark, painterly 2D illustration with cold moonlight, deep shadows and one warm light source. Spooky, never gory
# (blood and gore also lose ads and trip the safety filter).
HORROR_STYLE = ("dark atmospheric 2D digital illustration, Indian horror comic art style, hand-painted look with "
                "clean ink outlines, cold blue-green moonlight, deep black shadows, one warm flickering light "
                "source, thin mist, eerie cinematic composition, strong readable facial expressions, the main "
                "character large in the frame, shown from the waist up. Everyone is in their twenties or older. "
                "Spooky and suspenseful, no blood, no gore, no injuries. Every face has clean, smooth, unmarked "
                "skin: no red marks, red spots, stains, scratches, bruises, scars, face paint, tattoos, tribal "
                "markings or tilak, and no bindi "
                "(the first demo drew a red mark on a cheek that looked like blood). Not photorealistic. No text, "
                "no letters, no logos, no watermark.")
HORROR_PLACES = {
    "studio": "an empty, dark old TV studio at night with one flickering light",
    "home": "an old Indian village house at night, dim yellow bulb, long shadows, a half-open wooden door",
    "kitchen": "a dark Indian kitchen at midnight lit only by a small oil lamp, steel utensils glinting",
    "street": "an empty narrow Indian gali at midnight, one flickering street light, fog, closed shutters",
    "office": "a deserted Indian office at 3 AM, rows of dark desks, one monitor glowing",
    "park": "a lonely banyan tree in a dark field at night, hanging roots, mist on the ground, full moon",
    "night_terrace": "an Indian rooftop terrace at midnight, water tanks, drying clothes moving in the wind",
    "market": "an abandoned night market with covered stalls and swinging lanterns",
    "railway": "an empty small-town Indian railway platform at 2 AM, one dim lamp, fog over the tracks",
}
PLACES = {
    "studio": "a colourful modern YouTube studio room with neon lights",
    "home": "a cosy middle-class Indian home living room with a sofa, a ceiling fan and family photos",
    "kitchen": "a homely Indian kitchen with steel utensils, a gas stove and a pressure cooker",
    "street": "a busy, colourful Indian street with small shops, scooters and hanging wires",
    "office": "a modern Indian office with desks, laptops and glass cabins",
    "park": "a green Indian city park with trees, benches and a walking track",
    "night_terrace": "an Indian rooftop terrace at night with city lights and water tanks",
    "market": "a crowded Indian sabzi market with fruit and vegetable stalls",
    "railway": "a busy Indian railway platform with a blue train and yellow lines",
}
EMOTION_WORDS = {
    "happy": "big happy smile", "smug": "smug, cheeky grin", "angry": "furious, eyebrows down, red cheeks",
    "shocked": "jaw-dropped shocked face, huge eyes", "sad": "teary, sad eyes", "laughing": "laughing out loud",
    "confused": "confused, one eyebrow raised", "neutral": "calm expression",
}
COLOURS = {
    "black": (25, 25, 25), "white": (245, 245, 245), "grey": (150, 150, 150), "red": (220, 40, 40),
    "orange": (255, 140, 40), "yellow": (255, 210, 40), "green": (50, 170, 90), "teal": (0, 160, 160),
    "blue": (40, 120, 230), "navy blue": (40, 60, 120), "purple": (130, 70, 200), "pink": (235, 80, 150),
    "brown": (120, 80, 50), "beige": (240, 214, 160), "dark grey": (60, 64, 80), "maroon": (120, 50, 60),
}
OUTFITS = {"tee": "t-shirt", "hoodie": "hoodie", "shirt_tie": "formal shirt and tie", "jacket": "jacket",
           "stripes": "striped t-shirt", "kurta": "kurta", "saree": "saree"}
HAIR = {"spiky": "spiky", "short": "short neat", "sidepart": "side-parted", "curly": "curly", "afro": "big curly",
        "mohawk": "mohawk", "cap": "short hair under a cap,", "topknot": "top-knot", "ponytail": "ponytail",
        "long": "long straight", "bob": "bob-cut", "bun": "hair in a bun,", "braid": "braided", "bald": "bald,"}


def colour_name(rgb) -> str:
    rgb = tuple(rgb)
    return min(COLOURS, key=lambda name: sum((a - b) ** 2 for a, b in zip(COLOURS[name], rgb)))


def _skin(rgb) -> str:
    level = sum(rgb) / 3
    return "fair" if level > 195 else "wheatish" if level > 160 else "brown" if level > 120 else "dark brown"


# One bold, unmissable signature item per role. The free model cannot be given a reference picture, so a star is
# kept recognisable by the same few striking details in every picture (the test Short changed Kabir's hair colour
# in its last scene when his description was plain).
SIGNATURE = {
    # small and grown-up: a big chest star made the model draw a 13-year-old in a kid's hoodie
    "learner": "a small gold star badge pinned on the collar",
    "guide": {"female": "big round gold jhumka earrings", "male": "thick rectangular black glasses"},
    "friend": "a bright green baseball cap",
}


def _signature(role: str, gender: str) -> str:
    item = SIGNATURE.get(role, "")
    return item.get(gender, item.get("male", "")) if isinstance(item, dict) else item


def describe_look(look: dict, role: str = "") -> str:
    """One fixed English description of a character, used word for word in every scene so they stay the same."""
    name, gender = look["name"], look.get("gender", "male")
    outfit = f"{colour_name(look['top'])} {OUTFITS.get(look.get('outfit'), 't-shirt')}" if look.get("top") else ""
    signature = _signature(role, gender)
    always = f", always with {signature}" if signature else ""
    if look["kind"] == "robot":
        return (f"{name}: a cute rounded friendly robot with a {colour_name(look['top'])} metal shell and glowing "
                f"{colour_name(look['glow'])} eyes{always}")
    if look["kind"] == "animal":
        return (f"{name}: a cute anthropomorphic {look['species']} with {colour_name(look['fur'])} fur, "
                f"{'female' if gender == 'female' else 'male'}, wearing a {outfit}"
                + (", glasses" if look.get("glasses") else "") + always)
    age = ("old Indian grandmother" if look.get("elder") and gender == "female" else
           "old Indian man in his 60s" if look.get("elder") else
           # "about 20" alone was drawn as a 13-year-old: the channel is 16+ and never shows young children
           # The safety filter blocks "adult body" wording as NSFW: say the age with job-like, grown-up details
           "24-year-old Indian woman, a young office professional, tall, mature grown-up face with defined cheekbones"
           if gender == "female" else
           "24-year-old Indian man, a young office professional, tall, broad shoulders, strong jawline, "
           "visible stubble beard, mature grown-up face")
    # Only two hair colours, said the same way every time: vaguer colours drifted to maroon between pictures
    hair = ("grey" if look.get("elder") else
            "dark brown" if colour_name(look["hair_color"]) in ("brown", "orange", "beige") else "jet-black")
    extras = [word for word, on in (("glasses", look.get("glasses") and "glasses" not in signature),
                                    ("moustache", look.get("moustache")),
                                    ("short beard", look.get("beard")), ("small bindi", look.get("bindi")),
                                    ("earrings", look.get("earrings")), ("headphones round the neck",
                                                                         look.get("headphones"))) if on]
    return (f"{name}: a {age}, {_skin(look['skin'])} skin, {HAIR.get(look.get('hair'), 'short')} {hair} hair, "
            f"wearing a {outfit}" + (", " + ", ".join(extras) if extras else "") + always)


def horror(story_or_pillar) -> bool:
    pillar = story_or_pillar if isinstance(story_or_pillar, str) else story_or_pillar.get("pillar", "")
    return pillar in config.HORROR_PILLARS


def style_and_places(story: dict) -> tuple[str, dict]:
    return (HORROR_STYLE, HORROR_PLACES) if horror(story) else (STYLE, PLACES)


def scene_prompt(story: dict, scene: dict, looks: dict, reaction: bool = False) -> str:
    """The picture for a scene. reaction=True is the second shot the camera cuts to: a tight close-up of the other
    character reacting (or of the speaker's face, when nobody else is in the scene), for a real cut, not a zoom."""
    STYLE, PLACES = style_and_places(story)  # noqa: N806  the horror series has its own look
    if horror(story):
        # A red bindi drifted into a red mark on a cheek (looked like blood): the horror cast wears no bindi
        looks = {role: {**look, "bindi": False} for role, look in looks.items()}
    on_screen = [role for role in dict.fromkeys(story.get("cast", [])) if role in looks]
    speaker = scene["speaker"] if scene["speaker"] in looks else (on_screen[0] if on_screen else None)
    shot = (scene.get("shot") or "").strip()
    # Only the speaker and the characters the shot names: describing everyone made the model blend them into one
    # odd face (seen in the first test: a panda drawn as a bald human)
    named = [role for role in on_screen if role != speaker and looks[role]["name"].split()[0].lower() in shot.lower()]
    place = PLACES.get(scene["setting"], PLACES["home"])
    emotion = EMOTION_WORDS.get(scene["emotion"], "")
    if reaction and speaker:
        if named:
            who, feeling = named[0], f"reacting to what {looks[speaker]['name']} just said, big readable expression"
        else:
            who, feeling = speaker, emotion
        return (f"{STYLE} Scene: tight close-up of {looks[who]['name']}'s face and shoulders only, {feeling}, "
                f"one character alone in the frame. Setting, softly blurred behind: {place}. "
                f"Character: {describe_look(looks[who], who)}.")[:1900]
    people = "; ".join(describe_look(looks[role], role) for role in ([speaker] if speaker else []) + named[:1])
    focus = f"Main focus: {looks[speaker]['name']}, {emotion}. " if speaker else ""
    return f"{STYLE} Scene: {shot} {focus}Setting: {place}. Characters: {people}."[:1900]


def safe_prompt(scene: dict, looks: dict, story: dict | None = None) -> str:
    """The plainest picture of a scene: the speaker (looks and signature only), the emotion and the place."""
    STYLE, PLACES = style_and_places(story or {})  # noqa: N806
    speaker = scene["speaker"] if scene["speaker"] in looks else next(iter(looks), None)
    place = PLACES.get(scene["setting"], PLACES["home"])
    who = ""
    if speaker:
        look = looks[speaker]
        signature = _signature(speaker, look.get("gender", "male"))
        who = (f"Character: {look['name']}, {'a frightened' if horror(story or {}) else 'a friendly'} "
               f"cartoon Indian character, "
               f"{EMOTION_WORDS.get(scene['emotion'], 'smiling')}"
               + (f", wearing a {colour_name(look['top'])} top" if look.get("top") else "")
               + (f", with {signature}" if signature else "") + ". ")
    return f"{STYLE} {who}Setting: {place}."


def enabled(pillar: str = "") -> bool:
    """AI pictures for this series: always for the horror series, otherwise only when ART_STYLE is "3d"."""
    wanted = config.ART_STYLE == "3d" or pillar in config.PICTURE_PILLARS
    return wanted and bool(os.getenv("CLOUDFLARE_ACCOUNT_ID")) and bool(os.getenv("CLOUDFLARE_API_TOKEN"))


def _call(session, model: str, prompt: str, seed: int) -> bytes:
    url = API.format(account=os.environ["CLOUDFLARE_ACCOUNT_ID"], model=model)
    headers = {"Authorization": f"Bearer {os.environ['CLOUDFLARE_API_TOKEN']}"}
    if "flux-2" in model:  # the FLUX.2 models take a form, and can draw a true vertical frame
        fields = {"prompt": prompt, "width": str(config.ART_WIDTH), "height": str(config.ART_HEIGHT),
                  "seed": str(seed)}
        response = session.post(url, headers=headers, files={k: (None, v) for k, v in fields.items()}, timeout=180)
    else:
        body = {"prompt": prompt, "seed": seed, "width": config.ART_WIDTH, "height": config.ART_HEIGHT}
        if "schnell" in model:
            body = {"prompt": prompt, "steps": 8}  # this model refuses width, height and seed
        response = session.post(url, headers=headers, json=body, timeout=180)
    if response.status_code >= 400:
        raise RuntimeError(f"{model} answered {response.status_code}: {response.text[:200]}")
    if response.headers.get("content-type", "").startswith("image/"):
        return response.content
    data = response.json()
    image = (data.get("result") or {}).get("image") or data.get("image")
    if not image:
        raise RuntimeError(f"{model} sent no picture")
    return base64.b64decode(image)


def _crop_fill(image: Image.Image, width: int, height: int) -> Image.Image:
    scale = max(width / image.width, height / image.height)
    resized = image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)
    left, top = (resized.width - width) // 2, max(0, int((resized.height - height) * .35))
    return resized.crop((left, top, left + width, top + height))


ART_SQUARE_ZOOM = 1.33  # a 1024x1024 picture is drawn 1436 wide: each side loses only 12%
ART_SQUARE_TOP = .11  # it starts just under the channel chips and ends just above the captions
EDGE = 60  # pixels of soft fade where the picture meets the blurred fill


def cover(image: Image.Image, width: int = config.WIDTH, height: int = config.HEIGHT) -> Image.Image:
    """Fills the vertical frame. A tall picture is cropped evenly. A square or wide one is shown big in the middle
    (only a little trimmed at the sides, so a second character stays in), over a soft, darker blurred copy."""
    from PIL import ImageEnhance, ImageFilter

    image = image.convert("RGB")
    if image.height / image.width >= 1.5:
        return _crop_fill(image, width, height)
    back = ImageEnhance.Brightness(_crop_fill(image, width, height).filter(ImageFilter.GaussianBlur(40))).enhance(.55)
    size = round(width * ART_SQUARE_ZOOM)
    middle = image.resize((size, round(size * image.height / image.width)), Image.LANCZOS)
    middle = middle.crop(((size - width) // 2, 0, (size - width) // 2 + width, middle.height))
    mask = Image.new("L", middle.size, 255)
    for k in range(EDGE):  # fade the top and bottom edges into the blur
        level = int(255 * k / EDGE)
        mask.paste(level, (0, k, width, k + 1))
        mask.paste(level, (0, middle.height - 1 - k, width, middle.height - k))
    back.paste(middle, (0, int(height * ART_SQUARE_TOP)), mask)
    return back


def paint(session, prompt: str, seed: int, out_path: Path) -> Path:
    """One picture, trying each free model in turn, with a short wait between tries."""
    errors = []
    for model in config.ART_MODELS:
        for wait in (0, 10, 30):
            time.sleep(wait)
            try:
                raw = _call(session, model, prompt, seed)
                with Image.open(io.BytesIO(raw)) as image:
                    picture = cover(image)
                picture.save(out_path, "JPEG", quality=92)
                return out_path
            except Exception as error:  # noqa: BLE001  one bad answer: try again, then the next model
                errors.append(str(error)[:160])
                if " 400:" in str(error):
                    break  # bad input will not get better by waiting
    raise RuntimeError("no picture: " + " | ".join(dict.fromkeys(errors)))


def paint_story(session, story: dict, looks: dict, folder: Path) -> dict[int, list[Path]]:
    """Pictures for every scene except the black ones: {scene index: [main shot, reaction close-up]}.
    A missing main shot raises, so the whole Short falls back to one style instead of mixing two; a missing
    reaction close-up only means that scene keeps its one picture."""
    folder.mkdir(parents=True, exist_ok=True)
    pictures = {}
    for index, scene in enumerate(story["scenes"]):
        if scene["setting"] == "black":
            continue
        seed = (int(story.get("cast_seed", 1)) * 31 + index * 7919) % 2_000_000_000
        try:
            main = paint(session, scene_prompt(story, scene, looks), seed, folder / f"scene-{index}.jpg")
        except Exception as error:  # noqa: BLE001
            # A safety filter can block one wording of a harmless scene: retry once with the plain, safe version
            # (the character and place only), so one blocked shot does not turn the whole Short back to 2D
            print(f"Scene {index + 1}: picture blocked, trying the plain version ({str(error)[:90]})")
            main = paint(session, safe_prompt(scene, looks, story), seed + 2, folder / f"scene-{index}.jpg")
        pictures[index] = [main]
        if config.ART_SHOTS_PER_SCENE > 1:
            try:
                pictures[index].append(paint(session, scene_prompt(story, scene, looks, reaction=True), seed + 1,
                                             folder / f"scene-{index}-b.jpg"))
            except Exception as error:  # noqa: BLE001
                print(f"Scene {index + 1}: no reaction close-up ({str(error)[:120]})")
        print(f"Scene {index + 1}: {len(pictures[index])} pictures done")
    return pictures
