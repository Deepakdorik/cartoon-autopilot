"""Paints the channel picture and banner for Toon Dhamaka (desi comedy cartoons) with the free Cloudflare image
models. (14-20 Dec 2026 it painted horror art for "Bhootiya Dhamaka"; the channel went back to comedy on 21 Dec.)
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
LOOK = ("bright colourful flat 2D cartoon illustration, bold clean black outlines, simple shapes, cheerful saturated "
        "colours (sunny yellow, orange, sky blue), big expressive faces, funny and friendly, Indian animated "
        "comedy style. Clean, unmarked skin, no bindi or face marks. No text, no letters, no logos, no watermark.")
AVATARS = (
    "Centered close-up of a young Indian cartoon man in an office shirt laughing out loud with his eyes squeezed "
    "shut and mouth wide open, holding a smartphone, plain sunny yellow background, bold simple shapes that read "
    "clearly at small size.",
    "Centered close-up of a young Indian cartoon man with a hilariously shocked face, eyes popping and jaw dropped, "
    "both hands on his cheeks, plain bright orange background, bold simple shapes that read clearly at small size.",
    "Two young Indian cartoon friends, a man and a woman, side by side laughing together, centered, plain sky blue "
    "background, bold simple shapes that read clearly at small size.",
)
BANNERS = (
    "Wide panoramic cartoon scene of a lively Indian middle-class living room: on the left a shocked young man "
    "dropping his phone, on the right a mother holding a slipper and a father with the TV remote, all with big funny "
    "expressions, a plain bright wall across the middle.",
    "Wide panoramic cartoon scene of a funny Indian office: on the left a young man hiding behind his laptop, on the "
    "right a surprised boss holding a coffee mug, colleagues laughing, a plain bright wall across the middle.",
)
RED = (255, 196, 0)  # the avatar ring: Toon Dhamaka yellow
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
    image = ImageEnhance.Contrast(image).enhance(1.1)
    draw = ImageDraw.Draw(image)
    draw.ellipse((14, 14, 786, 786), outline=RED, width=16)  # a yellow ring shows on the round crop
    return image


def banner(picture: Image.Image) -> Image.Image:
    image = fill(picture, 2560, 1440)
    # soften the middle strip so the title reads on every device
    shade = Image.new("L", image.size, 0)
    ImageDraw.Draw(shade).rectangle((0, 470, 2560, 970), fill=110)
    shade = shade.filter(ImageFilter.GaussianBlur(70))
    image = Image.composite(Image.new("RGB", image.size, (20, 20, 40)), image, shade)
    draw = ImageDraw.Draw(image)
    title = fit("TOON DHAMAKA", 1480, 230, drawing.heavy)
    outlined(draw, (1280, 655), "TOON DHAMAKA", title, RED, 12)
    line = fit("Roz ki desi comedy  •  Hindi Cartoon Shorts", 1300, 74, drawing.bold)
    outlined(draw, (1280, 805), "Roz ki desi comedy  •  Hindi Cartoon Shorts", line, WHITE, 5)
    small = drawing.bold(54)
    outlined(draw, (1280, 890), "Har din naya dhamaka!", small, (255, 240, 200), 4)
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
