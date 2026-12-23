"""Draws an animated explainer for each episode: a new cast and colour theme, lip-synced characters,
info cards and a camera that glides from shot to shot. Then it encodes the video with ffmpeg."""
import hashlib
import math
import random
import re
import subprocess
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from . import cast as casting
from . import config
from .characters import draw_person, gesture_for  # people, dressed-up animals and robots
from .drawing import (CAPTION_Y, SAFE_LEFT, SAFE_RIGHT, WHITE, bold, circle, draw_caption, ease, fit, heavy,
                      label, pop, rrect, wrap)

W, H = config.WIDTH, config.HEIGHT
BASE_GROUND = 1180  # where the floor is drawn in the scenery
SCENE_SHIFT = 170  # the whole scene sits this much lower, so it fills the frame instead of leaving an empty bottom
GROUND = BASE_GROUND + SCENE_SHIFT
GAP_SECONDS = 0.12
INK = (28, 22, 30)
SOFT_INK = (60, 56, 72)
OUTLINE = (22, 16, 26)
SERIES_NAME = config.CHANNEL_NAME
HORROR_RED = (232, 36, 48)
SHADE_TOP = 1390
CUT_EVERY = 1.7  # seconds between hard cuts from the wide shot to a close-up of the speaker
HOOK_SECONDS = 1.6  # how long the opening close-up and the big hook words last
# A horror Short opens on a flash-forward: the scariest picture (the last scene's reveal) for the first second, then
# a hard cut into the story. The first horror Short opened on a calm face and 83% swiped away (15 Dec 2026).
TEASE_SECONDS = 1.0
CARD_TOP = 250
GAG_HOLD = 1.15  # seconds of slapstick after a gag scene's line
GAG_FLIGHT = .45  # how long the chappal is in the air before it lands
CARD_SCALE = .8  # characters step back while an info card is on screen
ORDER = ("learner", "friend", "guide")  # left to right on stage
# Smooth transitions (21 Dec 2026): the user found the hard cuts and the characters jumping back to their spots at
# every new line old-fashioned. Now the camera glides between its framings and on from the last scene's shot,
# everyone moves on from where they were, and a change of place is a motion-blurred whip pan.
GLIDE_SECONDS = .55  # the camera glides between its wide shot and the speaker's close-up (it used to hard-cut)
SETTLE_SECONDS = .45  # after a new line starts: the camera glides on from the last shot, everyone settles in place
WHIP_SECONDS = .34  # a change of place: the old shot whips off to the left as the new one rushes in
OUTRO_BLEND = .3  # the last story frame dissolves into the thank-you card
ZAP_SECONDS = .4  # how long the lightning's electric shock lasts before the victim is left charred
ENTRANCES = ("run_in", "walk_in")  # actions that bring the speaker in from the side by themselves
STRONG = ("shocked", "angry", "laughing")
SWEAT = (150, 215, 255)
TEAR = (120, 205, 255)
_RING = [min(255, v * 6) for v in range(256)]
_OFF_FONT = re.compile(r"[^\x20-\x7E -ɏ–—‘-‟•…]")


def screen_text(text: str) -> str:
    """Text the bundled fonts can draw: the rupee sign becomes Rs, and emoji are dropped."""
    text = _OFF_FONT.sub("", (text or "").replace("₹", "Rs "))
    return re.sub(r"\s+", " ", text).strip()


def hook_words(story: dict) -> str:
    """The 2 to 4 big words shown on the first frame: the thumbnail's hook, or the title's first words."""
    text = screen_text(story.get("thumbnail_text") or "")
    return (text or " ".join(screen_text(story.get("title", "")).split()[:4])).upper()


def hook_lines(story: dict):
    """The hook words in at most 2 lines, as big as fits (up to 118 px), so every word shows: a 22-character hook
    such as "COOKER KYUN CHILLATA?" needs 3 lines at 118 px, and the third line used to be cut off."""
    return _fit_lines(hook_words(story), SAFE_RIGHT - SAFE_LEFT - 40, 118, 72, 2, heavy)


def has_card(scene: dict) -> bool:
    return (scene.get("card") or {}).get("kind", "none") != "none"


def _mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def _lerp(a: float, b: float, k: float) -> float:
    return a + (b - a) * k


def smooth(t: float) -> float:
    """Eases in and out (smootherstep): starts and stops gently, for camera glides and scene changes."""
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (t * 6 - 15) + 10)


def _smooth_speed(t: float) -> float:
    """How fast `smooth` moves at t (its slope): the motion blur of a glide follows it."""
    t = max(0.0, min(1.0, t))
    return 30 * t * t * (1 - t) * (1 - t)


def _motion_blur(image: Image.Image, length: int) -> Image.Image:
    """A sideways motion blur about `length` pixels long, like a fast camera pan."""
    if length < 3:
        return image
    small = length >= 24  # a long smear does not need full detail: blur at half size, 4 times faster
    work = image.resize((W // 2, H // 2), Image.BILINEAR) if small else image
    length = max(2, length // 2) if small else length
    pixels = np.asarray(work, dtype=np.int32)
    half = length // 2
    padded = np.pad(pixels, ((0, 0), (half, length - half), (0, 0)), mode="edge")
    total = np.concatenate([np.zeros_like(padded[:, :1]), np.cumsum(padded, axis=1)], axis=1)
    width = pixels.shape[1]
    blurred = (total[:, length:length + width] - total[:, :width]) // length
    out = Image.fromarray(blurred.astype(np.uint8))
    return out.resize((W, H), Image.BILINEAR) if small else out


def whip_pan(old: Image.Image, new: Image.Image, progress: float) -> Image.Image:
    """A whip pan to a new place: the old shot rushes off to the left and the new one in from the right, smeared
    by the speed of the move."""
    shift = int(W * smooth(progress))
    frame = Image.new("RGB", (W, H))
    frame.paste(old, (-shift, 0))
    frame.paste(new, (W - shift, 0))
    speed = _smooth_speed(progress) * W / (WHIP_SECONDS * config.FPS)  # pixels moved on this frame
    return _motion_blur(frame, int(min(220, speed * .9)))


# ---------- backgrounds ----------

def _sky(draw, top, bottom, a, b, scale):
    for y in range(0, bottom * scale, 4):
        t = y / (bottom * scale)
        color = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
        draw.rectangle((0, y, W * scale, y + 4), fill=color)


def _window(draw, x, y, w, h, s, sky=(140, 210, 255)):
    draw.rounded_rectangle((x * s, y * s, (x + w) * s, (y + h) * s), 14 * s, fill=(250, 244, 230))
    draw.rectangle(((x + 18) * s, (y + 18) * s, (x + w - 18) * s, (y + h - 18) * s), fill=sky)
    draw.rectangle(((x + w / 2 - 6) * s, (y + 18) * s, (x + w / 2 + 6) * s, (y + h - 18) * s), fill=(250, 244, 230))


def _tree(draw, x, y, s, size=1.0):
    draw.rectangle(((x - 22 * size) * s, (y - 160 * size) * s, (x + 22 * size) * s, y * s), fill=(120, 80, 50))
    for dx, dy, r in ((0, -260, 120), (-90, -200, 90), (90, -200, 90)):
        draw.ellipse(((x + (dx - r) * size) * s, (y + (dy - r) * size) * s,
                      (x + (dx + r) * size) * s, (y + (dy + r) * size) * s), fill=(60, 170, 90))


def _studio(d, theme, floor, s):
    """A bright show-set backdrop in this episode's colours."""
    top_color, bottom_color = theme["sky"]
    _sky(d, 0, floor, top_color, bottom_color, s)
    rng = random.Random(theme["name"])
    for _ in range(9):
        cx, cy, r = rng.uniform(0, W), rng.uniform(150, floor - 150), rng.uniform(60, 210)
        d.ellipse(((cx - r) * s, (cy - r) * s, (cx + r) * s, (cy + r) * s), fill=_mix(bottom_color, WHITE, .18))
    for x in range(50, W, 90):
        for y in range(80, floor - 60, 90):
            d.ellipse(((x - 5) * s, (y - 5) * s, (x + 5) * s, (y + 5) * s), fill=_mix(top_color, WHITE, .35))
    for k, y in enumerate((floor - 330, floor - 260)):
        d.rectangle((0, y * s, W * s, (y + 26) * s), fill=_mix(theme["accent"], bottom_color, .35 * k))
    d.rectangle((0, floor * s, W * s, H * s), fill=_mix(top_color, (0, 0, 0), .35))
    d.rectangle((0, floor * s, W * s, (floor + 16) * s), fill=theme["accent"])


@lru_cache(maxsize=32)
def background(setting: str, theme_name: str = "electric") -> Image.Image:
    """Static scenery, drawn at 2x and scaled down for smooth edges."""
    s = 2
    img = Image.new("RGB", (W * s, H * s), (255, 255, 255))
    d = ImageDraw.Draw(img)
    floor = BASE_GROUND + 20
    if setting == "studio":
        _studio(d, next(t for t in casting.THEMES if t["name"] == theme_name), floor, s)
    elif setting in ("home", "kitchen", "office"):
        wall = {"home": (255, 226, 180), "kitchen": (200, 236, 226), "office": (214, 226, 246)}[setting]
        d.rectangle((0, 0, W * s, floor * s), fill=wall)
        d.rectangle((0, floor * s, W * s, H * s), fill={"home": (170, 110, 70), "kitchen": (150, 150, 160),
                                                        "office": (110, 120, 140)}[setting])
        if setting == "home":
            _window(d, 120, 330, 330, 300, s)
            d.rounded_rectangle((600 * s, 380 * s, 880 * s, 560 * s), 10 * s, fill=(250, 200, 90))
            d.rounded_rectangle((620 * s, 400 * s, 860 * s, 540 * s), 6 * s, fill=(110, 180, 230))
            d.rounded_rectangle((560 * s, 930 * s, 1040 * s, 1100 * s), 40 * s, fill=(200, 70, 70))
            d.rounded_rectangle((540 * s, 860 * s, 1060 * s, 960 * s), 40 * s, fill=(220, 90, 90))
        elif setting == "kitchen":
            for x in range(0, W, 90):
                for y in range(260, 760, 90):
                    d.rectangle((x * s + 4, y * s + 4, (x + 88) * s, (y + 88) * s), fill=(220, 246, 238))
            d.rectangle((0, 900 * s, W * s, 960 * s), fill=(120, 90, 70))
            d.rectangle((0, 960 * s, W * s, floor * s), fill=(170, 130, 100))
            d.rounded_rectangle((700 * s, 760 * s, 860 * s, 900 * s), 30 * s, fill=(170, 170, 180))
            d.rectangle((770 * s, 720 * s, 790 * s, 760 * s), fill=(60, 60, 60))
        else:
            d.rounded_rectangle((80 * s, 860 * s, 1000 * s, 920 * s), 10 * s, fill=(150, 100, 60))
            d.rounded_rectangle((640 * s, 640 * s, 900 * s, 840 * s), 12 * s, fill=(40, 44, 56))
            d.rectangle((660 * s, 660 * s, 880 * s, 820 * s), fill=(90, 200, 250))
            d.ellipse((150 * s, 330 * s, 330 * s, 510 * s), fill=WHITE, outline=INK, width=8 * s)
            d.line((240 * s, 420 * s, 240 * s, 360 * s), fill=INK, width=8 * s)
            d.line((240 * s, 420 * s, 290 * s, 420 * s), fill=INK, width=8 * s)
    else:
        night = setting == "night_terrace"
        _sky(d, 0, floor, (20, 24, 70) if night else (120, 200, 255), (70, 60, 140) if night else (220, 244, 255), s)
        rng = random.Random(setting)
        if night:
            for _ in range(70):
                x, y = rng.uniform(0, W), rng.uniform(150, 800)
                d.ellipse(((x - 3) * s, (y - 3) * s, (x + 3) * s, (y + 3) * s), fill=(255, 250, 220))
            d.ellipse((760 * s, 260 * s, 920 * s, 420 * s), fill=(255, 246, 200))
            d.rectangle((0, 980 * s, W * s, floor * s), fill=(150, 140, 160))
            d.rectangle((120 * s, 760 * s, 330 * s, 980 * s), fill=(60, 60, 70))
        else:
            d.ellipse((800 * s, 200 * s, 960 * s, 360 * s), fill=(255, 222, 90))
        if setting in ("street", "market"):
            for i, x in enumerate(range(-40, W, 230)):
                h = 380 + rng.randint(0, 260)
                color = rng.choice([(255, 180, 120), (180, 140, 220), (120, 200, 190), (250, 210, 110)])
                d.rectangle((x * s, (floor - h) * s, (x + 210) * s, floor * s), fill=color)
                for wy in range(floor - h + 40, floor - 120, 110):
                    for wx in (x + 30, x + 120):
                        d.rectangle((wx * s, wy * s, (wx + 60) * s, (wy + 70) * s), fill=(255, 246, 210))
        if setting == "market":
            for i, x in enumerate((60, 400, 740)):
                for k in range(6):
                    color = (230, 60, 60) if k % 2 == 0 else WHITE
                    d.rectangle(((x + k * 47) * s, 760 * s, (x + (k + 1) * 47) * s, 840 * s), fill=color)
                d.rectangle((x * s, 840 * s, (x + 280) * s, floor * s), fill=(150, 100, 60))
                for k in range(5):
                    fruit = [(250, 150, 30), (240, 60, 60), (120, 200, 60)][(i + k) % 3]
                    d.ellipse(((x + 20 + k * 52) * s, 860 * s, (x + 66 + k * 52) * s, 906 * s), fill=fruit)
        if setting == "park":
            _tree(d, 150, floor, s, 1.1)
            _tree(d, 930, floor, s, .9)
            d.rounded_rectangle((420 * s, 1000 * s, 760 * s, 1040 * s), 8 * s, fill=(150, 100, 60))
        if setting == "railway":
            d.rounded_rectangle((-40 * s, 520 * s, (W + 40) * s, 1000 * s), 40 * s, fill=(40, 90, 170))
            for x in range(40, W, 200):
                d.rounded_rectangle((x * s, 600 * s, (x + 140) * s, 740 * s), 16 * s, fill=(210, 236, 255))
            d.rectangle((0, 880 * s, W * s, 920 * s), fill=(250, 200, 40))
        ground = {"street": (110, 110, 120), "market": (190, 160, 120), "park": (110, 200, 100),
                  "night_terrace": (120, 110, 130), "railway": (170, 170, 170)}[setting]
        d.rectangle((0, floor * s, W * s, H * s), fill=ground)
        if setting == "street":
            for x in range(0, W, 200):
                d.rectangle((x * s, (floor + 150) * s, (x + 110) * s, (floor + 170) * s), fill=WHITE)
    # A darker line where the floor meets the wall or road gives the scene depth
    d.rectangle((0, (floor - 4) * s, W * s, (floor + 6) * s), fill=(0, 0, 0))
    img = img.resize((W, H), Image.LANCZOS)
    # Move the whole scene down so the characters fill the frame; the top strip of wall or sky is stretched to fill
    shifted = Image.new("RGB", (W, H))
    shifted.paste(img.crop((0, 0, W, 40)).resize((W, SCENE_SHIFT), Image.BILINEAR), (0, 0))
    shifted.paste(img.crop((0, 0, W, H - SCENE_SHIFT)), (0, SCENE_SHIFT))
    shifted.paste((10, 8, 20), (0, 0, W, H), _vignette())
    return shifted.convert("RGBA")


@lru_cache(maxsize=1)
def _vignette() -> Image.Image:
    """Soft dark corners that pull the eye to the characters."""
    y, x = np.ogrid[0:H, 0:W]
    distance = np.sqrt(((x - W / 2) / (W * .78)) ** 2 + ((y - H * .42) / (H * .72)) ** 2)
    return Image.fromarray(np.clip((distance - .55) * 300, 0, 110).astype(np.uint8), "L")


@lru_cache(maxsize=1)
def _bottom_shade() -> Image.Image:
    """Gradient behind the captions so they stay readable on any scenery, even while the camera moves."""
    rows = np.clip((np.arange(H - SHADE_TOP) / 180) * 150, 0, 150).astype(np.uint8)
    return Image.fromarray(np.repeat(rows[:, None], W, axis=1), "L")


# ---------- effects ----------

def draw_effect(img, draw, emotion, x, top, t, accent=None):
    """Small effects that live in the scene itself (they move with the camera)."""
    if emotion == "angry":
        for side in (-1, 1):
            puff = 20 + (t * 60) % 40
            circle(img, x + side * 90, top - 10 - puff, 22 + puff / 3, (240, 240, 240), 170)
    elif emotion == "sad":
        drop = (t * 160) % 120
        circle(img, x - 40, top + 150 + drop, 12, (120, 200, 255))


@lru_cache(maxsize=64)
def _font(size: int):
    return heavy(max(10, size))


def _drop(draw, x, y, radius, color=SWEAT):
    """A cartoon sweat drop, point up, with a shine."""
    draw.polygon([(x - radius * .9, y - radius * .4), (x + radius * .9, y - radius * .4), (x, y - radius * 2.2)],
                 fill=color)
    draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=color)
    shine = radius * .3
    draw.ellipse((x - radius * .45 - shine, y - radius * .2 - shine, x - radius * .45 + shine,
                  y - radius * .2 + shine), fill=WHITE)


def _anger_vein(draw, cx, cy, size):
    """The throbbing red cross of a cartoon temper: four curved strokes bulging towards the middle."""
    width = max(2, int(size * .42))
    for qx, qy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        ox, oy = cx + qx * size, cy + qy * size
        toward = math.atan2(-qy, -qx)
        points = [(ox + math.cos(toward + a) * size * .8, oy + math.sin(toward + a) * size * .8)
                  for a in (math.radians(v) for v in range(-60, 61, 20))]
        draw.line(points, fill=(140, 16, 28), width=width + 5, joint="curve")
        draw.line(points, fill=(240, 54, 64), width=width, joint="curve")


def shades_drop(t: float) -> float:
    """How far the smug sunglasses have come down: 0 is high above the head, 1 is on the eyes. They start falling
    at 0.1 s and land with a small bounce at 0.45 s (in time with the shades_whoosh sound)."""
    if t < .1:
        return 0.0
    k = (t - .1) / .35
    if k < 1:
        return k * k
    landed = t - .45
    return 1 - .05 * abs(math.sin(landed * 18)) * math.exp(-landed * 9)


def _shades(draw, face, drop, t):
    """Black pixel sunglasses ('deal with it') sliding down onto the eyes; once on, a shine sweeps across them."""
    x, es, dx = face["x"], face["es"], face["eye_dx"]
    y = face["eye_y"] - (1 - drop) * face["r"] * 3.4
    ink, w = (14, 12, 18), 36 * es
    draw.rectangle((x - dx - w, y - 36 * es, x + dx + w, y - 18 * es), fill=ink)  # the bar across the top
    for side in (-1, 1):
        cx = x + side * dx
        draw.rectangle((cx - w, y - 18 * es, cx + w, y + 14 * es), fill=ink)
        draw.rectangle((cx - w + 8 * es, y + 14 * es, cx + w - 4 * es, y + 27 * es), fill=ink)
        draw.rectangle((cx - w + 18 * es, y + 27 * es, cx + w - 12 * es, y + 38 * es), fill=ink)
        draw.rectangle((cx - 28 * es, y - 12 * es, cx - 18 * es, y - 2 * es), fill=WHITE)  # pixel glints
        draw.rectangle((cx - 18 * es, y - 2 * es, cx - 8 * es, y + 8 * es), fill=WHITE)
        draw.line((cx + side * w, y - 27 * es, x + side * face["r"] * .97, y - 34 * es), fill=ink,
                  width=max(2, int(9 * es)))
    if drop > .97 and .5 < t < .8:
        sweep = x - dx - w + (t - .5) / .3 * (2 * dx + 2 * w)
        draw.line((sweep, y - 30 * es, sweep - 16 * es, y + 30 * es), fill=WHITE, width=max(2, int(8 * es)))


def draw_face_fx(layer, face: dict, emotion: str, t: float, shades: float = 0.0) -> None:
    """Cartoon effects on a character's own face, drawn into its layer so they move, lean and squash with it:
    tears of joy squirting out of a laugh, a throbbing anger vein, sweat flying off a shock, one big nervous sweat
    drop when confused, and pixel sunglasses dropping onto a smug face. They replaced the comic 'KYA?!' stars,
    which looked dated (21 Dec 2026)."""
    draw = ImageDraw.Draw(layer)
    x, y, r = face["x"], face["y"], face["r"]
    ex, ey, er = face["eye_dx"], face["eye_y"], face["eye_r"]
    if emotion == "laughing":
        for side in (-1, 1):
            ox, oy = x + side * (ex + er * .9), ey + er * .2
            for k in range(5):
                age = (t * 2.4 + k / 5) % 1.0
                px, py = ox + side * age * r * 1.15, oy - r * .5 * age + r * 1.6 * age * age
                radius = er * .3 * (1 - .35 * age)
                draw.ellipse((px - radius, py - radius, px + radius, py + radius), fill=TEAR)
    elif emotion == "angry":
        _anger_vein(draw, x + r * .5, y - r * .58, r * .19 * (1 + .18 * math.sin(t * 14)))
    elif emotion == "shocked" and t < .8:
        age = t / .8
        for side in (-1, 1):
            _drop(draw, x + side * (r * .8 + r * .75 * age), y - r * .75 - r * .9 * age + r * 1.7 * age * age,
                  er * .4)
    elif emotion == "confused":
        _drop(draw, x + r * .86, y - r * .5 + r * .28 * min(1.0, t / 1.6), er * .55)
    if shades > .01:
        _shades(draw, face, shades, t)


def _exclaim(draw, x, y, height, tilt):
    """A big red '!' (a tapered bar and a dot) with a black outline, tilted by `tilt` radians."""
    def at(u, v):
        return (x + (u * math.cos(tilt) - v * math.sin(tilt)) * height,
                y + (u * math.sin(tilt) + v * math.cos(tilt)) * height)

    line = max(2, int(height * .06))
    draw.polygon([at(-.17, -.5), at(.17, -.5), at(.09, .22), at(-.09, .22)], fill=(240, 48, 48), outline=OUTLINE,
                 width=line)
    cx, cy = at(0, .42)
    r = height * .11
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(240, 48, 48), outline=OUTLINE, width=line)


def _heart(draw, x, y, r, fill=(255, 84, 140)):
    for grow, color in ((1.18, OUTLINE), (1.0, fill)):
        rr = r * grow
        for side in (-1, 1):
            draw.ellipse((x + side * r * .5 - rr * .58, y - r * .2 - rr * .58, x + side * r * .5 + rr * .58,
                          y - r * .2 + rr * .58), fill=color)
        draw.polygon([(x - rr * 1.04, y), (x + rr * 1.04, y), (x, y + rr * 1.12)], fill=color)


def draw_reaction(draw, x, y, emotion: str, t: float, size: float) -> None:
    """The speaker's cartoon reaction beside the top of their head (x, y on screen): a red '!' and shock lines on
    a shock, '?' marks bobbing when confused, 'HA' letters bubbling up from a laugh, hearts floating up when happy,
    a little rain cloud when sad and sparkles round a smug grin."""
    side = 1 if x < W / 2 else -1  # towards the middle of the frame, where there is room
    if emotion == "shocked":
        grow = pop(t / .22) * (1 - ease(max(0.0, t - 1.5) / .25))
        if grow > .05:
            tilt = side * .14 + math.sin(t * 9) * .1 * max(0.0, 1 - t)
            _exclaim(draw, x + side * 125 * size, y - 20 * size, 140 * size * grow, tilt)
        if t < .5:
            reach = 30 + 70 * ease(t / .2)
            for k in range(3):
                a = math.radians(-90 - side * (40 + 30 * k))
                draw.line((x + math.cos(a) * 40 * size, y + math.sin(a) * 40 * size,
                           x + math.cos(a) * (40 + reach) * size, y + math.sin(a) * (40 + reach) * size),
                          fill=OUTLINE, width=max(2, int(8 * size)))
    elif emotion == "confused":
        for k, (offset, big) in enumerate(((110, 100), (-70, 76))):
            grow = pop((t - k * .3) / .25)
            if grow > .05:
                bob = math.sin(t * 4 + k * 1.7) * 10 * size
                label(draw, x + side * offset * size, y - (50 + 40 * k) * size + bob, "?",
                      _font(int(big * size * grow)), (120, 214, 255))
    elif emotion == "laughing":
        for k in range(3):
            age = (t * .95 + k / 3) % 1.0
            grow = min(1.0, age / .15) * (1 - max(0.0, age - .75) / .25)
            if grow > .05:
                px = x + side * (90 + 50 * age) * size * (1 if k % 2 == 0 else -.6)
                label(draw, px, y - (10 + 230 * age) * size, "HA", _font(int(66 * size * grow)), (255, 214, 40))
    elif emotion == "happy":
        for k in range(3):
            age = (t * .7 + k / 3) % 1.0
            grow = min(1.0, age / .2) * (1 - max(0.0, age - .7) / .3)
            if grow > .05:
                _heart(draw, x + (k - 1) * 80 * size + math.sin(age * 6 + k) * 24 * size, y - (20 + 220 * age) * size,
                       26 * size * grow)
    elif emotion == "sad":
        cy = y - 120 * size + math.sin(t * 2) * 6 * size
        for k in range(5):
            age = (t * 2.6 + k / 5) % 1.0
            rx, ry = x + (k - 2) * 34 * size, cy + (30 + 150 * age) * size
            draw.line((rx, ry, rx - 6 * size, ry + 26 * size), fill=(110, 170, 255), width=max(2, int(6 * size)))
        puffs = ((-62, 8, 46), (0, -14, 60), (64, 6, 48), (0, 22, 50))
        for grow, color in ((6, OUTLINE), (0, (128, 136, 156))):
            for dx, dy, radius in puffs:
                rr = radius * size + grow
                draw.ellipse((x + dx * size - rr, cy + dy * size - rr, x + dx * size + rr, cy + dy * size + rr),
                             fill=color)
    elif emotion == "smug" and t > .42:
        for k, (dx, dy) in enumerate(((115, 30), (-100, -25))):
            twinkle = abs(math.sin(t * 5 + k * 1.3))
            draw.polygon(_star(x + side * dx * size, y + dy * size, (14 + 22 * twinkle) * size, 0.0, 4, .3),
                         fill=(255, 250, 200), outline=OUTLINE, width=max(2, int(3 * size)))


def _speed_lines(draw, cx, cy, strength, seed):
    """Manga-style focus lines that rush toward the face on big moments."""
    rng = random.Random(seed)
    for i in range(40):
        angle = i / 40 * math.tau + rng.uniform(-.05, .05)
        inner = rng.uniform(430, 600)
        width = rng.uniform(.006, .018)
        points = [(cx + math.cos(angle) * 1700, cy + math.sin(angle) * 1700),
                  (cx + math.cos(angle + width) * 1700, cy + math.sin(angle + width) * 1700),
                  (cx + math.cos(angle + width / 2) * inner, cy + math.sin(angle + width / 2) * inner)]
        draw.polygon(points, fill=(255, 255, 255, int(150 * strength)))


# ---------- info cards ----------

def _fit_lines(text, width, start, minimum, max_lines, font_fn=bold):
    size = start
    while True:
        font = font_fn(size)
        lines = wrap(text, font, width)
        if len(lines) <= max_lines or size <= minimum:
            return font, lines[:max_lines]
        size -= 2


def _mark(image, draw, cx, cy, good):
    circle(image, cx, cy, 28, (40, 180, 90) if good else (230, 60, 60))
    if good:
        draw.line((cx - 13, cy + 1, cx - 3, cy + 12, cx + 15, cy - 11), fill=WHITE, width=7, joint="curve")
    else:
        draw.line((cx - 11, cy - 11, cx + 11, cy + 11), fill=WHITE, width=7)
        draw.line((cx - 11, cy + 11, cx + 11, cy - 11), fill=WHITE, width=7)


def card_rows(card: dict, duration: float) -> list[dict]:
    """What the card shows, row by row, and when each row appears (seconds into the scene)."""
    kind = card.get("kind", "none")
    lines = [screen_text(line) for line in card.get("lines", []) if screen_text(line)]
    if kind == "none" or not lines:
        return []
    inner = SAFE_RIGHT - SAFE_LEFT - 80
    rows = []
    if kind == "number":
        rows.append({"text": [lines[0]], "font": fit(lines[0], inner, 130, heavy, 60), "fill": INK, "reveal": .15})
        if len(lines) > 1:
            font, wrapped = _fit_lines(lines[1], inner, 44, 32, 2)
            rows.append({"text": wrapped, "font": font, "fill": SOFT_INK, "reveal": .4})
    elif kind == "word":
        font, wrapped = _fit_lines(lines[0], inner, 48, 34, 2)
        rows.append({"text": wrapped, "font": font, "fill": INK, "reveal": .15})
        if len(lines) > 1:
            font, wrapped = _fit_lines(lines[1], inner, 42, 30, 2)
            rows.append({"text": wrapped, "font": font, "fill": SOFT_INK, "reveal": max(.5, duration * .4)})
    elif kind == "steps":
        step = max(.45, duration * .55 / len(lines))
        for index, line in enumerate(lines[:3]):
            line = re.sub(r"^(step\s*)?\d+\s*[.):-]\s*", "", line, flags=re.IGNORECASE) or line  # the badge shows it
            font, wrapped = _fit_lines(line, inner - 80, 44, 32, 2)
            rows.append({"text": wrapped, "font": font, "fill": INK, "reveal": .25 + index * step,
                         "badge": str(index + 1)})
    elif kind == "wrong_right":
        for index, line in enumerate(lines[:2]):
            font, wrapped = _fit_lines(line, inner - 80, 44, 32, 2)
            rows.append({"text": wrapped, "font": font, "fill": INK,
                         "reveal": .15 if index == 0 else max(.6, duration * .4), "mark": index == 1})
    else:  # tip
        for index, line in enumerate(lines[:2]):
            font, wrapped = _fit_lines(line, inner, 46, 32, 2)
            rows.append({"text": wrapped, "font": font, "fill": INK,
                         "reveal": .15 if index == 0 else max(.5, duration * .35)})
    for row in rows:
        row["height"] = len(row["text"]) * row["font"].size * 1.18 + 16
    return rows


def draw_card(image, draw, stage, card: dict, t: float, duration: float):
    """An info card that slides down from the top: a heading pill, then rows that appear as they are said."""
    rows = card_rows(card, duration)
    if not rows:
        return
    x0, width = SAFE_LEFT, SAFE_RIGHT - SAFE_LEFT
    height = 18 + 78 + 16 + sum(row["height"] for row in rows) + 22
    y = CARD_TOP - (1 - ease(t / .25)) * (CARD_TOP + height + 40)
    rrect(image, x0 - 6, y - 6, width + 12, height + 12, 40, INK)
    rrect(image, x0, y, width, height, 34, WHITE)
    rrect(image, x0 + 18, y + 18, width - 36, 78, 39, stage.accent)
    heading = screen_text(card.get("heading", "")).upper() or stage.series_name.upper()
    label(draw, x0 + width / 2, y + 57, heading, fit(heading, width - 90, 50, heavy, 28), INK)
    top = y + 18 + 78 + 16
    right_shown = any(row.get("mark") and t >= row["reveal"] for row in rows)
    for row in rows:
        if t >= row["reveal"]:
            font = row["font"]
            middle = top + row["height"] / 2
            marked = "badge" in row or "mark" in row
            if "badge" in row:
                circle(image, x0 + 68, middle, 28, stage.accent)
                label(draw, x0 + 68, middle, row["badge"], heavy(34), INK)
            elif "mark" in row:
                _mark(image, draw, x0 + 68, middle, row["mark"])
            for k, line in enumerate(row["text"]):
                ly = top + 8 + font.size * (.59 + k * 1.18)
                if marked:
                    label(draw, x0 + 118, ly, line, font, row["fill"], "lm")
                    if row.get("mark") is False and right_shown:
                        draw.line((x0 + 112, ly, x0 + 124 + font.getlength(line), ly), fill=(230, 60, 60), width=6)
                else:
                    label(draw, x0 + width / 2, ly, line, font, row["fill"])
        top += row["height"]


# ---------- characters on stage ----------

STICKER_Y = 345  # centre of the pop-up keyword in a horror Short, under its series chips
STICKER_TILT = 7  # degrees, at its steepest


def sticker_y(stage, width: int, height: int) -> float:
    """The keyword's centre: right under the headline box and above the characters' heads. A long keyword used to
    tilt up over the "wait for the end" line (seen on the 22 Dec 2026 Short), so its whole height counts."""
    if getattr(stage, "horror", False):
        return STICKER_Y
    tilt = math.radians(STICKER_TILT)
    return HEADLINE_TOP + HEADLINE_HEIGHT + 8 + (height * math.cos(tilt) + width * math.sin(tilt)) / 2


def shows_sticker(scene: dict, first: bool) -> bool:
    """The first scene has the hook words instead, and a card scene has its card."""
    return (bool((scene.get("sticker") or "").strip()) and not first and not has_card(scene)
            and scene["setting"] != "black")


def draw_sticker(image, stage, text: str, t: float):
    """A big tilted keyword that slams in with the scene (its sound is in mix_audio), like the fast fact Shorts:
    the eye gets something new about every two seconds, in time with a sound."""
    text = screen_text(text).upper().strip()
    font = heavy(92)
    while font.size > 50 and font.getlength(text) > SAFE_RIGHT - SAFE_LEFT - 120:
        font = heavy(font.size - 6)
    width, height = int(font.getlength(text) + 70), int(font.size * 1.4)
    tile = Image.new("RGBA", (width + 24, height + 24), (0, 0, 0, 0))
    tile_draw = ImageDraw.Draw(tile)
    tile_draw.rounded_rectangle((16, 18, width + 16, height + 18), 28, fill=(0, 0, 0, 150))  # drop shadow
    # Horror: white words on a deep red plate; otherwise dark words on the bright accent colour
    plate, ink = ((120, 0, 10), WHITE) if getattr(stage, "horror", False) else (stage.accent[:3], INK)
    tile_draw.rounded_rectangle((4, 4, width + 4, height + 4), 28, fill=(*plate, 255), outline=(10, 6, 10),
                                width=7)
    tile_draw.text((width / 2 + 4, height / 2 + 4), text, font=font, fill=ink, anchor="mm")
    # Slams in: tiny to a little too big in 0.12 s, settles by 0.24 s, then breathes slightly
    if t < .12:
        size = .35 + .85 * (t / .12)
    elif t < .24:
        size = 1.2 - .2 * ((t - .12) / .12)
    else:
        size = 1 + .025 * math.sin((t - .24) * 7)
    y = sticker_y(stage, tile.width, tile.height)
    tile = tile.resize((max(1, int(tile.width * size)), max(1, int(tile.height * size))))
    tile = tile.rotate(4 * math.cos(t * 2.2) - (STICKER_TILT - 4), resample=Image.BICUBIC, expand=True)
    image.paste(tile, (int(W / 2 - tile.width / 2), int(y - tile.height / 2)), tile)


def _paste_clipped(dest, sprite, x, y):
    """alpha_composite that also works when the sprite hangs off the frame edge."""
    left, top = max(0, -x), max(0, -y)
    right, bottom = min(sprite.width, W - x), min(sprite.height, H - y)
    if right <= left or bottom <= top:
        return
    if (left, top, right, bottom) != (0, 0, sprite.width, sprite.height):
        sprite = sprite.crop((left, top, right, bottom))
    dest.alpha_composite(sprite, (x + left, y + top))


def _place(world, layer, squash, lean: float = 0.0, pivot_x: float | None = None):
    """Adds a bold cartoon outline around a character, squashes or stretches it, leans it (degrees, pivoting on
    the feet at pivot_x; + leans right) and puts it in the scene."""
    box = layer.getbbox()
    if not box:
        return
    pad = 12
    left, top = max(0, box[0] - pad), max(0, box[1] - pad)
    right, bottom = min(W, box[2] + pad), min(H, box[3] + pad)
    sprite = layer.crop((left, top, right, bottom))
    width, height = sprite.size
    small = sprite.getchannel("A").resize((max(1, width // 2), max(1, height // 2)), Image.BILINEAR)
    ring = small.filter(ImageFilter.MaxFilter(7)).resize((width, height), Image.BILINEAR).point(_RING)
    outlined = Image.new("RGBA", (width, height), OUTLINE + (0,))
    outlined.putalpha(ring)
    outlined.alpha_composite(sprite)
    if abs(squash - 1) > .004:
        outlined = outlined.resize((max(1, round(width / squash)), max(1, round(height * squash))), Image.BILINEAR)
    middle = (left + right) / 2
    if abs(lean) > .5:
        # Put the feet at the centre of a bigger canvas, so rotating about its centre pivots on the feet
        centre = middle if pivot_x is None else pivot_x
        foot = centre - (middle - outlined.width / 2)
        half = int(max(foot, outlined.width - foot)) + 1
        canvas = Image.new("RGBA", (half * 2, outlined.height * 2), (0, 0, 0, 0))
        canvas.paste(outlined, (int(half - foot), 0))
        turned = canvas.rotate(-lean, resample=Image.BILINEAR, expand=True)
        _paste_clipped(world, turned, int(centre - turned.width / 2), int(bottom - turned.height / 2))
        return
    _paste_clipped(world, outlined, int(middle - outlined.width / 2), int(bottom - outlined.height))


# ---------- scenes ----------

class Stage:
    def __init__(self, story: dict, pictures: dict | None = None):
        self.story = story
        # Pixar-style 3D pictures (see art.py): for each scene its main shot, then a reaction close-up the camera
        # cuts to. Empty means the Short is drawn in 2D.
        self.pictures = {index: [Image.open(path).convert("RGB").resize((W, H)).convert("RGBA")
                                 for path in (paths if isinstance(paths, (list, tuple)) else [paths])]
                         for index, paths in (pictures or {}).items()}
        drawn = casting.generate(story["cast_seed"], story.get("pillar", ""))
        self.looks, self.theme = drawn["looks"], drawn["theme"]
        self.accent = tuple(self.theme["accent"])
        self.horror = story.get("pillar") in config.HORROR_PILLARS
        if self.horror:
            self.accent = HORROR_RED  # one fixed, recognisable colour for the horror series
        roles = [role for role in dict.fromkeys(story["cast"]) if role in self.looks][:3]
        self.cast = sorted(roles, key=ORDER.index)
        positions = {1: [500], 2: [300, 720], 3: [200, 530, 850]}[len(self.cast)]
        self.home = dict(zip(self.cast, positions))
        self.scale = {1: 1.45, 2: 1.35, 3: 1.16}[len(self.cast)]
        self.series_name = SERIES_NAME
        from .series import label

        self.series_label = label(story)  # a running series shows its stars: "KABIR & POOJA • EP 3"

    def face(self, key) -> tuple[float, float]:
        """Roughly where a character's face is, so the camera can cut to it."""
        if self.pictures:
            return W / 2, H * .38  # the 3D pictures are framed with the main face in the upper middle
        if key not in self.home:
            return W / 2, GROUND - 420 * self.scale
        return self.home[key], GROUND - 470 * self.scale * self.looks[key]["height"]


def _offset(action, t):
    """Where the acting character moves this frame: (dx, dy)."""
    if action == "jump":
        return 0, -abs(math.sin(min(t, 1.0) * math.pi * 2)) * 90 * (1 - min(t, 1.0) * .5)
    if action == "shake":
        return math.sin(t * 45) * 16 * max(0.0, 1 - t / 1.2), 0
    if action == "walk_in":
        progress = ease(t / .7)
        return (1 - progress) * 700, -abs(math.sin(t * 14)) * 20 * (1 - progress)
    if action == "squash":
        return 0, 30 * math.sin(min(t, .6) / .6 * math.pi)
    return 0, 0


RUNS = ("run_in", "run_away", "run_around")
RUN_SPEED = 17  # leg cycle in radians a second: a footstep about every 0.18 s
# How the listeners feel while a line is said, when the writer did not say: they react, never just stand there
REACTIONS = {"laughing": "laughing", "happy": "happy", "angry": "shocked", "shocked": "confused", "sad": "sad",
             "smug": "confused", "confused": "confused", "neutral": "neutral"}


def reaction_of(scene: dict) -> str:
    reaction = scene.get("reaction")
    return reaction if reaction in config.EMOTIONS else REACTIONS.get(scene["emotion"], "neutral")


def run_path(action: str, t: float, duration: float, home: float) -> tuple[float, int, float]:
    """(x, direction of travel, stride) of a running character t seconds into the line."""
    from_left = home < W / 2
    if action == "run_in":  # sprints in from the nearest edge and skids to a stop on its spot
        start = -260.0 if from_left else W + 260.0
        k = min(1.0, t / .7)
        return start + (home - start) * ease(k), (1 if from_left else -1), (1.0 if k < 1 else 0.0)
    if action == "run_away":  # says the line in panic, then bolts off the nearest edge
        leave = max(.4, duration - .8)
        if t < leave:
            return home, 0, 0.0
        k = min(1.0, (t - leave) / .75)
        end = -320.0 if from_left else W + 320.0
        return home + (end - home) * k * k, (-1 if from_left else 1), 1.0
    centre, span = W / 2, W / 2 - 170  # run_around: back and forth across the whole stage, panicking
    angle = t * 2.7 + math.asin(max(-1.0, min(1.0, (home - centre) / span)))
    return centre + span * math.sin(angle), (1 if math.cos(angle) >= 0 else -1), 1.0


def acting_pose(stage: "Stage", key: str, scene: dict, t: float, duration: float, talk: float, total_time: float,
                beat: float | None = None) -> dict:
    """How one character moves on this frame: offset, lean (degrees, + leans right), walk or run cycle, gesture,
    facing, head bob and emotion. The speaker acts the line with their whole body; the others react to it. A gag
    (`beat`) stops a run where it lands."""
    speaker = scene["speaker"]
    speaking = key == speaker
    narrated = speaker not in stage.home
    action = scene["action"] if speaking else "idle"
    emotion = scene["emotion"] if speaking or narrated else reaction_of(scene)
    home = stage.home[key]
    if speaking:
        others = [stage.home[k] for k in stage.cast if k != key]
        target = min(others, key=lambda other: abs(other - home)) if others else W / 2
    else:
        target = stage.home.get(speaker, W / 2)
    facing = 1 if target > home else -1 if target < home else 0
    lead = facing or 1
    pose = {"dx": 0.0, "dy": 0.0, "lean": 0.0, "stride": 0.0, "phase": 0.0, "facing": facing,
            "gesture": gesture_for(action, emotion, speaking), "head": (0.0, 0.0), "emotion": emotion}
    if not speaking:
        if emotion in ("happy", "laughing"):
            pose["head"] = (0.0, math.sin(total_time * 5 + home) * 4)
        if emotion == "laughing":
            pose["lean"] = -5 * lead + math.sin(total_time * 15) * 3
        elif emotion == "shocked":
            pose["lean"] = -7 * lead * max(0.0, 1 - t / .5)
        elif emotion == "sad":
            pose["head"] = (0.0, 9.0)
        return pose
    running = beat is None or t < beat
    moment = t if running else beat  # a gag freezes the move where it lands
    dx, dy = _offset(action, moment)
    if action == "walk_in":
        dx = -dx if home < W / 2 else dx  # characters on the left walk in from the left edge
        if running and t < .7:
            pose.update(stride=.75, phase=t * 12, facing=1 if dx < 0 else -1)
    pose["dx"], pose["dy"] = dx, dy
    if action in RUNS:
        x, travel, stride = run_path(action, moment, duration, home)
        pose["dx"] = x - home
        if stride and running:
            pose.update(stride=stride, phase=t * RUN_SPEED, facing=travel, lean=13 * travel,
                        dy=-abs(math.sin(t * RUN_SPEED)) * 22)
        elif action == "run_away" and running:
            pose["gesture"] = "cheeks"  # frozen in panic before the escape
            pose["dx"] += math.sin(t * 40) * 6
        if action == "run_in" and .7 <= t < 1.05:
            # Skids to a stop: the legs wind down over a few frames while the body rocks from leaning into the run
            # to leaning back, then straightens (it used to flip from one lean to the other in a single frame)
            side = 1 if home < W / 2 else -1
            brake = smooth((t - .7) / .15)
            pose["lean"] = _lerp(13 * side, -16 * side * (1 - smooth((t - .85) / .2)), brake)
            if running:
                pose.update(stride=1 - brake, phase=t * RUN_SPEED, facing=side,
                            dy=-abs(math.sin(t * RUN_SPEED)) * 22 * (1 - brake))
        if action == "run_in" and t >= .7:  # arrived: the arms go from running into the talking gesture
            pose.update(gesture=gesture_for("idle", emotion, True), was_gesture="run",
                        settle=min(1.0, (t - .7) / .3))
    elif action == "dance":
        step = moment * 7.5
        pose.update(dx=math.sin(step / 2) * 34, dy=-abs(math.sin(step)) * 28, lean=math.sin(step / 2) * 10,
                    stride=.35 if running else 0.0, phase=step, facing=1 if math.cos(step / 2) > 0 else -1)
    elif action == "celebrate":
        pose["dy"] = -abs(math.sin(moment * 6)) * 40
    elif action == "point":
        pose["lean"] = 6 * lead
    if action not in RUNS:
        if emotion == "angry":
            pose["lean"] += 5 * lead
        elif emotion == "laughing":
            pose["lean"] += -6 * lead + math.sin(total_time * 16) * 3
        elif emotion == "smug" and action == "idle":
            pose["lean"] -= 4 * lead
        elif emotion == "shocked" and t < .4:
            pose["lean"] -= 9 * lead * (1 - t / .4)
    head_dy = -abs(math.sin(total_time * 9)) * 5 * talk
    if emotion == "laughing":
        head_dy += math.sin(total_time * 16) * 6
    elif emotion == "sad":
        head_dy += 10
    pose["head"] = (0.0, head_dy)
    return pose


def draw_run_trail(world_draw, x: float, facing: int, t: float) -> None:
    """Dust kicked up behind a runner's feet, and speed lines streaming off the body."""
    for k in range(4):
        age = (t * 3 + k / 4) % 1.0
        px, py = x - facing * (70 + 160 * age + k * 18), GROUND - 14 - 50 * age
        radius = 16 + 46 * age
        world_draw.ellipse((px - radius, py - radius, px + radius, py + radius),
                           fill=(232, 222, 205, int(180 * (1 - age))))
    for k in range(5):
        y = GROUND - 560 + k * 92 + math.sin(t * 20 + k) * 10
        start = x - facing * (150 + (k % 2) * 40)
        length = 140 + (k * 37 + int(t * 30)) % 90
        world_draw.line((start, y, start - facing * length, y), fill=(40, 30, 50, 120), width=6)


def animate_scenery(world_draw, setting: str, t: float) -> None:
    """Small moving things in the scenery, so no frame is a still picture: a cartoon on the TV, a ticking office
    clock and a flickering screen, steam from the cooker, clouds and birds outside, twinkling night stars."""
    lift = SCENE_SHIFT
    if setting == "home":
        colors = ((110, 180, 230), (250, 150, 90), (140, 220, 120), (240, 200, 80))
        world_draw.rounded_rectangle((620, 400 + lift, 860, 540 + lift), 6, fill=colors[int(t / 1.2) % 4])
        bx = 650 + (t * 190) % 180
        by = 515 + lift - abs(math.sin(t * 6)) * 80
        world_draw.ellipse((bx - 18, by - 18, bx + 18, by + 18), fill=(255, 255, 255), outline=INK, width=4)
        world_draw.rectangle((620, 528 + lift, 860, 540 + lift), fill=(60, 150, 60))
    elif setting == "office":
        angle = t * 2.2
        world_draw.line((240, 420 + lift, 240 + math.sin(angle) * 70, 420 + lift - math.cos(angle) * 70),
                        fill=(220, 40, 40), width=5)
        for k in range(4):  # lines of text scrolling on the monitor
            y = 672 + lift + ((t * 40 + k * 34) % 132)
            world_draw.rectangle((680, y, 680 + 110 + (k * 23) % 70, y + 10), fill=(230, 250, 255, 200))
    elif setting == "kitchen":
        for k in range(4):
            age = (t * .9 + k / 4) % 1.0
            radius = 14 + 30 * age
            px, py = 780 + math.sin(t * 3 + k) * 16 * age, 720 + lift - 220 * age
            world_draw.ellipse((px - radius, py - radius, px + radius, py + radius),
                               fill=(255, 255, 255, int(170 * (1 - age))))
    elif setting == "night_terrace":
        rng = random.Random(7)
        for k in range(12):
            x, y = rng.uniform(60, W - 60), rng.uniform(150, 700) + lift
            glow = int(255 * (.5 + .5 * math.sin(t * 3 + k * 1.7)))
            world_draw.line((x - 9, y, x + 9, y), fill=(255, 250, 220, glow), width=3)
            world_draw.line((x, y - 9, x, y + 9), fill=(255, 250, 220, glow), width=3)
    elif setting in ("street", "market", "park", "railway"):
        for k in range(3):
            cx = (t * 28 + k * 420) % (W + 360) - 180
            cy = 330 + lift + k * 60
            for ox, oy, radius in ((0, 0, 46), (44, -16, 56), (92, 0, 44)):
                world_draw.ellipse((cx + ox - radius, cy + oy - radius, cx + ox + radius, cy + oy + radius),
                                   fill=(255, 255, 255, 225))
        if setting == "park":
            for k in range(2):
                bx = (t * 120 + k * 300) % (W + 200) - 100
                by = 520 + lift + k * 50 + math.sin(t * 3 + k) * 20
                flap = 12 * math.sin(t * 14 + k)
                world_draw.line((bx - 22, by - flap, bx, by, bx + 22, by - flap), fill=INK, width=5)
    elif setting == "studio":
        for k in range(8):
            age = (t * .35 + k / 8) % 1.0
            x = 80 + (k * 131) % (W - 160)
            y = 1100 + lift - 800 * age
            world_draw.ellipse((x - 6, y - 6, x + 6, y + 6), fill=(255, 255, 255, int(200 * (1 - age))))


def _focus_key(stage, speaker):
    return speaker if speaker in stage.home else None


def _framing(scene: dict, shot: int, since: float, first: bool, shots: int) -> tuple[float, float]:
    """(zoom, how far the camera leans towards the speaker's face) for one shot of a scene, `since` seconds in."""
    if shot == 0 and first:
        # Open close on the main character's reaction, then settle: Studio showed 50-75% of viewers swiping away
        # in the first second of the old slow pull-out from a wide shot
        return 1.36 - .22 * ease(since / HOOK_SECONDS), .85
    if shot == 0 and (scene["emotion"] in STRONG or scene["action"] in ("jump", "shake", "squash")):
        return 1.06 + .2 * pop(since / .28), .75  # a punch-in on a big reaction
    if shot % 2:
        # the close-up: a 3D scene cuts to its own close-up picture, so it needs only a little zoom
        return (1.1, .5) if shots > 1 else (1.3, .95)
    return 1.06 + .05 * ease(since / CUT_EVERY), .4  # the wide shot, creeping in


def camera(stage: Stage, scene: dict, t: float, duration: float, first: bool, last: bool, shots: int = 1):
    """Zoom and centre for this frame: a close-up opening on the hook, the camera gliding between a wide shot and a
    close-up of the speaker every CUT_EVERY seconds, a punch-in on big reactions, a zoom onto the face for the
    final line, and a steady wide shot while an info card is on screen. A 3D scene hard-cuts between its two
    pictures instead (a glide cannot move from one picture to another)."""
    if has_card(scene):
        return 1.0 + .04 * ease(t / max(.1, duration)), W / 2, H / 2
    fx, fy = stage.face(_focus_key(stage, scene["speaker"]))
    mx, my = (W / 2, H / 2) if stage.pictures else (W / 2, GROUND - 380 * stage.scale)
    shot = int(t / CUT_EVERY)
    since = t - shot * CUT_EVERY
    zoom, blend = _framing(scene, shot, since, first, shots)
    if shots > 1:
        zoom *= 1 + .05 * (1 - ease(since / .18))  # a small punch on every hard cut between the pictures
    elif shot and since < GLIDE_SECONDS:
        was_zoom, was_blend = _framing(scene, shot - 1, CUT_EVERY, first, shots)
        k = smooth(since / GLIDE_SECONDS)
        zoom, blend = _lerp(was_zoom, zoom, k), _lerp(was_blend, blend, k)
    if last and t > duration - .9:
        k = pop((t - (duration - .9)) / .3)
        zoom, blend = _lerp(zoom, 1.4, k), _lerp(blend, .95, min(1.0, k))
    cx, cy = mx + (fx - mx) * blend, my + (fy - my) * blend
    if (scene["emotion"] in ("shocked", "angry") or scene["action"] == "shake") and t < .45:
        fade = 1 - t / .45
        cx += math.sin(t * 70) * 18 * fade
        cy += math.cos(t * 55) * 12 * fade
    return zoom, cx, cy


def _apply_camera(world, zoom, cx, cy):
    width, height = W / zoom, H / zoom
    left = min(max(cx - width / 2, 0), W - width)
    top = min(max(cy - height / 2, 0), H - height)
    frame = world.resize((W, H), Image.BILINEAR, box=(left, top, left + width, top + height))
    return frame, (left, top, zoom)


def draw_black(stage: Stage, scene: dict, scene_time: float, duration: float, total_time: float,
               total: float) -> Image.Image:
    """A quiet black screen with the narrator's line in big white text, its words appearing as they are spoken.
    Story channels open (and close) like this: one striking line, nothing else on screen."""
    image = Image.new("RGB", (W, H), (8, 8, 12))
    draw = ImageDraw.Draw(image)
    text = screen_text(scene["caption"])
    font, lines = _fit_lines(text, SAFE_RIGHT - SAFE_LEFT - 40, 84, 50, 5)
    words_total = max(1, len(text.split()))
    shown = min(words_total, int(min(1.0, scene_time / max(.1, duration * .8)) * words_total) + 1)
    fade = ease(scene_time / .35)
    step = font.size * 1.3
    y = H * .44 - (len(lines) - 1) * step / 2
    count = 0
    for line in lines:
        visible = []
        for word in line.split():
            count += 1
            if count <= shown:
                visible.append(word)
        if visible:
            shade = int(255 * fade)
            left = (SAFE_LEFT + SAFE_RIGHT) / 2 - font.getlength(line) / 2  # the line never shifts as words appear
            label(draw, left, y, " ".join(visible), font, (shade, shade, shade), "lm")
        y += step
    rrect(image, 0, 0, max(2, W * total_time / total), 8, 0, stage.accent)
    return image


def horror_grade(draw, scene: dict, scene_time: float, total_time: float, drawn_2d: bool) -> None:
    """The horror look on top of each frame: a cold night tint (strong for the bright 2D fallback), a light that
    flickers now and then, and a red flash plus a dark pulse on the scare."""
    if drawn_2d:
        draw.rectangle((0, 0, W, H), fill=(10, 20, 60, 120))  # the bright 2D puppets become a night scene
    else:
        draw.rectangle((0, 0, W, H), fill=(0, 18, 30, 40))
    beat = int(total_time * 12)
    if beat % 41 in (0, 2) or (beat % 67 == 5):
        draw.rectangle((0, 0, W, H), fill=(0, 0, 0, 110))  # the bulb flickers
    if scene["emotion"] == "shocked" and scene_time < .18:
        draw.rectangle((0, 0, W, H), fill=(*HORROR_RED, int(150 * (1 - scene_time / .18))))


def tease_grade(draw, total_time: float) -> None:
    """The flash-forward's look: a red flash on frame one, the light stuttering near the end, and a black blink
    right before the hard cut into the story."""
    if total_time < .15:
        draw.rectangle((0, 0, W, H), fill=(*HORROR_RED, int(170 * (1 - total_time / .15))))
    if TEASE_SECONDS - .3 < total_time < TEASE_SECONDS - .08 and int(total_time * 30) % 2 == 0:
        draw.rectangle((0, 0, W, H), fill=(0, 0, 0, 200))
    if total_time >= TEASE_SECONDS - .08:
        draw.rectangle((0, 0, W, H), fill=(0, 0, 0, 255))


def tease_picture(stage: "Stage", index: int, now: float):
    """The scariest picture for the first second of a horror Short, or None (not horror, or no pictures)."""
    if not (stage.horror and index == 0 and now < TEASE_SECONDS and stage.pictures):
        return None
    return stage.pictures[max(stage.pictures)]


@lru_cache(maxsize=2)
def chappal_sprite() -> Image.Image:
    """A blue-and-white hawai chappal, the most feared object in an Indian home."""
    image = Image.new("RGBA", (230, 120), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((4, 8, 226, 112), radius=52, fill=(40, 110, 220), outline=OUTLINE, width=7)
    draw.rounded_rectangle((20, 22, 212, 96), radius=40, fill=(248, 248, 242))
    draw.line((72, 59, 156, 26), fill=(40, 110, 220), width=15)
    draw.line((72, 59, 156, 92), fill=(40, 110, 220), width=15)
    draw.ellipse((60, 47, 84, 71), fill=(25, 75, 170))
    return image


def _star(cx, cy, radius, spin=0.0, points=5, inner=.45):
    return [(cx + math.cos(spin + i * math.pi / points) * radius * (1 if i % 2 == 0 else inner),
             cy + math.sin(spin + i * math.pi / points) * radius * (1 if i % 2 == 0 else inner))
            for i in range(points * 2)]


def _bezier(p0, p1, p2, t):
    return tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))


def draw_gag_world(world, world_draw, gag: str, after: float, head, ground_x: float, size: float) -> None:
    """The slapstick drawn into the scene (it moves with the camera): the flying chappal, dizzy stars, and the
    blast-off smoke."""
    hx, hy = head
    if gag == "chappal":
        target = (hx, hy + 30)
        if -GAG_FLIGHT <= after < 0:
            # It comes in from off-screen on a swooping, heat-seeking curve, spinning
            p = (after + GAG_FLIGHT) / GAG_FLIGHT
            x, y = _bezier((-260, hy - 560), (W * .95, hy - 1050), target, p)
            angle = -p * 1080
        elif 0 <= after < 1.0:
            x, y = target[0] + 260 * after, target[1] - 520 * after + 1900 * after * after  # bounces off, falls
            angle = -1080 - after * 900
        else:
            x = None
        if x is not None:
            sprite = chappal_sprite()
            sprite = sprite.resize((int(sprite.width * size * .95), int(sprite.height * size * .95)), Image.BILINEAR)
            sprite = sprite.rotate(angle, expand=True, resample=Image.BICUBIC)
            _paste_clipped(world, sprite, int(x - sprite.width / 2), int(y - sprite.height / 2))
        if after >= .05:
            for k in range(3):  # dizzy stars circling the head
                a = after * 7 + k * math.tau / 3
                world_draw.polygon(_star(hx + math.cos(a) * 120 * size, hy - 30 + math.sin(a) * 34 * size,
                                         30 * size, a), fill=(255, 214, 40), outline=OUTLINE, width=5)
    elif gag == "launch" and after >= 0:
        for k in range(5):  # a puff of smoke where they stood
            grow = ease(after / .6)
            radius = (60 + 150 * grow) * size * (1 - k * .1)
            x = ground_x + (k - 2) * 90 * size * (.5 + grow)
            y = GROUND - 40 - k % 2 * 50 - 60 * grow
            alpha = int(230 * max(0.0, 1 - after / 1.0))
            world_draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=(205, 200, 195, alpha))
        if after < .25:
            radius = 260 * pop(after / .12) * size
            world_draw.ellipse((ground_x - radius, GROUND - 120 - radius, ground_x + radius, GROUND - 120 + radius),
                               fill=(255, 150, 30, int(220 * (1 - after / .25))))
    elif gag == "lightning" and after >= -.45:
        # A storm cloud gathers over the head while the lie is still being told, then the bolt strikes
        cloud_x, cloud_y = hx, hy - 290 * size
        grow = ease((after + .45) / .3) * (1 - max(0.0, min(1.0, (after - .7) / .4)))
        if grow > .02:
            flicker = -.2 < after < 0 and int(after * 30) % 3 == 0
            _storm_cloud(world_draw, cloud_x, cloud_y + math.sin(after * 3) * 6, size * grow, flicker)
        if 0 <= after < .3 and int(after * 30) % 3 != 2:
            _bolt(world_draw, cloud_x, cloud_y + 40 * size, hx, hy + 10, size, int(after * 15))
        if after >= ZAP_SECONDS:
            for k in range(3):  # smoke curling up off the charred head
                age = ((after - ZAP_SECONDS) * .8 + k / 3) % 1.0
                radius = (18 + 40 * age) * size
                px = hx + (k - 1) * 40 * size + math.sin(age * 5 + k) * 20 * size
                py = hy - 20 - 260 * age * size
                world_draw.ellipse((px - radius, py - radius, px + radius, py + radius),
                                   fill=(90, 86, 96, int(200 * (1 - age))))


def _storm_cloud(draw, x, y, size, flicker=False):
    """A small dark cartoon storm cloud."""
    color = (150, 150, 175) if flicker else (70, 70, 92)
    puffs = ((-78, 12, 56), (0, -18, 74), (80, 8, 58), (0, 30, 62))
    for grow, fill in ((7, OUTLINE), (0, color)):
        for dx, dy, radius in puffs:
            r = radius * size + grow
            draw.ellipse((x + dx * size - r, y + dy * size - r, x + dx * size + r, y + dy * size + r), fill=fill)


def _bolt(draw, x0, y0, x1, y1, size, seed):
    """A jagged lightning bolt from (x0, y0) down to (x1, y1), with a glow and a white-hot core. A new shape every
    couple of frames, so it crackles."""
    rng = random.Random(seed)
    points = [(x0, y0)]
    for k in range(1, 7):
        p = k / 7
        points.append((_lerp(x0, x1, p) + rng.uniform(-46, 46) * size, _lerp(y0, y1, p)))
    points.append((x1, y1))
    fork_at = points[3]
    fork = [fork_at, (fork_at[0] + rng.choice((-1, 1)) * 90 * size, fork_at[1] + 70 * size)]
    for width, color in ((34, (255, 240, 120, 120)), (16, (255, 236, 80, 255)), (6, (255, 255, 255, 255))):
        draw.line(points, fill=color, width=max(2, int(width * size)), joint="curve")
        draw.line(fork, fill=color, width=max(2, int(width * size * .6)), joint="curve")


def _tint(layer: Image.Image, color, amount: float) -> Image.Image:
    """A copy of a character layer washed with one colour (charred black, ghostly pale, an electric flash), keeping
    its shape."""
    box = layer.getbbox()
    if not box or amount <= .01:
        return layer
    part = layer.crop(box)
    wash = Image.new("RGBA", part.size, (*color, 255))
    wash.putalpha(part.getchannel("A"))
    out = layer.copy()
    out.paste(Image.blend(part, wash, min(1.0, amount)), box[:2])
    return out


def _blank_eyes(layer, face: dict) -> None:
    """Big empty white eyes: nobody is home any more (the soul has left)."""
    draw = ImageDraw.Draw(layer)
    for side in (-1, 1):
        x, r = face["x"] + side * face["eye_dx"], face["eye_r"]
        draw.ellipse((x - r, face["eye_y"] - r * 1.15, x + r, face["eye_y"] + r * 1.15), fill=WHITE, outline=INK,
                     width=max(2, int(r * .14)))


def _charred_face(layer, face: dict, t: float) -> None:
    """After the lightning: hair frizzled straight up, and two white eyes blinking slowly out of the soot."""
    draw = ImageDraw.Draw(layer)
    x, y, r = face["x"], face["y"], face["r"]
    for k in range(9):
        a = math.radians(-160 + k * 17.5)
        bx, by = x + math.cos(a) * r * .9, y + math.sin(a) * r * .9
        tip = r * (.45 + .15 * (k % 2))
        bend = bx + math.cos(a + .35) * tip * .5, by + math.sin(a + .35) * tip * .5
        draw.line((bx, by, bend[0], bend[1], bx + math.cos(a) * tip, by + math.sin(a) * tip), fill=(34, 30, 36),
                  width=max(2, int(r * .09)), joint="curve")
    shut = .85 < t % 2.2 < .97  # a slow, stunned blink
    for side in (-1, 1):
        ex, er = x + side * face["eye_dx"], face["eye_r"] * .8
        if shut:
            draw.line((ex - er, face["eye_y"], ex + er, face["eye_y"]), fill=WHITE, width=max(2, int(er * .3)))
        else:
            draw.ellipse((ex - er, face["eye_y"] - er, ex + er, face["eye_y"] + er), fill=WHITE)
            pupil = er * .32
            draw.ellipse((ex - pupil, face["eye_y"] - pupil, ex + pupil, face["eye_y"] + pupil), fill=INK)


def soul_height(after: float) -> float:
    """How far the soul has floated up out of the body, in pixels, `after` seconds into the gag."""
    return 360 * smooth(after / 1.05)


def draw_soul(world, source, top, rise: float, t: float, strength: float, size: float, halo: bool) -> None:
    """The character's soul leaving the body: a see-through white copy of them floating up and swaying, with a
    halo. `source` is the character's own layer, `top` the top of its head."""
    box = source.getbbox()
    if not box or strength <= .02 or rise < 2:
        return
    part = source.crop(box)
    ghost = Image.blend(part, Image.new("RGBA", part.size, (232, 246, 255, 255)), .7)
    ghost.putalpha(part.getchannel("A").point(lambda v: int(v * .62 * strength)))
    sway = math.sin(t * 4.2) * 34 * min(1.0, rise / 120)
    _paste_clipped(world, ghost, int(box[0] + sway), int(box[1] - rise))
    if halo:
        hx, hy = top[0] + sway, top[1] - rise - 26 * size
        ImageDraw.Draw(world, "RGBA").ellipse((hx - 52 * size, hy - 14 * size, hx + 52 * size, hy + 14 * size),
                                              outline=(255, 214, 60, int(255 * strength)), width=max(2, int(9 * size)))


def lightning_grade(draw, after: float) -> None:
    """The sky goes dark as the storm gathers, and two white flashes on the strike."""
    if after < -.45:
        return
    dark = min(1.0, (after + .45) / .45) * (1 - max(0.0, min(1.0, (after - .7) / .4)))
    if dark > .01:
        draw.rectangle((0, 0, W, H), fill=(14, 12, 40, int(110 * dark)))
    if 0 <= after < .05 or .1 <= after < .15:
        draw.rectangle((0, 0, W, H), fill=(255, 255, 255, 200))


def draw_impact(image, x, y, text: str, after: float, fill=(255, 226, 40)) -> None:
    """The impact word where a gag hits (DHAPP!, ZAAP!): huge bold letters with a thick black outline and a red
    shadow that punch in tilted, shake for a moment, then fade. It replaced the comic-book starburst (21 Dec
    2026)."""
    if not 0 <= after < .8:
        return
    grow = pop(after / .14)
    fade = 1 - max(0.0, after - .6) / .2
    if grow < .05 or fade <= 0:
        return
    font = _font(118)
    width = int(font.getlength(text)) + 70
    tile = Image.new("RGBA", (width + 30, 210), (0, 0, 0, 0))
    tile_draw = ImageDraw.Draw(tile)
    tile_draw.text((width / 2 + 26, 116), text, font=font, fill=(225, 40, 40), anchor="mm", stroke_width=12,
                   stroke_fill=OUTLINE)
    tile_draw.text((width / 2 + 8, 98), text, font=font, fill=fill, anchor="mm", stroke_width=12,
                   stroke_fill=OUTLINE)
    tile = tile.resize((max(1, int(tile.width * grow)), max(1, int(tile.height * grow))), Image.BILINEAR)
    shake = math.sin(after * 60) * 6 * max(0.0, 1 - after / .3)
    tile = tile.rotate(-8 + shake, resample=Image.BICUBIC, expand=True)
    if fade < 1:
        tile.putalpha(tile.getchannel("A").point(lambda v: int(v * fade)))
    image.paste(tile, (int(x - tile.width / 2), int(y - tile.height / 2)), tile)


def settle_pose(pose: dict, was: dict | None, k: float, t: float, entering: bool = False) -> None:
    """Right after a new line starts, a character carries on from where the last line left them instead of
    jumping: back to their spot (walking, or running if it is far), easing into the new lean and gesture. `was` is
    how they were drawn on the last frame of the line before; `k` how far the settle has gone (0 to 1)."""
    if not was or k >= 1:
        return
    if not entering:  # someone running or walking in brings themselves on
        gap = was["dx"] - pose["dx"]
        pose["dx"] = _lerp(was["dx"], pose["dx"], k)
        pose["dy"] = _lerp(was["dy"], pose["dy"], k)
        pose["lean"] = _lerp(was["lean"], pose["lean"], k)
        if abs(gap) > 80:
            pose.update(stride=max(pose["stride"], (1.0 if abs(gap) > 300 else .8) * min(1.0, (1 - k) * 3)),
                        phase=t * RUN_SPEED, facing=-1 if gap > 0 else 1)
    pose["was_gesture"], pose["settle"] = was["gesture"], min(1.0, t / .3)


def draw_scene(stage: Stage, scene: dict, scene_time: float, duration: float, talk: float, total_time: float,
               total: float, first: bool, previous: dict | None = None, last: bool = False,
               picture: Image.Image | None = None, handoff: dict | None = None,
               memo: dict | None = None) -> Image.Image:
    """One frame of a scene. `handoff` is what the last frame of the line before left in its `memo` (the camera,
    where everyone stood, the effects on them, the picture), so a new line glides on from the last one."""
    if scene["setting"] == "black":
        return draw_black(stage, scene, scene_time, duration, total_time, total)
    speaker = scene["speaker"]
    card_on = has_card(scene)
    heads = []
    shots = 1
    if isinstance(picture, (list, tuple)):
        # The main shot and its reaction close-up take turns at every hard cut (a card is read on the main shot)
        shots = len(picture)
        picture = picture[0 if card_on else int(scene_time / CUT_EVERY) % shots] if picture else None
    if picture is not None:
        # A Pixar-style 3D picture: the camera moves over it, and the reaction word pops next to the face
        world = picture.copy()
        if speaker != "narrator":
            heads.append(((W / 2, H * .30), scene["emotion"]))
    else:
        world = background(scene["setting"], stage.theme["name"]).copy()
    world_draw = ImageDraw.Draw(world, "RGBA")
    if picture is None and not stage.horror:
        animate_scenery(world_draw, scene["setting"], total_time)
    scale = stage.scale * (CARD_SCALE if card_on else 1)
    gag = "none" if stage.horror else gag_of(scene)
    beat = gag_beat(duration) if gag != "none" else None
    after = scene_time - beat if beat is not None else -99.0  # seconds since the gag fired
    victim_head = None
    poses = {key: acting_pose(stage, key, scene, scene_time, duration, talk, total_time, beat)
             for key in (stage.cast if picture is None else ())}
    # A new line in the same place carries on from the last one: the camera, positions and effects settle smoothly
    new_place = previous is not None and previous["setting"] != scene["setting"]
    carry = handoff if (handoff and picture is None and not new_place and scene_time < SETTLE_SECONDS) else {}
    settle = smooth(scene_time / SETTLE_SECONDS) if carry else 1.0
    left_over = 1 - settle  # how much of the last line's effects is still fading away
    for key, pose in poses.items():
        settle_pose(pose, carry.get("drawn", {}).get(key), settle, scene_time,
                    entering=key == speaker and scene["action"] in ENTRANCES)
    speaker_x = stage.home.get(speaker, W / 2) + (poses[speaker]["dx"] if speaker in poses else 0)
    # The speaker is drawn last, in front: a runner passes in front of the others, a pointing hand is never hidden
    in_front = [key for key in stage.cast if key != speaker] + [key for key in stage.cast if key == speaker]
    drawn, effects = {}, {}
    for key in (in_front if picture is None else ()):
        who = stage.looks[key]
        x = stage.home[key]
        acting = key == speaker
        hit = acting and gag != "none" and after >= 0  # this is the gag's victim, and the gag has fired
        pose = poses[key]
        emotion = pose["emotion"]
        dx, dy = pose["dx"], pose["dy"]
        breathe = math.sin(total_time * 2.4 + x) * 4
        bounce = -abs(math.sin(total_time * 9)) * 10 * talk if acting else 0
        if acting:
            look = pose["facing"]  # talks to the other character, not to a wall
        else:
            look = 1 if speaker_x > x + 20 else -1 if speaker_x < x - 20 else 0  # follows the speaker, even running
            if not pose["stride"]:  # (someone walking back to their spot keeps facing the way they walk)
                pose["facing"] = look or pose["facing"]
        blink = (total_time + x / 300) % 3.4 < .12
        mouth = talk if key == speaker else 0
        ground = GROUND + dy + breathe + bounce

        # Squash and stretch: breathing, talking, and the bigger actions
        squash = 1 + .012 * math.sin(total_time * 2.4 + x)
        if acting:
            squash += .035 * talk * math.sin(total_time * 18)
            if scene["action"] == "squash":
                squash -= .14 * math.sin(min(scene_time, .6) / .6 * math.pi)
            elif scene["action"] == "jump" and dy < -15:
                squash += .07
            if gag == "chappal" and after >= 0:  # smacked: squashed flat, wobbling, dazed
                emotion = "confused"
                squash -= .24 * math.exp(-after * 6)
                dx += math.sin(after * 38) * 24 * math.exp(-after * 3)
            elif gag == "launch" and after >= 0:  # blasted up and out of the frame
                emotion = "shocked"
                dy -= 1500 * after + 2800 * after * after
                ground = GROUND + dy
            elif gag == "dramatic_zoom" and after >= 0:
                emotion = "shocked"
            elif gag == "lightning" and after >= 0:
                if after < ZAP_SECONDS:  # the shock: stiff, juddering, flashing
                    emotion = "shocked"
                    dx += math.sin(after * 90) * 12
                    dy -= abs(math.sin(after * 70)) * 18
                    ground = GROUND + dy + breathe
                else:  # charred and dazed, sagging
                    emotion = "confused"
                    squash -= .07 * math.exp(-(after - ZAP_SECONDS) * 5)
            elif gag == "soul_out" and after >= 0:
                emotion, mouth = "shocked", .55  # frozen, mouth hanging open, while the soul floats out
        if gag != "none" and after >= 0:
            if acting:  # rubbing the head after the chappal, hands on the cheeks in horror, arms flailing in the air
                pose["gesture"] = {"chappal": "scratch", "dramatic_zoom": "cheeks", "launch": "hands_up",
                                   "lightning": "hands_up" if after < ZAP_SECONDS else "droop",
                                   "soul_out": "droop"}[gag]
            elif gag != "dramatic_zoom":
                emotion, pose["gesture"] = "laughing", "belly"  # the other one cracks up at the victim

        # A soft shadow that shrinks when the character jumps
        lift = min(1.0, max(0.0, -dy) / 90)
        spread = 150 * scale * (1 - .35 * lift)
        world_draw.ellipse((x + dx - spread, GROUND - 16, x + dx + spread, GROUND + 22),
                           fill=(0, 0, 0, int(80 * (1 - .4 * lift))))
        if pose["stride"] >= .9:  # running: dust and speed lines behind them
            draw_run_trail(world_draw, x + dx, pose["facing"] or 1, total_time)

        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        top = draw_person(layer, who, x + dx, ground, scale, emotion, mouth, look, blink,
                          scene["action"] if acting else "idle", total_time, pose)
        # The effects on this character: on the face (sunglasses, tears, sweat), and a gag's charred or ghostly
        # look; what the last line left on them fades away while they settle
        was = carry.get("effects", {}).get(key, {})
        state = {"shades": 0.0, "char": was.get("char", 0.0) * left_over, "pale": was.get("pale", 0.0) * left_over,
                 "soul": was.get("soul", 0.0) * left_over}
        face = pose.get("face")
        source = layer  # the character in full colour, for its soul
        if face and not stage.horror:
            if emotion == "smug":  # the sunglasses drop on (or stay on, when the last line was smug too)
                state["shades"] = 1.0 if was.get("shades", 0.0) > .97 else shades_drop(scene_time)
            else:  # they float back up and away
                state["shades"] = was.get("shades", 0.0) * left_over
            draw_face_fx(layer, face, emotion, scene_time, state["shades"])
            source = layer
            if hit and gag == "lightning":
                if after >= ZAP_SECONDS:
                    state["char"] = 1.0
                elif int(after * 15) % 2 == 0:
                    layer = _tint(layer, (255, 248, 160), .75)  # flashing with electricity
            elif hit and gag == "soul_out":
                state["pale"], state["soul"] = min(1.0, after / .25), soul_height(after)
            if state["char"] > .01:
                layer = _tint(layer, (40, 34, 42), .92 * state["char"])
                if state["char"] > .4:
                    _charred_face(layer, face, after if hit else scene_time)
            if state["pale"] > .01:
                layer = _tint(layer, (200, 212, 232), .55 * state["pale"])
                if state["pale"] > .5:
                    _blank_eyes(layer, face)
        lean = pose["lean"]
        if acting and gag == "launch" and after >= 0:
            layer = layer.rotate(after * 900, center=(x + dx, ground - 250 * scale), resample=Image.BILINEAR)
            lean = 0.0
        _place(world, layer, squash, lean, x + dx)
        if state["soul"] > 2:  # floating out of the body, or (on the next line) sinking back in
            draw_soul(world, source, top, state["soul"], total_time, 1.0 if hit else left_over, scale, hit)
        drawn[key] = {"dx": dx, "dy": dy, "lean": lean, "gesture": pose["gesture"]}
        effects[key] = state
        if abs(lean) > .5:  # the head leans with the body (the chappal and the reaction words find it there)
            a = math.radians(lean)
            ox, oy = top[0] - (x + dx), top[1] - ground
            top = (x + dx + ox * math.cos(a) - oy * math.sin(a), ground + ox * math.sin(a) + oy * math.cos(a))
        if acting:
            victim_head = top
            heads.append((top, emotion))
            if emotion in ("angry", "sad"):
                draw_effect(world, world_draw, emotion, top[0], top[1], scene_time)

    head = victim_head or stage.face(_focus_key(stage, speaker))
    home_x = speaker_x  # where the speaker really is (they may have run across the stage)
    if gag != "none":
        draw_gag_world(world, world_draw, gag, after, head, home_x, scale)
    zoom, cx, cy = camera(stage, scene, scene_time, duration, first, last, shots)
    if picture is None:
        moving = poses.get(speaker)
        if moving and victim_head:
            follow = min(1.0, abs(moving["dx"]) / 160)  # the camera follows a runner, easing in and out
            zoom, cx = _lerp(zoom, min(zoom, 1.12), follow), _lerp(cx, victim_head[0], .7 * follow)
        cx += math.sin(total_time * 1.3) * 7  # a gentle handheld drift: the frame is never frozen
        cy += math.cos(total_time * 1.1) * 5
    if gag == "dramatic_zoom" and after >= 0:
        k = pop(after / .2)  # crash zoom onto the horrified face
        zoom, cx, cy = _lerp(zoom, 2.15, k), _lerp(cx, head[0], min(1.0, k)), _lerp(cy, head[1] + 70, min(1.0, k))
    elif gag == "launch" and after >= 0:
        k = smooth(after / .3)  # pull out wide to watch them fly
        zoom, cx, cy = _lerp(zoom, 1.0, k), _lerp(cx, W / 2, k), _lerp(cy, H / 2, k)
    elif gag == "lightning" and after >= -.45:
        k = smooth((after + .45) / .6)  # push in on the liar as the storm gathers over them
        zoom, cx, cy = _lerp(zoom, max(zoom, 1.18), k), _lerp(cx, head[0], .5 * k), _lerp(cy, head[1] + 120, .5 * k)
    elif gag == "soul_out" and after >= 0:
        k = smooth(after / .9)  # ease back and tilt up to watch the soul float away
        zoom, cx, cy = _lerp(zoom, 1.06, k), _lerp(cx, head[0], .4 * k), _lerp(cy, head[1] - 150, .6 * k)
    if gag in ("chappal", "launch", "lightning") and 0 <= after < .4:
        cx += math.sin(after * 80) * 30 * (1 - after / .4)
        cy += math.cos(after * 65) * 22 * (1 - after / .4)
    if picture is not None:
        # The still picture pulses with the voice (a little push on every loud syllable) and sways slowly,
        # so the frame is never frozen
        zoom *= 1 + .022 * talk
        cx += math.sin(total_time * .9) * 10
        cy += math.cos(total_time * .7) * 8 - 6 * talk
    blur = 0.0
    if carry.get("camera"):
        # glide on from where the last line's camera ended, blurred by the speed of the move (a whip pan when it
        # swings across the room)
        was_zoom, was_x, was_y = carry["camera"]
        # half the distance moved on this frame, like a film camera's shutter: the move reads as motion while the
        # faces stay readable (the full distance smeared them for the first third of a second)
        blur = (.5 * abs(cx - was_x) * zoom * _smooth_speed(scene_time / SETTLE_SECONDS)
                / (SETTLE_SECONDS * config.FPS))
        zoom, cx, cy = _lerp(was_zoom, zoom, settle), _lerp(was_x, cx, settle), _lerp(was_y, cy, settle)
    used = (zoom, cx, cy)
    frame, (left, top_edge, zoom) = _apply_camera(world, zoom, cx, cy)
    image = frame.convert("RGB")
    if blur >= 6:
        image = _motion_blur(image, int(min(80, blur)))
    draw = ImageDraw.Draw(image, "RGBA")

    def on_screen(point):
        return (point[0] - left) * zoom, (point[1] - top_edge) * zoom

    if stage.horror:
        horror_grade(draw, scene, scene_time, total_time, picture is None)
        if first and total_time < TEASE_SECONDS and picture is not None:
            tease_grade(draw, total_time)
    # Big-moment effects, drawn on top of the moving camera (not while a card is being read). The comic reactions
    # and speed lines would kill the mood of a horror story, so it gets its own effects (horror_grade).
    tint = None
    if not card_on and not stage.horror:
        face = on_screen(stage.face(_focus_key(stage, speaker)))
        punchline = last and scene_time > duration - .9
        if (scene["emotion"] in ("shocked", "angry") and scene_time < .5) or punchline:
            # the lines rush in over two frames instead of popping on
            strength = (min(1.0, scene_time / .07) * (1 - scene_time / .5) if not punchline
                        else min(1.0, (scene_time - (duration - .9)) / .2))
            _speed_lines(draw, face[0], face[1], max(0.0, strength), int(total_time * 15))
        for spot, emotion in heads:
            if not (gag != "none" and after >= 0):
                sx, sy = on_screen(spot)
                draw_reaction(draw, sx, sy, emotion, scene_time, zoom * scale / 1.35)
        if gag == "dramatic_zoom" and after >= 0:
            tint = (150, 0, 20, int(85 * min(1.0, after / .15)))
            draw.rectangle((0, 0, W, H), fill=tint)
            sx, sy = on_screen(head)
            _speed_lines(draw, sx, sy, .9, int(total_time * 15))
        elif gag == "chappal":
            if 0 <= after < .08:
                draw.rectangle((0, 0, W, H), fill=(255, 255, 255, 170))
            sx, sy = on_screen(head)
            draw_impact(image, min(max(sx + 150, 330), W - 330), max(sy - 60, 520), "DHAPP!", after)
        elif gag == "launch":
            if 0 <= after < .08:
                draw.rectangle((0, 0, W, H), fill=(255, 240, 200, 190))
            sx, sy = on_screen((home_x, GROUND - 200))
            draw_impact(image, min(max(sx, 340), W - 340), min(sy, H - 700), "DHADAAM!", after)
            if .55 <= after < 1.1:  # the twinkle in the sky where they vanished
                k = math.sin((after - .55) / .55 * math.pi)
                draw.polygon(_star(min(max(sx, 200), W - 200), 340, 70 * k + 2, after * 6, 4, .3),
                             fill=(255, 255, 255))
        elif gag == "lightning":
            lightning_grade(draw, after)
            sx, sy = on_screen(head)
            draw_impact(image, min(max(sx + 170, 330), W - 330), max(sy - 40, 560), "ZAAP!", after, (255, 240, 70))
        if carry.get("tint"):  # the last line's red crash-zoom tint fades out instead of switching off
            color = carry["tint"]
            draw.rectangle((0, 0, W, H), fill=(*color[:3], int(color[3] * left_over)))
    # A change of place is a whip pan: the last shot rushes off and this one in, smeared by the speed
    if (new_place and handoff and handoff.get("view") is not None and picture is None
            and scene_time < WHIP_SECONDS):
        image = whip_pan(handoff["view"], image, scene_time / WHIP_SECONDS)
        draw = ImageDraw.Draw(image, "RGBA")
    if memo is not None:  # what the next line needs to carry on smoothly from this frame
        memo.update(camera=used, drawn=drawn, effects=effects, tint=tint)
        if scene_time > duration - .12:
            memo["view"] = image.copy()

    image.paste((12, 10, 20), (0, SHADE_TOP, W, H), _bottom_shade())
    # Speaker name chip slides in, in the character's own colour, then the karaoke caption
    if speaker in stage.looks:
        name, chip_color = stage.looks[speaker]["name"], tuple(stage.looks[speaker]["top"])
    else:
        name, chip_color = "Narrator", (60, 60, 70)
    font = bold(44)
    width = font.getlength(name) + 56
    slide = -(1 - ease(scene_time / .22)) * 340
    rrect(image, SAFE_LEFT + slide, CAPTION_Y - 120, width, 70, 35, chip_color)
    label(draw, SAFE_LEFT + slide + width / 2, CAPTION_Y - 85, name, font)
    draw_caption(image, draw, stage, screen_text(scene["caption"]), min(1, scene_time / max(.1, duration)))
    hooking = first and total_time < HOOK_SECONDS
    # Series chips: channel name, then this series and episode number (hidden while the hook words are up, so the
    # first second shows one face and one big line, not a wall of text)
    chip = bold(38)
    chip_width = chip.getlength(SERIES_NAME) + 48
    if not stage.horror:
        if not hooking and not has_card(scene) and scene["setting"] != "black":
            draw_headline(image, draw, stage)
    elif not hooking:
        rrect(image, SAFE_LEFT, 150, chip_width, 62, 31, (20, 18, 30), 200)
        label(draw, SAFE_LEFT + 24, 181, SERIES_NAME, chip, stage.accent, "lm")
    if stage.series_label and not hooking and stage.horror:
        small = bold(32)
        x2 = SAFE_LEFT + chip_width + 14
        rrect(image, x2, 156, small.getlength(stage.series_label) + 40, 50, 25, stage.accent)
        label(draw, x2 + 20, 181, stage.series_label, small, INK, "lm")
    draw_card(image, draw, stage, scene.get("card") or {}, scene_time, duration)
    if shows_sticker(scene, first):
        draw_sticker(image, stage, scene["sticker"], scene_time)
    # 2 to 4 huge hook words (the thumbnail's) slam in on frame one. The full title used to sit here as a 3-line
    # block for 2.5 s; YouTube already shows the title under every Short, so it only crowded the opening.
    if hooking:
        font, lines = hook_lines(stage.story)
        alpha = int(255 * min(1, (HOOK_SECONDS - total_time) / .3))
        top = 240 - (1 - ease(min(1.0, total_time / .12))) * 90  # snaps down into place almost at once
        height = len(lines) * font.size * 1.15 + 40
        rrect(image, SAFE_LEFT - 10, top, SAFE_RIGHT - SAFE_LEFT + 20, height, 30, (20, 18, 30), min(230, alpha))
        for number, line in enumerate(lines):
            label(draw, (SAFE_LEFT + SAFE_RIGHT) / 2, top + 20 + font.size * (.6 + number * 1.15), line, font,
                  stage.accent if number == 0 else WHITE)
    rrect(image, 0, 0, max(2, W * total_time / total), 8, 0, stage.accent)
    return image


HEADLINE_TOP, HEADLINE_HEIGHT = 128, 150
WAIT_LINE = "WAIT FOR THE END..."


def draw_headline(image, draw, stage: Stage) -> None:
    """The joke's headline stays at the top for the whole video, with a 'wait for the end' line under it. Studied
    21 Dec 2026: the Hindi cartoon Shorts with 1-10M views (RB toons-style dialogue comedy) all keep one hook line
    on screen from start to end, so a viewer who lands mid-video still gets the setup and waits for the punchline.
    It replaces the channel and series chips: YouTube already shows the channel name under every Short."""
    text = hook_words(stage.story)
    font = fit(text, SAFE_RIGHT - SAFE_LEFT - 60, 74, heavy, 40)
    rrect(image, SAFE_LEFT - 10, HEADLINE_TOP, SAFE_RIGHT - SAFE_LEFT + 20, HEADLINE_HEIGHT, 28, (20, 18, 30), 215)
    label(draw, (SAFE_LEFT + SAFE_RIGHT) / 2, HEADLINE_TOP + 52, text, font, stage.accent)
    label(draw, (SAFE_LEFT + SAFE_RIGHT) / 2, HEADLINE_TOP + 113, WAIT_LINE, bold(38))


SUBSCRIBE_RED = (230, 33, 23)


def outro_host(stage: Stage) -> str:
    """The main character: whoever speaks first on screen."""
    for scene in stage.story["scenes"]:
        if scene["speaker"] in stage.home:
            return scene["speaker"]
    return stage.cast[0]


def draw_outro(stage: Stage, t: float, duration: float, talk: float, total_time: float, total: float) -> Image.Image:
    """The closing card after the story: the main character waves and says thank you over a big red Subscribe
    button."""
    settings = [scene["setting"] for scene in stage.story["scenes"] if scene["setting"] != "black"]
    if stage.pictures:
        # 3D Shorts end on the main character's opening close-up, slowly zooming, under the thank-you
        picture = stage.pictures[min(stage.pictures)][0]
        world, _ = _apply_camera(picture,1.04 + .06 * ease(t / max(.1, duration)), W / 2, H * .45)
        world = world.convert("RGBA")
        world.paste((12, 10, 20), (0, 0, W, H), Image.new("L", (W, H), 110))
    else:
        world = (background(settings[-1], stage.theme["name"]).copy() if settings
                 else Image.new("RGBA", (W, H), (20, 18, 30, 255)))
        world.paste((12, 10, 20), (0, 0, W, H), Image.new("L", (W, H), 140))  # dim the scenery for the words
        host = outro_host(stage)
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        bounce = -abs(math.sin(total_time * 9)) * 10 * talk
        draw_person(layer, stage.looks[host], W / 2, GROUND - 40 + bounce, stage.scale * 1.05, "happy", talk, 0,
                    (total_time % 3.4) < .12, "wave", total_time)
        _place(world, layer, 1 + .03 * talk * math.sin(total_time * 18))
    image = world.convert("RGB")
    draw = ImageDraw.Draw(image, "RGBA")

    grow = pop(t / .3)
    font = heavy(int(min(110, 860 * 110 / max(1, heavy(110).getlength("THANK YOU!"))) * max(.3, grow)))
    rrect(image, SAFE_LEFT - 10, 230, SAFE_RIGHT - SAFE_LEFT + 20, 300, 34, (20, 18, 30), 225)
    label(draw, (SAFE_LEFT + SAFE_RIGHT) / 2, 320, "THANK YOU!", font, stage.accent)
    from .series import outro_line

    line = outro_line(stage.story)
    label(draw, (SAFE_LEFT + SAFE_RIGHT) / 2, 455, line, fit(line, SAFE_RIGHT - SAFE_LEFT - 40, 52, bold, 30))

    # The button pops in a moment later, then pulses like it is being tapped
    press = pop(max(0.0, t - .25) / .3)
    pulse = 1 + .05 * math.sin(max(0.0, t - .6) * 9) * (t > .6)
    width, height = 560 * press * pulse, 140 * press * pulse
    cx, cy = W / 2, CAPTION_Y + 60
    if press > .05:
        rrect(image, cx - width / 2, cy - height / 2, width, height, height / 2, SUBSCRIBE_RED)
        label(draw, cx, cy, "SUBSCRIBE", heavy(max(10, int(70 * press * pulse))))
    rrect(image, 0, 0, max(2, W * total_time / total), 8, 0, stage.accent)
    return image


# ---------- audio ----------

def make_music(seed: int, seconds: float, rate: int) -> np.ndarray:
    """A bouncy original plucked loop, different for each video, so there is no Content ID risk."""
    rng = random.Random(seed)
    root = rng.choice([196.0, 220.0, 246.94, 261.63])
    scale = [0, 2, 4, 7, 9, 12]
    beat = 60 / rng.choice([108, 116, 124])
    samples = int(seconds * rate)
    out = np.zeros(samples + rate, dtype=np.float32)
    pattern = [rng.choice(scale) for _ in range(8)]
    note_len = int(beat / 2 * rate)
    t = np.arange(note_len) / rate
    pluck_env = np.exp(-t * 9).astype(np.float32)
    bass_env = np.exp(-t * 5).astype(np.float32)
    # A light kick and hi-hat give the loop a modern, punchy groove
    kick_t = t[:min(note_len, int(.18 * rate))]
    kick = np.sin(math.tau * np.cumsum(50 + 110 * np.exp(-kick_t * 30)) / rate) * np.exp(-kick_t * 16)
    hat_t = t[:min(note_len, int(.05 * rate))]
    hat = np.random.default_rng(seed).uniform(-1, 1, len(hat_t)) * np.exp(-hat_t * 70)
    step = 0
    while step * note_len < samples:
        start = step * note_len
        freq = root * 2 ** (pattern[step % 8] / 12)
        out[start:start + note_len] += np.sin(math.tau * freq * t) * pluck_env * .5
        if step % 2 == 0:
            bass = root / 2 * 2 ** (([0, 0, 5, 7][(step // 8) % 4]) / 12)
            out[start:start + note_len] += np.sin(math.tau * bass * t) * bass_env * .6
            out[start:start + len(kick)] += kick * .7
        else:
            out[start:start + len(hat)] += hat * .18
        step += 1
    out = out[:samples]
    return out / max(1e-6, float(np.abs(out).max()))


# Creepy lullabies for the music box, as semitones above the key's root (minor key, with the eerie raised 7th).
# The first demo's plain low drone was "not real music" to the owner (14 Dec 2026): horror Shorts use a slow,
# slightly out-of-tune music-box melody over dark strings.
LULLABIES = (
    (19, 12, 15, 14, 19, 12, 15, 11, 20, 12, 15, 14, 19, 17, 15, 14),
    (12, 15, 19, 24, 23, 19, 15, 14, 12, 15, 19, 20, 19, 15, 14, 11),
    (24, 19, 15, 19, 23, 19, 14, 19, 24, 20, 17, 20, 19, 15, 11, 12),
)
# Dark chord progression, two bars each: i, VI, iv, V (for A minor: Am, F, Dm, E)
CHORDS = ((0, 3, 7), (-4, 0, 3), (5, 8, 12), (7, 11, 14))


def _music_box_note(freq: float, length: int, rate: int) -> np.ndarray:
    t = np.arange(length) / rate
    wobble = 1 + .003 * np.sin(math.tau * 5.5 * t)  # the old, slightly warped music box
    phase = math.tau * freq * np.cumsum(wobble) / rate
    tone = np.sin(phase) + .45 * np.sin(2 * phase) + .2 * np.sin(3.01 * phase) + .08 * np.sin(5.4 * phase)
    tone += .5 * np.sin(phase * 1.006)  # a second, detuned tine: the eerie beating sound
    return tone * np.exp(-t * 2.6) * np.minimum(1, t * 400)


def _string_chord(freqs, length: int, rate: int) -> np.ndarray:
    t = np.arange(length) / rate
    out = np.zeros(length)
    for freq in freqs:
        for detune in (.997, 1.0, 1.004):  # an ensemble of slightly out-of-tune strings
            phase = math.tau * freq * detune * t
            out += np.sin(phase) + .35 * np.sin(2 * phase) + .15 * np.sin(3 * phase)
    fade = np.minimum(1, t / 1.2) * np.minimum(1, (length / rate - t) / .6)  # slow swell in and out
    return out * fade * (.8 + .2 * np.sin(math.tau * 6 * t))  # a little tremolo


def make_horror_music(seed: int, seconds: float, rate: int) -> np.ndarray:
    """An original horror score for each video: a slow minor-key music-box lullaby with echoes, over dark string
    chords and a low drone. Composed in code, so there is no Content ID risk."""
    rng = random.Random(seed)
    samples = int(seconds * rate)
    out = np.zeros(samples + rate * 4)
    root = rng.choice([220.0, 207.65, 233.08, 196.0])  # A, G#, A# or G
    melody = rng.choice(LULLABIES)
    beat = 60 / rng.choice([66, 72, 76])
    step = int(beat / 2 * rate)  # eighth notes
    bar = step * 8
    # Music box: one bar of silence first so the opening line and the boom land on their own
    position, index = bar // 2, 0
    while position < samples:
        note = melody[index % len(melody)]
        if index % 16 != 15:  # a breath at the end of every phrase
            out[position:position + step * 3] += _music_box_note(root * 2 ** (note / 12), step * 3, rate)[
                :len(out[position:position + step * 3])] * .5
        position += step
        index += 1
    # Strings: the chord progression, two bars per chord, an octave below the melody
    position, index = 0, 0
    while position < samples:
        chord = CHORDS[index % len(CHORDS)]
        length = bar * 2
        part = _string_chord([root / 2 * 2 ** (n / 12) for n in chord], length, rate)
        out[position:position + length] += part[:len(out[position:position + length])] * .12
        position += length
        index += 1
    # Low drone on the root, slowly swelling
    t = np.arange(len(out)) / rate
    out += (np.sin(math.tau * root / 4 * t) + .5 * np.sin(math.tau * root / 4 * 1.005 * t)) * .35 * (
        .6 + .4 * np.sin(math.tau * t / 9) ** 2)
    # Echo, like a big empty house
    for delay, gain in ((.37, .35), (.74, .2), (1.11, .1)):
        shift = int(delay * rate)
        out[shift:] += out[:-shift] * gain
    out = out[:samples]
    return (out / max(1e-6, float(np.abs(out).max()))).astype(np.float32)


@lru_cache(maxsize=4)
def heartbeat(rate: int) -> np.ndarray:
    """Lub-dub: two low thumps."""
    t = np.arange(int(.12 * rate)) / rate
    thump = np.sin(math.tau * 52 * t) * np.exp(-t * 32)
    gap = np.zeros(int(.16 * rate))
    return np.concatenate([thump, gap, thump * .7]).astype(np.float32)


@lru_cache(maxsize=4)
def boom(rate: int) -> np.ndarray:
    """The scare hit: a deep boom under a short, harsh, dissonant screech."""
    t = np.arange(int(.9 * rate)) / rate
    low = np.sin(math.tau * np.cumsum(30 + 90 * np.exp(-t * 6)) / rate) * np.exp(-t * 3.5)
    screech = (np.sin(math.tau * 1480 * t) + np.sin(math.tau * 1567 * t)) * np.exp(-t * 9) * .25
    noise = np.random.default_rng(11).uniform(-1, 1, len(t)) * np.exp(-t * 25) * .4
    return ((low + screech + noise) * .8).astype(np.float32)


def chime(rate: int) -> np.ndarray:
    """A bright two-note 'ding' under the takeaway line."""
    parts = []
    for freq, length in ((880.0, .14), (1318.5, .5)):
        t = np.arange(int(length * rate)) / rate
        parts.append(np.sin(math.tau * freq * t) * np.exp(-t * 6) * .6)
    return np.concatenate(parts).astype(np.float32)


def boing(rate: int) -> np.ndarray:
    t = np.arange(int(.35 * rate)) / rate
    freq = 300 + 260 * np.sin(t * 40) * np.exp(-t * 6)
    return (np.sin(math.tau * np.cumsum(freq) / rate) * np.exp(-t * 7) * .5).astype(np.float32)


@lru_cache(maxsize=4)
def whoosh(rate: int) -> np.ndarray:
    """An airy swoosh for scene changes: noise whose brightness sweeps up and back down."""
    rng = np.random.default_rng(3)
    n = int(.32 * rate)
    noise = rng.uniform(-1, 1, n)
    brightness = .02 + .33 * np.sin(np.linspace(0, math.pi, n))
    out, level = np.empty(n), 0.0
    for i in range(n):
        level += brightness[i] * (noise[i] - level)
        out[i] = level
    out *= np.sin(np.linspace(0, math.pi, n)) ** 2
    return (out / max(1e-6, float(np.abs(out).max())) * .7).astype(np.float32)


def pop_sound(rate: int) -> np.ndarray:
    """A cartoon 'pop' for the reaction bubbles and info cards."""
    t = np.arange(int(.09 * rate)) / rate
    freq = 950 - 4500 * t
    return (np.sin(math.tau * np.cumsum(freq) / rate) * np.exp(-t * 30) * .7).astype(np.float32)


@lru_cache(maxsize=4)
def slam(rate: int) -> np.ndarray:
    """A punchy 'thump-click' for the hook words and each pop-up keyword slamming onto the screen."""
    t = np.arange(int(.24 * rate)) / rate
    body = np.sin(math.tau * np.cumsum(45 + 150 * np.exp(-t * 18)) / rate) * np.exp(-t * 13)
    click = np.random.default_rng(7).uniform(-1, 1, len(t)) * np.exp(-t * 140) * .55
    return ((body + click) * .85).astype(np.float32)


# Comedy "moments" (21 Dec 2026): the desi cartoon Shorts with millions of views punch their big beats with famous
# comic sounds. These are our own synthesized versions (no Content ID risk): a ba-dum-tss on the punchline, a
# record scratch when the story suddenly turns, a sad "wah wah waaah" when someone fails, a bell on Subscribe.

def _drum(freq: float, seconds: float, rate: int, drop: float = 1.6) -> np.ndarray:
    t = np.arange(int(seconds * rate)) / rate
    pitch = freq * (1 + drop * np.exp(-t * 40))
    return np.sin(math.tau * np.cumsum(pitch) / rate) * np.exp(-t * 14)


@lru_cache(maxsize=4)
def rimshot(rate: int) -> np.ndarray:
    """Ba-dum-tss: two tom hits and a splashy cymbal."""
    out = np.zeros(int(1.1 * rate))
    for at, freq in ((0.0, 190.0), (.16, 130.0)):
        hit = _drum(freq, .3, rate)
        out[int(at * rate):int(at * rate) + len(hit)] += hit * .8
    t = np.arange(int(.8 * rate)) / rate
    rng = np.random.default_rng(5)
    noise = rng.uniform(-1, 1, len(t))
    hiss = noise - np.concatenate([[0], noise[:-1]])  # brighter, like metal
    cymbal = hiss * np.exp(-t * 5) * .45
    start = int(.32 * rate)
    out[start:start + len(cymbal)] += cymbal[:len(out) - start]
    return (out / max(1e-6, float(np.abs(out).max())) * .9).astype(np.float32)


@lru_cache(maxsize=4)
def record_scratch(rate: int) -> np.ndarray:
    """The 'wait, what?' scratch: gritty noise swept down then up in pitch."""
    t = np.arange(int(.45 * rate)) / rate
    rng = np.random.default_rng(9)
    grit = rng.uniform(-1, 1, len(t))
    sweep = 220 + 900 * np.abs(np.sin(t * math.pi / .45 * 1.5))
    tone = np.sign(np.sin(math.tau * np.cumsum(sweep) / rate))
    out = (tone * .5 + grit * .5) * np.minimum(1, t * 60) * np.exp(-t * 3)
    return (out * .6).astype(np.float32)


@lru_cache(maxsize=4)
def sad_trombone(rate: int) -> np.ndarray:
    """Wah, wah, wah, waaah: four falling brassy notes, the last one long and wobbling."""
    parts = []
    for freq, length in ((293.7, .26), (277.2, .26), (261.6, .26), (246.9, .85)):
        t = np.arange(int(length * rate)) / rate
        wobble = 1 + (.025 * np.sin(math.tau * 6 * t) * (t > .2) if length > .5 else 0)
        phase = math.tau * np.cumsum(freq * wobble) / rate
        brass = sum(np.sin(phase * k) / k for k in (1, 2, 3, 4, 5))  # buzzy harmonics like a trombone
        envelope = np.minimum(1, t * 25) * np.minimum(1, (length - t) * 12)
        parts.append(brass * envelope * .45)
    return np.concatenate(parts).astype(np.float32)


@lru_cache(maxsize=4)
def bell(rate: int) -> np.ndarray:
    """A bright notification 'ding' for the Subscribe button and its bell."""
    t = np.arange(int(1.0 * rate)) / rate
    out = sum(np.sin(math.tau * f * t) * g for f, g in ((1568.0, 1), (3136.0, .4), (4186.0, .25)))
    return (out * np.exp(-t * 5) * .5).astype(np.float32)


@lru_cache(maxsize=4)
def whistle_in(rate: int) -> np.ndarray:
    """A falling cartoon whistle while something flies in."""
    t = np.arange(int(GAG_FLIGHT * rate)) / rate
    freq = 2400 - 1300 * t / GAG_FLIGHT + 40 * np.sin(math.tau * 9 * t)
    return (np.sin(math.tau * np.cumsum(freq) / rate) * np.minimum(1, t * 20) * .45).astype(np.float32)


@lru_cache(maxsize=4)
def thwack(rate: int) -> np.ndarray:
    """DHAPP!: a slap crack on a hollow knock."""
    t = np.arange(int(.35 * rate)) / rate
    crack = np.random.default_rng(13).uniform(-1, 1, len(t)) * np.exp(-t * 55)
    knock = _drum(330, .35, rate, drop=2.2)
    return ((crack * .8 + knock) / 1.6).astype(np.float32)


@lru_cache(maxsize=4)
def dizzy_birds(rate: int) -> np.ndarray:
    """Tweet-tweet: little chirps circling a dazed head."""
    out = np.zeros(int(1.0 * rate))
    for number in range(4):
        t = np.arange(int(.09 * rate)) / rate
        chirp = np.sin(math.tau * np.cumsum(2600 + 9000 * t) / rate) * np.sin(math.pi * t / .09)
        at = int(number * .22 * rate)
        out[at:at + len(chirp)] += chirp * .35
    return out.astype(np.float32)


@lru_cache(maxsize=4)
def dun_dun_dun(rate: int) -> np.ndarray:
    """Dun, dun, DUNNN: three dramatic brass stabs, the last long, over a timpani boom."""
    parts = []
    for freq, length in ((392.0, .2), (369.99, .2), (311.13, 1.0)):
        t = np.arange(int(length * rate)) / rate
        tremolo = 1 + (.06 * np.sin(math.tau * 7 * t) if length > .5 else 0)
        phase = math.tau * np.cumsum(freq * tremolo) / rate
        brass = sum(np.sin(phase * k) / k for k in (1, 2, 3, 4, 5, 6))
        envelope = np.minimum(1, t * 40) * np.minimum(1, (length - t) * 10)
        parts.append(brass * envelope * .42)
    out = np.concatenate(parts)
    timpani = _drum(70, 1.0, rate, drop=.6) * .9
    start = int(.4 * rate)
    out[start:start + len(timpani)] += timpani[:len(out) - start]
    return out.astype(np.float32)


@lru_cache(maxsize=4)
def blast_off(rate: int) -> np.ndarray:
    """KA-BOOM, a rising whistle into the sky, and a 'ting' where the character vanishes."""
    out = np.zeros(int(1.3 * rate))
    t = np.arange(int(.7 * rate)) / rate
    rumble = np.random.default_rng(17).uniform(-1, 1, len(t))
    for i in range(1, len(rumble)):
        rumble[i] = rumble[i - 1] + .08 * (rumble[i] - rumble[i - 1])  # dark, low noise
    boom_part = (rumble / max(1e-6, float(np.abs(rumble).max())) + np.sin(math.tau * np.cumsum(
        40 + 120 * np.exp(-t * 8)) / rate)) * np.exp(-t * 5) * .7
    out[:len(boom_part)] += boom_part
    t = np.arange(int(.6 * rate)) / rate
    rise = np.sin(math.tau * np.cumsum(700 + 2600 * t / .6) / rate) * np.sin(math.pi * t / .6) * .3
    at = int(.08 * rate)
    out[at:at + len(rise)] += rise
    ting = bell(rate)[:int(.5 * rate)] * .8
    at = int(.75 * rate)
    out[at:at + len(ting)] += ting[:len(out) - at]
    return out.astype(np.float32)


@lru_cache(maxsize=4)
def shades_whoosh(rate: int) -> np.ndarray:
    """The smug sunglasses coming down: a falling 'vwoom', a deep thump as they land on the nose (0.35 s in) and
    a sparkle."""
    out = np.zeros(int(.95 * rate))
    t = np.arange(int(.35 * rate)) / rate
    sweep = np.sin(math.tau * np.cumsum(900 - 720 * t / .35) / rate) * np.minimum(1, t * 30) * .3
    out[:len(sweep)] += sweep
    thump = _drum(55, .45, rate, drop=1.2) * .9
    at = int(.35 * rate)
    out[at:at + len(thump)] += thump[:len(out) - at]
    ting = bell(rate)[:int(.4 * rate)] * .5
    at = int(.5 * rate)
    out[at:at + len(ting)] += ting[:len(out) - at]
    return out.astype(np.float32)


@lru_cache(maxsize=4)
def zap(rate: int) -> np.ndarray:
    """ZAAP!: the crack of the strike and a buzzing electric shock."""
    t = np.arange(int(.5 * rate)) / rate
    crack = np.random.default_rng(31).uniform(-1, 1, len(t)) * np.exp(-t * 30)
    saw = 2 * ((110 * t) % 1.0) - 1
    buzz = saw * (.6 + .4 * np.sign(np.sin(math.tau * 31 * t))) * np.exp(-t * 2.5)
    return ((crack * .8 + buzz * .55) * .8).astype(np.float32)


@lru_cache(maxsize=4)
def thunder(rate: int) -> np.ndarray:
    """A low, rolling thunder rumble."""
    n = int(1.3 * rate)
    noise = np.random.default_rng(37).uniform(-1, 1, n)
    out, level = np.empty(n), 0.0
    for i in range(n):
        level += .02 * (noise[i] - level)
        out[i] = level
    t = np.arange(n) / rate
    out = out / max(1e-6, float(np.abs(out).max())) * np.minimum(1, t * 8) * np.exp(-t * 2.2)
    return (out * .9).astype(np.float32)


@lru_cache(maxsize=4)
def soul_rise(rate: int) -> np.ndarray:
    """The soul floating out of the body: a ghostly 'wooo' sliding up with a wobble, and a rising shimmer."""
    t = np.arange(int(1.15 * rate)) / rate
    freq = 320 + 520 * (t / 1.15) ** 1.5 + 14 * np.sin(math.tau * 6 * t)
    phase = math.tau * np.cumsum(freq) / rate
    voice = np.sin(phase) + .35 * np.sin(2 * phase) + .15 * np.sin(3 * phase)
    out = voice * np.minimum(1, t * 6) * np.minimum(1, (1.15 - t) * 5) * .32
    for k, note in enumerate((1046.5, 1318.5, 1568.0, 2093.0)):
        at = int((.15 + k * .12) * rate)
        tt = np.arange(int(.35 * rate)) / rate
        out[at:at + len(tt)] += np.sin(math.tau * note * tt) * np.exp(-tt * 9) * .18
    return out.astype(np.float32)


def gag_of(scene: dict) -> str:
    gag = scene.get("gag", "none")
    return gag if gag in config.GAGS and gag != "none" and scene.get("setting") != "black" else "none"


def gag_beat(duration: float) -> float:
    """When a scene's gag fires: right after its line, in the extra hold time made for it."""
    return max(0.0, duration - GAP_SECONDS - GAG_HOLD)


@lru_cache(maxsize=4)
def footstep(rate: int) -> np.ndarray:
    """One quick cartoon footstep: a tap on a soft thump."""
    t = np.arange(int(.07 * rate)) / rate
    tap = np.random.default_rng(19).uniform(-1, 1, len(t)) * np.exp(-t * 110) * .5
    thump = np.sin(math.tau * 140 * t) * np.exp(-t * 60) * .7
    return ((tap + thump) * .6).astype(np.float32)


@lru_cache(maxsize=4)
def skid(rate: int) -> np.ndarray:
    """Screeching to a stop."""
    t = np.arange(int(.4 * rate)) / rate
    noise = np.random.default_rng(23).uniform(-1, 1, len(t)) * .35
    squeal = np.sign(np.sin(math.tau * np.cumsum(900 - 500 * t / .4) / rate)) * .25
    return ((noise + squeal) * np.exp(-t * 4) * np.minimum(1, t * 50)).astype(np.float32)


@lru_cache(maxsize=8)
def dhol_hit(rate: int, low: bool) -> np.ndarray:
    """A dhol stroke: the deep 'dha' or the sharp 'na'."""
    if low:
        return (_drum(80, .35, rate, drop=.9) * .75).astype(np.float32)
    t = np.arange(int(.16 * rate)) / rate
    slap = np.random.default_rng(29).uniform(-1, 1, len(t)) * np.exp(-t * 70) * .4
    return (_drum(240, .16, rate, drop=.5) * .6 + slap).astype(np.float32)


DHOL = "B.HB.HBH"  # a bhangra beat, one step every 0.2 s: B the deep stroke, H the sharp one, . a rest


def action_sounds(scene: dict, start: float, duration: float, rate: int) -> list[tuple[float, np.ndarray]]:
    """Sounds for the body moves: footsteps while running (with a skid or a whoosh) and a dhol beat under a
    dance."""
    action, cues = scene["action"], []
    stop = gag_beat(duration) if gag_of(scene) != "none" else duration
    if action in RUNS:
        if action == "run_in":
            window = 0.0, .7
        elif action == "run_away":
            window = max(.4, duration - .8), duration
        else:
            window = 0.0, min(duration - .1, stop)
        at = window[0]
        while at < window[1]:
            cues.append((start + at, footstep(rate)))
            at += math.pi / RUN_SPEED
        if action == "run_in":
            cues.append((start + .66, skid(rate)))
        elif action == "run_away":
            cues.append((start + window[0], whoosh(rate)))
    elif action == "dance":
        for step in range(int((duration - .1) / .2) + 1):
            stroke = DHOL[step % len(DHOL)]
            if stroke != ".":
                cues.append((start + step * .2, dhol_hit(rate, stroke == "B")))
    return cues


def gag_sounds(gag: str, at: float, rate: int) -> list[tuple[float, np.ndarray]]:
    if gag == "chappal":
        return [(at - GAG_FLIGHT, whistle_in(rate)), (at, thwack(rate) * 1.8), (at + .1, boing(rate)),
                (at + .35, dizzy_birds(rate))]
    if gag == "dramatic_zoom":
        return [(at, dun_dun_dun(rate) * 1.5)]
    if gag == "launch":
        return [(at, blast_off(rate) * 1.6)]
    if gag == "lightning":  # a rumble as the cloud gathers, then the crack and the buzz of the shock
        return [(at - .4, thunder(rate) * .6), (at, zap(rate) * 1.7), (at + .05, thunder(rate))]
    if gag == "soul_out":
        return [(at, soul_rise(rate) * 1.5)]
    return []


def echo_tail(clip: np.ndarray, rate: int, seconds: float = .45) -> np.ndarray:
    """The dramatic meme echo on a shocked line: its last word repeats twice, quieter each time ('...gaya! gaya..
    gaya.'). Returned as a separate sound that starts where the clip ends."""
    voiced = np.flatnonzero(np.abs(clip) > max(1e-4, float(np.abs(clip).max()) * .08))
    if len(voiced) == 0:
        return np.zeros(0, dtype=np.float32)
    end = int(voiced[-1]) + 1
    word = clip[max(0, end - int(seconds * rate)):end].copy()
    fade = min(len(word), int(.03 * rate))
    if fade:
        word[:fade] *= np.linspace(0, 1, fade)
    tail = np.zeros(int(len(word) * 2.2), dtype=np.float32)
    for number, gain in enumerate((.5, .25)):
        at = int(number * len(word) * 1.05)
        tail[at:at + len(word)] += word[:len(tail) - at] * gain
    return tail


def shock_scene(story: dict) -> int | None:
    """The first big shock after the opening (not the punchline): it gets the record scratch and the voice echo."""
    if story.get("pillar") in config.HORROR_PILLARS:
        return None
    scenes = story["scenes"]
    return next((i for i, s in enumerate(scenes)
                 if 0 < i < len(scenes) - 1 and s["emotion"] in ("shocked", "angry")
                 and s["setting"] != "black" and gag_of(s) == "none"), None)  # a gag brings its own sound


def comedy_moments(story: dict, starts, durations, rate: int) -> list[tuple[float, np.ndarray]]:
    """At most one of each comic sound, on the beats that matter: the scratch on the first big shock after the
    opening and the trombone on the first sad or facepalm moment (the rimshot on the punchline is in sound_cues)."""
    scenes, moments = story["scenes"], []
    shock = shock_scene(story)
    if shock is not None:
        moments.append((starts[shock] - .05, record_scratch(rate)))
    fail = next((i for i, s in enumerate(scenes)
                 if 0 < i and i != shock and (s["emotion"] == "sad" or s["action"] == "facepalm")), None)
    if fail is not None:
        moments.append((starts[fail] + durations[fail] - .25, sad_trombone(rate) * .6))
    return moments


def sound_cues(story: dict, starts, durations, rate: int) -> list[tuple[float, np.ndarray]]:
    """Every sound effect and when it plays. A study of a fast fact Short (Dec 2026) found a sound hit about every
    1.8 s and never a quiet moment; ours had 3 to 6 quiet hits in 30 s. Now: a slam for the hook and each pop-up
    keyword, a soft swish on every camera cut, a pop for reactions and cards, a boing for jumps, a whoosh between
    places and a chime on the last line."""
    # The horror series swaps the comic sounds: a boom with a screech on the scares and the twist, low thumps for
    # the stickers and reactions, and no boings (a horror comedy keeps its boings for the funny half)
    scary = story.get("pillar") in config.HORROR_PILLARS
    effects, previous = [(0.0, boom(rate) if scary else slam(rate))], None  # the hook words hit on frame one
    soft_swish = whoosh(rate) * .45
    for index, (scene, start) in enumerate(zip(story["scenes"], starts)):
        duration = durations[index]
        if scene["action"] in ("jump", "squash") and story.get("pillar") != "horror":
            effects.append((start, boing(rate)))
        if previous is not None and previous["setting"] != scene["setting"]:
            effects.append((start - .12, whoosh(rate)))
        if scene["emotion"] in (*STRONG, "confused") or has_card(scene):
            reaction = (boom(rate) if scene["emotion"] == "shocked" else slam(rate)) if scary else pop_sound(rate)
            effects.append((start + .05, reaction))
        if shows_sticker(scene, index == 0):
            effects.append((start + .02, slam(rate)))
        if not scary:
            effects.extend(gag_sounds(gag_of(scene), start + gag_beat(duration), rate))
            effects.extend(action_sounds(scene, start, duration, rate))
            if scene["emotion"] == "smug" and scene["setting"] != "black":
                effects.append((start + .1, shades_whoosh(rate)))  # the sunglasses drop onto a smug face
            if previous is not None and gag_of(previous) == "soul_out":
                effects.append((start + .3, pop_sound(rate)))  # the soul pops back into the body
        if has_card(scene):
            # each later row of an info card pops in with its own sound
            for row in card_rows(scene["card"], duration)[1:]:
                effects.append((start + row["reveal"], pop_sound(rate) * .7))
        elif scene["setting"] != "black":
            cut = CUT_EVERY
            while cut < duration - .35:
                effects.append((start + cut - .06, soft_swish))
                cut += CUT_EVERY
        previous = scene
    last = len(story["scenes"]) - 1  # the thank-you line, when there is one, comes after this
    if scary:
        effects.append((starts[last] + .05, boom(rate)))  # the twist line opens on a boom
    else:
        # the punchline lands, then ba-dum-tss (unless a slapstick gag is the punchline: it has its own sounds)
        if gag_of(story["scenes"][last]) == "none":
            effects.append((starts[last] + max(.3, durations[last] - .3), rimshot(rate)))
        effects.extend(comedy_moments(story, starts, durations, rate))
    # Never more than about 2 s without a sound hit before the quiet black ending: fill longer gaps with a swish
    ending = starts[last] if story["scenes"][last]["setting"] == "black" else starts[last] + durations[last]
    times = sorted({0.0, *(at for at, _ in effects if at < ending), float(ending)})
    for before, after in zip(times, times[1:]):
        if after - before > 2.2:
            count = int((after - before) // 1.8)
            for step in range(1, count + 1):
                effects.append((before + (after - before) * step / (count + 1), soft_swish))
    return effects


def mix_audio(clips: list[np.ndarray], story: dict, seed: int, rate: int):
    gap = np.zeros(int(GAP_SECONDS * rate), dtype=np.float32)
    parts, durations = [], []
    shock = shock_scene(story)
    for index, clip in enumerate(clips):
        # The big shocked line gets the dramatic meme echo, with room made for it before the next line
        tail = echo_tail(clip, rate) if index == shock else np.zeros(0, dtype=np.float32)
        if index < len(story["scenes"]) and gag_of(story["scenes"][index]) != "none":
            tail = np.zeros(int(GAG_HOLD * rate), dtype=np.float32)  # time for the slapstick after the line
        parts.extend((clip, tail, gap))
        durations.append((len(clip) + len(tail) + len(gap)) / rate)
    speech = np.concatenate(parts)
    scary = story.get("pillar") in config.HORROR_PILLARS
    music = (make_horror_music if scary else make_music)(seed, len(speech) / rate, rate)
    # The music is built from a rounded duration and can be a sample short or long: match the speech exactly
    music = np.pad(music[:len(speech)], (0, max(0, len(speech) - len(music))))
    has_speech = np.max(np.abs(speech)) > 1e-4
    # A fuller music bed (it was 5%, so the gaps between lines felt empty); the voice stays clearly on top. The
    # low horror drone needs a little more level to be felt on phone speakers.
    level = (.16 if has_speech else .22) if scary else (.1 if has_speech else .14)
    mixed = speech * .9 + music * level
    starts = np.cumsum([0] + durations[:-1])
    effects = sound_cues(story, starts, durations, rate)
    if len(clips) > len(story["scenes"]):
        effects.append((starts[-1] + .05, pop_sound(rate)))  # the Subscribe button popping in
        if not scary:
            effects.append((starts[-1] + .3, bell(rate)))  # ...and its bell ringing
    for start, sound in effects:
        at = max(0, int(start * rate))
        end = min(len(mixed), at + len(sound))
        mixed[at:end] += sound[:end - at] * .4
    # A soft limiter instead of a hard clip: the louder effects can land on a loud word without crackling
    mixed = np.tanh(mixed * 1.05).astype(np.float32)
    fade = min(len(mixed), int(.2 * rate))
    mixed[-fade:] *= np.linspace(1, 0, fade)
    return (mixed * 32767).astype(np.int16), durations


def mouth_track(clip: np.ndarray, rate: int, frames: int) -> np.ndarray:
    """How open the mouth is on each frame, from the loudness of the speech."""
    if len(clip) == 0 or float(np.abs(clip).max()) < 1e-4:
        return np.clip(np.abs(np.sin(np.arange(frames) * 1.3)) * 1.2, 0, 1) * (np.arange(frames) % 9 < 7)
    step = rate / config.FPS
    levels = np.array([np.sqrt(np.mean(clip[int(i * step):int((i + 1) * step)] ** 2) or 0) if int(i * step) < len(clip)
                       else 0 for i in range(frames)])
    peak = max(1e-6, float(np.percentile(levels, 90)))
    return np.clip(levels / peak, 0, 1)


def render(story: dict, clips: list[np.ndarray], out_path: Path, rate: int = config.TTS_SAMPLE_RATE,
           pictures: dict | None = None) -> float:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    seed = int(hashlib.sha256(story["topic"].encode("utf-8")).hexdigest(), 16) % 2**32
    audio, durations = mix_audio(clips, story, seed, rate)
    total = len(audio) / rate
    if not config.MIN_SECONDS <= total <= config.MAX_SECONDS:
        raise ValueError(f"Video is {total:.1f}s; must be {config.MIN_SECONDS} to {config.MAX_SECONDS}s")

    wav_path = out_path.with_suffix(".wav")
    with wave.open(str(wav_path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(audio.tobytes())

    ffmpeg = subprocess.Popen([
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(config.FPS), "-i", "-",
        "-i", str(wav_path),
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(out_path),
    ], stdin=subprocess.PIPE)

    stage = Stage(story, pictures)
    starts = list(np.cumsum([0] + durations[:-1]))
    tracks = [mouth_track(clip, rate, int(d * config.FPS) + 2) for clip, d in zip(clips, durations)]
    frames = int(total * config.FPS)
    index = 0
    # Each scene's last frame hands its camera, positions, effects and picture to the next scene (`memo` becomes
    # the next `handoff`), so lines flow into each other instead of cutting
    shown, handoff, memo, story_frame = -1, None, {}, None
    try:
        for frame in range(frames):
            now = frame / config.FPS
            while index < len(durations) - 1 and now >= starts[index + 1]:
                index += 1
            if index != shown:
                handoff, memo, shown = memo or None, {}, index
            local = now - starts[index]
            track = tracks[index]
            talk = float(track[min(len(track) - 1, int(local * config.FPS))])
            scenes = story["scenes"]
            if index >= len(scenes):  # the thank-you-and-subscribe line after the story
                image = draw_outro(stage, local, durations[index], talk, now, total)
                if story_frame is not None and local < OUTRO_BLEND:
                    image = Image.blend(story_frame, image, smooth(local / OUTRO_BLEND))
                ffmpeg.stdin.write(image.tobytes())
                continue
            tease = tease_picture(stage, index, now)
            image = draw_scene(stage, scenes[index], local, durations[index], talk, now, total, index == 0,
                               scenes[index - 1] if index else None, index == len(scenes) - 1,
                               stage.pictures.get(index) if tease is None else tease, handoff, memo)
            story_frame = image
            ffmpeg.stdin.write(image.tobytes())
    finally:
        ffmpeg.stdin.close()
    if ffmpeg.wait() != 0:
        raise RuntimeError("ffmpeg failed to encode the video")
    wav_path.unlink(missing_ok=True)
    return total
