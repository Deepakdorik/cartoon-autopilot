"""One-off test: can our free Gemini key make images? Never uploads anything to YouTube.

Lists the image models the key can see, asks each for one cartoon background and one thumbnail picture,
and saves the images plus a plain report (status and error text only, never the key) to preview/.
"""
import base64
import json
import os
import sys
from pathlib import Path

import requests

BASE = "https://generativelanguage.googleapis.com/v1beta"
OUT = Path("preview")
PROMPTS = {
    "background": "Bright 2D cartoon illustration, vertical 9:16 phone background: a cosy Indian home kitchen with a "
                  "steel pressure cooker on a gas stove, warm evening light, flat colours with soft shading, "
                  "lots of detail, empty space in the lower half for characters. No people, no text, no logos.",
    "thumbnail": "Bold vertical 9:16 cartoon art for a science video thumbnail: a steel pressure cooker on a stove "
                 "with a huge dramatic burst of white steam shooting up, bright yellow and orange background with "
                 "speed lines, very high contrast, eye-catching. No people, no text, no letters, no logos.",
}


def save_image(name: str, data: str, mime: str) -> str:
    from PIL import Image

    raw = OUT / f"{name}.{'png' if 'png' in mime else 'jpg'}"
    raw.write_bytes(base64.b64decode(data))
    small = OUT / f"{name}-small.jpg"
    with Image.open(raw) as image:
        size = image.size
        image.convert("RGB").resize((540, int(540 * image.height / image.width))).save(small, quality=85)
    return f"{size[0]}x{size[1]}"


def try_gemini(model: str, headers: dict) -> dict:
    result = {}
    for kind, prompt in PROMPTS.items():
        response = requests.post(f"{BASE}/{model}:generateContent", headers=headers, timeout=180, json={
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"responseModalities": ["TEXT", "IMAGE"], "imageConfig": {"aspectRatio": "9:16"}},
        })
        entry = {"status": response.status_code}
        if response.status_code >= 400:
            entry["error"] = response.text[:400]
        else:
            parts = [p for c in response.json().get("candidates", [])[:1] for p in c.get("content", {}).get("parts", [])]
            images = [p["inlineData"] for p in parts if "inlineData" in p]
            if images:
                name = f"{model.split('/')[-1]}-{kind}"
                entry["image"] = name
                entry["size"] = save_image(name, images[0]["data"], images[0].get("mimeType", "image/png"))
            else:
                entry["error"] = "no image in the reply"
        result[kind] = entry
        print(model, kind, entry.get("status"), entry.get("size") or entry.get("error", "")[:200])
        if entry["status"] == 429 or entry["status"] == 404:
            break  # no free allowance for this model: do not spend another call
    return result


def try_imagen(model: str, headers: dict) -> dict:
    result = {}
    for kind, prompt in PROMPTS.items():
        response = requests.post(f"{BASE}/{model}:predict", headers=headers, timeout=180, json={
            "instances": [{"prompt": prompt}], "parameters": {"sampleCount": 1, "aspectRatio": "9:16"}})
        entry = {"status": response.status_code}
        if response.status_code >= 400:
            entry["error"] = response.text[:400]
        else:
            images = response.json().get("predictions", [])
            if images and images[0].get("bytesBase64Encoded"):
                name = f"{model.split('/')[-1]}-{kind}"
                entry["image"] = name
                entry["size"] = save_image(name, images[0]["bytesBase64Encoded"], images[0].get("mimeType", ""))
            else:
                entry["error"] = "no image in the reply"
        result[kind] = entry
        print(model, kind, entry.get("status"), entry.get("size") or entry.get("error", "")[:200])
        if entry["status"] in (404, 429) or entry["status"] == 400:
            break
    return result


def main() -> int:
    OUT.mkdir(exist_ok=True)
    headers = {"x-goog-api-key": os.environ["GEMINI_API_KEY"], "Content-Type": "application/json"}
    listing = requests.get(f"{BASE}/models?pageSize=1000", headers=headers, timeout=60)
    report = {"list_status": listing.status_code, "models": {}}
    names = [m["name"] for m in listing.json().get("models", [])] if listing.ok else []
    # Gemini image models first (they had a free allowance), Imagen last (usually paid only)
    report["image_models_seen"] = sorted((n for n in names if "image" in n.lower()),
                                         key=lambda n: ("imagen" in n, "preview" in n, n))
    print("image models the key can see:", report["image_models_seen"])
    tried = 0
    for name in report["image_models_seen"]:
        if tried >= 4:
            break
        tried += 1
        report["models"][name] = try_imagen(name, headers) if "imagen" in name else try_gemini(name, headers)
    (OUT / "image-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
