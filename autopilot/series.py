"""The running series: the same two stars in every episode of a big series, named on screen and in the voice, so
viewers come back for them (people subscribe to characters they love, not to single videos)."""
from . import cast as casting
from . import config

# What each star is always like, so they feel like the same people every episode
PERSONALITY = {
    "learner": "lovable, over-confident, always makes a plan that goes wrong, and always gets caught",
    "guide": "sharp, sarcastic and one step ahead, always catches them, but secretly cares",
    "friend": "the funny sidekick who makes it worse",
}


def stars(story: dict) -> tuple[str, str] | None:
    """The two recurring stars (main character, then their partner) of a running series, or None."""
    pillar = story.get("pillar", "")
    if config.RECURRING_CAST_SEEDS.get(pillar) != story.get("cast_seed"):
        return None
    looks = casting.generate(story["cast_seed"], pillar)["looks"]
    return looks["learner"]["name"], looks["guide"]["name"]


def label(story: dict) -> str:
    """The on-screen series chip: the stars' names and the episode, e.g. "KABIR & POOJA • EP 3"."""
    names = stars(story)
    episode = story.get("episode")
    if names:
        title = f"{names[0]} & {names[1]}".upper()
    else:
        title = config.PILLARS.get(story.get("pillar", ""), {}).get("label", "").upper()
    return f"{title} • EP {episode}" if title and episode else title


def outro_voice(story: dict) -> str:
    if story.get("pillar") in config.HORROR_PILLARS:
        return config.HORROR_OUTRO_VOICE
    if story.get("format") == config.GAG_FORMAT:
        return config.GAG_OUTRO_VOICE
    names = stars(story)
    if names:
        return (f"Thank you dosto! {names[0]} aur {names[1]} ki agli comedy ke liye, {config.CHANNEL_NAME} ko "
                "subscribe karo!")
    return config.OUTRO_VOICE


def outro_line(story: dict) -> str:
    if story.get("pillar") in config.HORROR_PILLARS:
        return config.HORROR_OUTRO_LINE
    names = stars(story)
    return f"{names[0]} & {names[1]} ki agli kahani ke liye" if names else "Aisi aur kahaniyon ke liye"


def brief(pillar: str, cast: dict, seed: int) -> str:
    """Tells the script writer that this is a running series, and who its stars always are."""
    if config.RECURRING_CAST_SEEDS.get(pillar) != seed:
        return ""
    looks = cast["looks"]
    # Names only: listing the role words made the writer copy "learner:" into the lines, which the editor rejected
    lines = "\n".join(f"- {looks[role]['name']}: {PERSONALITY[role]}" for role in ("learner", "guide"))
    return f"""This is a RUNNING SERIES: {looks['learner']['name']} and {looks['guide']['name']} star in every episode, and
viewers subscribe to see what they do next. Both of them appear in the episode (show them together in at least two
shots). Keep them exactly the same people every time:
{lines}
Put {looks['learner']['name']}'s name in the title when it fits naturally (people search for characters they love)."""
