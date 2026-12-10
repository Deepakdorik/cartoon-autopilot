"""One-off test of the free Cloudflare image models for the 3D look. Never uploads anything to YouTube.

Tries each model with a few input shapes, saves every picture it gets to preview/, and writes a plain report
(model, shape, status, error text). The account id and token are never printed."""
import base64
import json
import os
import re
import sys
from pathlib import Path

import requests
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from autopilot import art, cast  # noqa: E402

OUT = Path("preview")
API = "https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{model}"


def scene_prompt() -> str:
    story = json.loads(Path("fixtures/sample.json").read_text(encoding="utf-8"))
    looks = cast.generate(story["cast_seed"], story.get("pillar", ""))["looks"]
    return art.scene_prompt(story, story["scenes"][0], looks)


def clean(text: str) -> str:
    text = text.replace(os.environ["CLOUDFLARE_ACCOUNT_ID"], "[account]")
    return re.sub(r"[0-9a-f]{32}", "[id]", text)[:300]


def save(name: str, raw: bytes) -> str:
    path = OUT / f"{name}.jpg"
    from io import BytesIO

    with Image.open(BytesIO(raw)) as image:
        size = f"{image.width}x{image.height}"
        image.convert("RGB").save(path, quality=92)
        small = image.convert("RGB")
        small.thumbnail((540, 960))
        small.save(OUT / f"{name}-small.jpg", quality=85)
    return size


def main() -> int:
    OUT.mkdir(exist_ok=True)
    prompt = scene_prompt()
    (OUT / "prompt.txt").write_text(prompt, encoding="utf-8")
    headers = {"Authorization": f"Bearer {os.environ['CLOUDFLARE_API_TOKEN']}"}
    tries = [
        ("klein4b-form-size", "@cf/black-forest-labs/flux-2-klein-4b", "form",
         {"prompt": prompt, "width": "768", "height": "1344"}),
        ("klein4b-form-plain", "@cf/black-forest-labs/flux-2-klein-4b", "form", {"prompt": prompt}),
        ("klein4b-json-size", "@cf/black-forest-labs/flux-2-klein-4b", "json",
         {"prompt": prompt, "width": 768, "height": 1344}),
        ("schnell-json", "@cf/black-forest-labs/flux-1-schnell", "json", {"prompt": prompt, "steps": 8}),
        ("klein9b-form-size", "@cf/black-forest-labs/flux-2-klein-9b", "form",
         {"prompt": prompt, "width": "768", "height": "1344"}),
    ]
    report = []
    worked = set()
    for name, model, shape, body in tries:
        if model in worked:
            continue  # one picture per model is enough
        url = API.format(account=os.environ["CLOUDFLARE_ACCOUNT_ID"], model=model)
        try:
            if shape == "form":
                response = requests.post(url, headers=headers, timeout=180,
                                         files={k: (None, v) for k, v in body.items()})
            else:
                response = requests.post(url, headers=headers, timeout=180, json=body)
            entry = {"try": name, "status": response.status_code,
                     "type": response.headers.get("content-type", "")}
            if response.status_code < 400:
                if entry["type"].startswith("image/"):
                    raw = response.content
                else:
                    data = response.json()
                    image = (data.get("result") or {}).get("image") or data.get("image")
                    raw = base64.b64decode(image) if image else b""
                if raw:
                    entry["size"] = save(name, raw)
                    worked.add(model)
                else:
                    entry["error"] = "no image; keys: " + ",".join((response.json().get("result") or {}).keys())
            else:
                entry["error"] = clean(response.text)
        except Exception as error:  # noqa: BLE001
            entry = {"try": name, "error": clean(str(error))}
        print(json.dumps(entry))
        report.append(entry)
    (OUT / "art-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
