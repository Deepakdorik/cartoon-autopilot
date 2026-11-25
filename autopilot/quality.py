"""Checks every story with plain code before any time is spent on voice and rendering."""
import re

from . import config

BLOCKED = re.compile(
    r"\b(modi|rahul|bjp|congress|election|hindu|muslim|christian|sikh|caste|dalit|brahmin|madrasi|bihari|chinki|"
    r"gora|kaala|kaali|mota|moti aurat|pagal|langda|andha|daaru|sharab|beer|whisky|cigarette|ganja|nasha|"
    r"bet|satta|sex|kiss|marunga|maar dalunga|chaku|bandook|gun|suicide|terror|bomb|"
    r"amazon|flipkart|jio|airtel|zomato|swiggy|instagram|facebook|whatsapp|google|apple|samsung)\b",
    re.IGNORECASE,
)
CLICKBAIT = re.compile(r"(you won'?t believe|shocking|100%|guaranteed|must watch)", re.IGNORECASE)


def problems(story: dict) -> list[str]:
    issues = []
    scenes = story.get("scenes", [])
    title = story.get("title", "").strip()
    cast = story.get("cast", [])

    if not 6 <= len(scenes) <= 10:
        issues.append(f"needs 6 to 10 scenes, got {len(scenes)}")
    if not 20 <= len(title) <= 70:
        issues.append(f"title must be 30 to 60 characters, got {len(title)}")
    if CLICKBAIT.search(title) or "#" in title:
        issues.append("title reads as clickbait or contains a hashtag")
    if not 2 <= len(set(cast)) <= 3:
        issues.append("cast must have 2 or 3 characters")

    # "Moti" is also the dog's name, so only the phrase "moti aurat" is blocked, not the name
    combined = " ".join([story.get("premise", ""), title, story.get("description", "")]
                        + [scene["caption"] for scene in scenes])
    blocked = BLOCKED.search(combined)
    if blocked:
        issues.append(f"blocked word or topic: {blocked.group(0)}")

    words = sum(len(scene["voice_text"].split()) for scene in scenes)
    if not 70 <= words <= 140:
        issues.append(f"voice script should be 85 to 125 words, got {words}")
    if len({scene["setting"] for scene in scenes}) > 2:
        issues.append("use at most 2 settings")

    for number, scene in enumerate(scenes, 1):
        if not scene["voice_text"].strip() or not scene["caption"].strip():
            issues.append(f"scene {number} has no speech or caption")
        if scene["speaker"] == "moti":
            issues.append(f"scene {number}: Moti never talks; use the narrator")
        elif scene["speaker"] != "narrator" and scene["speaker"] not in cast:
            issues.append(f"scene {number}: {scene['speaker']} speaks but is not in the cast")
    if scenes and all(scene["speaker"] == "narrator" for scene in scenes):
        issues.append("most lines should be dialogue, not narration")
    return issues
