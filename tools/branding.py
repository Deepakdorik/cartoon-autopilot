"""Paints the horror channel picture and banner for Bhootiya Dhamaka with the free Cloudflare image models.
Never uploads anything to YouTube: the owner (or Claude, with the owner's go-ahead) puts them up in Studio.

Writes to branding/:
  avatar-1.png .. avatar-3.png  800x800 channel pictures (YouTube shows them as a circle)
  banner-1.jpg, banner-2.jpg    2560x1440 banners; the title sits inside the 1546x423 middle area every device shows
The account id and token are never printed."""
import io
import os
import re
import sys
from pathlib import Path

import requests
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from autopilot import art, config, drawing  # noqa: E402

OUT = Path("branding")
MODELS = ("@cf/black-forest-labs/flux-2-klein-4b", "@cf/black-forest-labs/flux-2-klein-9b",
          "@cf/black-forest-labs/flux-1-schnell")
LOOK = ("dark atmospheric 2D digital illustration, Indian horror comic art style, hand-painted look with clean ink "
        "outlines, cold blue-green moonlight, deep black shadows, thin mist, eerie and cinematic. Spooky, not gory: no "
        "blood, no injuries, no red marks on faces. No text, no letters, no logos, no watermark.")
AVATARS = (
    "Centered close-up portrait of a pale Indian chudail ghost woman with long messy black hair and glowing white "
    "eyes, peeking out from darkness, a full moon behind her head, simple bold shapes that read clearly at small size.",
    "A spooky old haveli with one glowing window under a huge full moon, a lonely banyan tree with hanging roots, "
    "bats in the sky, simple bold centered composition that reads clearly at small size.",
    "Close-up of a pair of glowing eyes and long black hair in a dark doorway, an oil lamp flickering below, "
    "centered, bold simple composition that reads clearly at small size.",
)
BANNERS = (
    "Wide panoramic night scene of an Indian village: an old haunted haveli on the left, a giant banyan tree with "
    "hanging roots on the right, a pale ghost woman in a white saree standing far away on an empty dirt road in the "
    "middle, a huge full moon, fog over the ground, dark empty sky in the centre.",
    "Wide panoramic view of an empty small-town Indian railway platform at 2 AM, one dim lamp, fog over the tracks, "
    "a ghostly silhouette at the far end of the platform, a full moon, dark open sky in the centre.",
)
RED = (232, 36, 48)
WHITE = (255, 255, 255)


def clean(text: str) -> str:
    text = text.replace(os.environ.get("CLOUDFLARE_ACCOUNT_ID", "~"), "[account]")
    return re.sub(r"[0-9a-f]{32}", "[id]", text)[:300]


def paint(prompt: str, width: int, height: int, seed: int) -> Image.Image:
    url = art.API.format(account=os.environ["CLOUDFLARE_ACCOUNT_ID"], model="{model}")
    headers = {"Authorization": f"Bearer {os.environ['CLOUDFLARE_API_TOKEN']}"}
    errors = []
    for model in MODELS:
        try:
            if "flux-2" in model:
                fields = {"prompt": prompt, "width": str(width), "height": str(height), "seed": str(seed)}
                response = requests.post(url.format(model=model), headers=headers, timeout=180,
                                         files={k: (None, v) for k, v in fields.items()})
            else:
                response = requests.post(url.format(model=model), headers=headers, timeout=180,
                                         json={"prompt": prompt, "steps": 8})
            if response.status_code >= 400:
                raise RuntimeError(f"{response.status_code}: {response.text}")
            if response.headers.get("content-type", "").startswith("image/"):
                raw = response.content
            else:
                import base64

                data = response.json()
                raw = base64.b64decode((data.get("result") or {}).get("image") or data.get("image") or "")
            image = Image.open(io.BytesIO(raw)).convert("RGB")
            print(f"painted with {model.split('/')[-1]} at {image.width}x{image.height}")
            return image
        except Exception as error:  # noqa: BLE001
            errors.append(f"{model.split('/')[-1]}: {clean(str(error))}")
    raise RuntimeError(" | ".join(errors))


def fill(image: Image.Image, width: int, height: int) -> Image.Image:
    scale = max(width / image.width, height / image.height)
    image = image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)
    left, top = (image.width - width) // 2, (image.height - height) // 2
    return image.crop((left, top, left + width, top + height))


def outlined(draw, xy, text, font, colour, stroke):
    draw.text(xy, text, font=font, fill=colour, stroke_width=stroke, stroke_fill=(0, 0, 0), anchor="mm")


def fit(text: str, max_width: int, start: int, maker):
    size = start
    while size > 20 and maker(size).getlength(text) > max_width:
        size -= 4
    return maker(size)


def avatar(picture: Image.Image) -> Image.Image:
    image = fill(picture, 800, 800)
    image = ImageEnhance.Contrast(image).enhance(1.15)
    draw = ImageDraw.Draw(image)
    draw.ellipse((14, 14, 786, 786), outline=RED, width=16)  # a red ring shows on the round crop
    return image


def banner(picture: Image.Image) -> Image.Image:
    image = fill(picture, 2560, 1440)
    image = ImageEnhance.Brightness(image).enhance(.9)
    # darken the middle strip so the title reads on every device
    shade = Image.new("L", image.size, 0)
    ImageDraw.Draw(shade).rectangle((0, 470, 2560, 970), fill=150)
    shade = shade.filter(ImageFilter.GaussianBlur(70))
    image = Image.composite(Image.new("RGB", image.size, (0, 0, 0)), image, shade)
    draw = ImageDraw.Draw(image)
    title = fit("BHOOTIYA DHAMAKA", 1480, 210, drawing.heavy)
    outlined(draw, (1280, 655), "BHOOTIYA DHAMAKA", title, RED, 10)
    line = fit("Har roz nayi bhootiya kahani  •  Hindi Horror Shorts", 1300, 70, drawing.bold)
    outlined(draw, (1280, 800), "Har roz nayi bhootiya kahani  •  Hindi Horror Shorts", line, WHITE, 5)
    small = drawing.bold(52)
    outlined(draw, (1280, 885), "Subscribe karo... agar himmat hai!", small, (255, 214, 92), 4)
    return image


def main() -> int:
    OUT.mkdir(exist_ok=True)
    failures = 0
    for number, prompt in enumerate(AVATARS, 1):
        try:
            avatar(paint(f"{prompt} {LOOK}", 1024, 1024, 9100 + number)).save(OUT / f"avatar-{number}.png")
        except Exception as error:  # noqa: BLE001
            failures += 1
            print(f"avatar {number} failed: {error}")
    for number, prompt in enumerate(BANNERS, 1):
        try:
            banner(paint(f"{prompt} {LOOK}", 1536, 864, 9200 + number)).save(OUT / f"banner-{number}.jpg",
                                                                               quality=90)
        except Exception as error:  # noqa: BLE001
            failures += 1
            print(f"banner {number} failed: {error}")
    print(f"saved: {sorted(p.name for p in OUT.iterdir())}")
    return 1 if failures == len(AVATARS) + len(BANNERS) else 0


if __name__ == "__main__":
    sys.exit(main())
