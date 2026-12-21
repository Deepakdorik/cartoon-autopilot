"""Checks every episode with plain code before any time is spent on voice and rendering."""
import re

from . import config

BLOCKED = re.compile(
    r"\b(modi|rahul|bjp|congress|election|hindu|muslim|christian|sikh|caste|dalit|brahmin|madrasi|bihari|chinki|"
    r"gora|kaala|kaali|mota|moti aurat|langda|andha|daaru|sharab|beer|whisky|cigarette|ganja|nasha|"
    r"bet|betting|satta|casino|sex|kiss|marunga|maar dalunga|chaku|bandook|gun|suicide|terror|bomb|"
    r"amazon|flipkart|jio|airtel|zomato|swiggy|instagram|facebook|whatsapp|google|apple|samsung|youtube|"
    r"telegram|linkedin|chatgpt|openai|gemini|claude|copilot|midjourney|perplexity|grok|microsoft|"
    r"paytm|phonepe|gpay|zerodha|groww|sbi|hdfc|icici|lic)\b",
    re.IGNORECASE,
)
# Money, career and tech ideas that can mislead or harm viewers; YouTube treats these as scams or harmful
RISKY = re.compile(
    r"(crypto|bitcoin|forex|intraday|\bf\s?&\s?o\b|options? trading|trading tips?|stock tips?|share tips?|"
    r"penny stock|multibagger|loan app|instant loan|guaranteed (returns?|income|profit)|fixed profit|risk[- ]free|"
    r"sure[- ]?shot|jackpot|lottery|get rich|rich quick|jaldi ameer|ghar baithe (kamao|paise)|"
    r"(earn|kamao|kamaye)\s*(rs\.?\s*)?[\d,]+\s*(per day|daily|roz|har din)|per day (earn|kamai)|\bmlm\b|network marketing|pyramid scheme|"
    r"double (your|apna|apne) (money|paisa|paise)|\d+\s*(din|days?|mahine|months?)\s*(mein|me|in)\s*double|"
    r"job guarantee|guaranteed job|pakki naukri|deepfake|hacking|hacker|cheating|nakal)",
    re.IGNORECASE,
)
CLICKBAIT = re.compile(r"(you won'?t believe|shocking|100%|guaranteed|must watch|\b\d{2}% (log|people))", re.IGNORECASE)
DEVANAGARI = re.compile(r"[ऀ-ॿ]")
CARD_LINES = {"tip": (1, 2), "steps": (2, 3), "number": (1, 2), "wrong_right": (2, 2), "word": (2, 2)}


def card_problems(number: int, card: dict) -> list[str]:
    kind = card.get("kind", "none")
    heading = card.get("heading", "").strip()
    lines = [line for line in card.get("lines", []) if line.strip()]
    if kind == "none":
        return []
    issues = []
    low, high = CARD_LINES[kind]
    if not low <= len(lines) <= high:
        issues.append(f"scene {number}: a {kind} card needs {low} to {high} lines, got {len(lines)}")
    if not heading or len(heading.split()) > 6 or len(heading) > 34:
        issues.append(f"scene {number}: card heading must be 1 to 5 short words")
    if any(len(line) > 60 for line in lines):
        issues.append(f"scene {number}: card lines must be at most 8 words")
    if kind == "number" and lines and len(lines[0]) > 12:
        issues.append(f"scene {number}: the number card's first line must be at most 12 characters")
    return issues


def problems(story: dict) -> list[str]:
    issues = []
    scenes = story.get("scenes", [])
    title = story.get("title", "").strip()
    cast = story.get("cast", [])

    gag = story.get("format") == config.GAG_FORMAT
    if gag:
        if not 2 <= len(scenes) <= 3:
            issues.append(f"a quick gag needs 2 or 3 scenes, got {len(scenes)}")
        if any(s.get("setting") == "black" or s.get("speaker") == "narrator"
               or (s.get("card") or {}).get("kind", "none") != "none" for s in scenes):
            issues.append("a quick gag has no black scene, no narrator and no cards")
    elif not 5 <= len(scenes) <= 9:
        issues.append(f"needs 5 to 8 scenes, got {len(scenes)}")
    if not 20 <= len(title) <= 70:
        issues.append(f"title must be 30 to 60 characters, got {len(title)}")
    if CLICKBAIT.search(title) or "#" in title:
        issues.append("title reads as clickbait or contains a hashtag")
    if not 2 <= len(set(cast)) <= 3 or not {"learner", "guide"} <= set(cast):
        issues.append("cast must be learner and guide, and optionally friend")

    thumb = story.get("thumbnail_text", "").strip()
    if not thumb or len(thumb.split()) > 4 or len(thumb) > 24 or CLICKBAIT.search(thumb) or "#" in thumb:
        issues.append("thumbnail_text must be 2 to 4 honest words, at most 22 characters, no clickbait words")
    cards = [scene.get("card", {}) for scene in scenes]
    on_screen = [story.get("topic", ""), title, thumb, story.get("description", "")]
    on_screen += [scene["caption"] for scene in scenes]
    stickers = [scene.get("sticker", "").strip() for scene in scenes]
    on_screen += stickers
    if any(len(sticker) > 18 or len(sticker.split()) > 3 or CLICKBAIT.search(sticker) or "#" in sticker
           for sticker in stickers):
        issues.append("each sticker must be 1 to 3 honest words, at most 16 characters")
    on_screen += [" ".join([card.get("heading", ""), *card.get("lines", [])]) for card in cards]
    combined = " ".join(on_screen)
    for pattern, kind in ((BLOCKED, "blocked word or topic"), (RISKY, "risky money, job or tech claim")):
        found = pattern.search(combined)
        if found:
            issues.append(f"{kind}: {found.group(0)}")

    words = sum(len(scene["voice_text"].split()) for scene in scenes)
    horror = story.get("pillar") in config.HORROR_PILLARS
    # Horror was 55 to 95 words; the 35-second horror Shorts lost viewers early, so they are now about 25-30 seconds
    low, high = (12, 32) if gag else (40, 75) if horror else (42, 80)
    if not low <= words <= high:
        wanted = ("15 to 28 words (a 10 to 15 second quick gag)" if gag else
                  "45 to 65 words (a 24 to 30 second Short)" if horror else "50 to 70 words (a 20 to 28 second Short)")
        issues.append(f"voice script should be {wanted}, got {words}")
    if scenes and scenes[0]["speaker"] == "narrator":
        issues.append("scene 1 must be spoken by a character in action, not the narrator")
    if scenes and scenes[0]["setting"] == "black":
        issues.append("scene 1 must not be black: open on a character already in action (half the viewers swipe "
                      "away in the first second)")
    if len({scene["setting"] for scene in scenes if scene["setting"] != "black"}) > 2:
        issues.append("use at most 2 places (black scenes do not count)")
    if sum(scene["setting"] == "black" for scene in scenes) > 2:
        issues.append("use at most 2 black scenes")
    if scenes and all(scene["setting"] == "black" for scene in scenes):
        issues.append("the characters must appear: only the opening or ending can be black")

    gags = [scene.get("gag", "none") for scene in scenes]
    if any(gag not in config.GAGS for gag in gags):
        issues.append(f"gag must be one of {', '.join(config.GAGS)}")
    if sum(gag != "none" for gag in gags) > 2:
        issues.append("use at most 2 slapstick gags")
    if any(gag != "none" and (horror or scene["setting"] == "black" or scene["speaker"] not in cast)
           for gag, scene in zip(gags, scenes)):
        issues.append("a gag needs a character on screen (no horror, black scene or narrator)")
    for number, scene in enumerate(scenes, 1):
        if not scene["voice_text"].strip() or not scene["caption"].strip():
            issues.append(f"scene {number} has no speech or caption")
        if scene["speaker"] != "narrator" and scene["speaker"] not in cast:
            issues.append(f"scene {number}: {scene['speaker']} speaks but is not in the cast")
        card = scene.get("card", {})
        if DEVANAGARI.search(" ".join([scene["caption"], card.get("heading", ""), *card.get("lines", [])])):
            issues.append(f"scene {number}: caption and card must be in Roman script")
        issues.extend(card_problems(number, card))
        if scene["setting"] == "black":
            if scene["speaker"] != "narrator":
                issues.append(f"scene {number}: a black scene is spoken by the narrator")
            if card.get("kind", "none") != "none":
                issues.append(f"scene {number}: a black scene has no card")
            if len(scene["caption"].split()) > 16:
                issues.append(f"scene {number}: a black scene line must be at most 16 words")
    if cards and cards[0].get("kind", "none") != "none":
        issues.append("scene 1 must use card kind none (the title shows there)")
    if sum(card.get("kind", "none") != "none" for card in cards) > 2:
        issues.append("use at most 2 cards: this is a story, not a lesson")
    if scenes and sum(scene["speaker"] != "narrator" for scene in scenes) < 2:
        issues.append("the characters need at least 2 lines of their own")
    if horror:
        everything = " ".join([title, story.get("description", "")] + [scene["caption"] for scene in scenes]
                              + [scene.get("shot", "") for scene in scenes])
        found = GORE.search(everything)
        if found:
            issues.append(f"horror must be spooky, never gory or violent (found '{found.group(0)}'): YouTube "
                          f"removes ads from gory videos")
        if TRUE_STORY.search(title + " " + story.get("description", "")):
            issues.append("never claim the story is true or real: it is fiction")
    return issues


# Gory or violent words that cost ads (YouTube's advertiser-friendly rules) and trip the picture safety filter
GORE = re.compile(r"\b(blood|bloody|khoon|gore|wound|injur\w*|corpse|laash|dead body|kill\w*|murder\w*|katl|qatl|"
                  r"knife|chaaku|stab\w*|behead\w*|severed|torture\w*|hanged|phansi|faansi)\b", re.IGNORECASE)
TRUE_STORY = re.compile(r"\b(true story|real story|sacchi ghatna|real incident|sach mein hua|100% real)\b",
                        re.IGNORECASE)
