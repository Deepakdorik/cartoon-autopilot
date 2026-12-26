"""Makes and uploads one cartoon Short. Anything that fails a check is never published."""
import argparse
import json
import random
import re
import sys
from pathlib import Path

from . import cast as casting
from . import config, history, quality, render, voice

USER_AGENT = "CartoonAutopilot/1.0"


def strip_speaker_names(story: dict, cast: dict) -> None:
    """The name chip already shows who talks, so a caption must not start with "Name:" (the voice would read it)."""
    names = [look["name"] for look in cast["looks"].values()] + ["Narrator"]
    for scene in story.get("scenes", []):
        caption = scene.get("caption", "")
        for name in names:
            match = re.match(rf"\s*{re.escape(name)}\s*:\s*", caption, re.IGNORECASE)
            if match:
                scene["caption"] = caption[match.end():]
                voice_prefix = re.match(r"\s*[^\s:।]+(?:\s+[^\s:।]+){0,2}\s*:\s*", scene.get("voice_text", ""))
                if voice_prefix:
                    scene["voice_text"] = scene["voice_text"][voice_prefix.end():]
                break


def act_out_the_ending(story: dict) -> None:
    """A comedy's last line is acted on screen, with the characters cracking up, never read as white text on a black
    screen: the 22 Dec 2026 Short spent 4 of its 28 seconds there. Only an emotional story still closes on black."""
    if story["pillar"] not in config.GAG_PILLARS or story["format"] == "emotional_story":
        return
    for before, scene in zip(story["scenes"], story["scenes"][1:]):
        if scene["setting"] == "black" and before["setting"] != "black":
            scene["setting"] = before["setting"]
            scene["shot"] = scene.get("shot") or before.get("shot", "")
            if scene["emotion"] == "neutral":
                scene["emotion"] = "laughing"


# Problems that a second pass over the same draft can fix. Blocked words, risky claims, clickbait and repeats are never
# "fixed": those need a new story.
FIXABLE = ("a quick gag ", "needs 5 to 8 scenes", "title must be", "cast must be", "thumbnail_text must be",
           "each sticker must be", "voice script should be", "scene ", "use at most", "the characters ", "gag must be",
           "a gag needs")


def fixable(issues: list[str]) -> bool:
    return bool(issues) and all(issue.startswith(FIXABLE) for issue in issues)


def new_seed() -> int:
    return random.SystemRandom().randrange(1, 2**31)


def create_story(session, youtube, entries: list[dict], strategy: dict | None = None) -> dict:
    from . import brain, trends
    from .strategy import plan_text

    strategy = strategy or {}
    plan = plan_text(strategy)
    sequel = strategy.get("sequel") if config.MAKE_PART_TWOS else None  # an old saved Part 2 plan is ignored too
    if sequel and any(entry.get("sequel_of") == sequel["title"] for entry in entries):
        sequel = None  # its Part 2 is already out
    pillar = sequel["pillar"] if sequel and sequel.get("pillar") in config.PILLARS else history.next_pillar(entries,
                                                                                                         strategy)
    format_name = history.next_format(entries, strategy, pillar)
    if pillar in config.HORROR_PILLARS and sum(e.get("pillar") in config.HORROR_PILLARS for e in entries) < 6:
        # The daily strategy and its "recent hits" still come from the old comedy Shorts: they would pull a horror
        # story back toward comedy. It is used again once the review has a few horror Shorts to learn from.
        plan = ""
    # A Part 2 naturally repeats its original's topic, so only the original is left out of the repeat check
    others = [entry for entry in entries if not sequel or entry.get("title") != sequel["title"]]
    seed = config.RECURRING_CAST_SEEDS.get(pillar) or new_seed()  # the big series keep their recurring stars
    cast = casting.generate(seed, pillar)
    trending = trends.popular_titles(youtube)
    viral_tags = trends.matching_hashtags(
        config.TRUE_HASHTAGS + (config.COMEDY_HASHTAGS if pillar in config.GAG_PILLARS else ()))
    past = [f"{entry['topic']} ({entry.get('title', '')})" for entry in entries]
    names = ", ".join(look["name"] for look in cast["looks"].values())
    print(f"Series: {pillar}; style: {format_name}; cast: {names}; colours: {cast['theme']['name']}; "
          f"{len(trending)} viral titles" + ("; following today's strategy" if plan else "")
          + (f"; Part 2 of: {sequel['title']}" if sequel else ""))
    print("Viral now: " + (" | ".join(trending[:5]) or "(nothing found)"))
    print("Viral hashtags for this Short: " + (" ".join(viral_tags) or "(none)"))

    feedback = ""
    repair = None  # (draft, fixes): the next attempt improves a draft that came close instead of starting over
    best, best_score = None, 0.0  # the best editor-approved episode, in case none reaches the viral bar
    for attempt in range(1, config.MAX_ATTEMPTS + 1):
        print(f"Attempt {attempt}: {'improving the last draft' if repair else 'writing the episode'}")
        try:
            if repair:
                story = brain.revise_story(session, repair[0], cast, repair[1])
                repair = None
            else:
                story = brain.write_story(session, pillar, format_name, cast, trending, past, feedback, plan, sequel,
                                          seed)
            # Episodes are counted per series, so viewers see "Kabir & Pooja EP 3", not a channel-wide number
            story.update(pillar=pillar, format=format_name, cast_seed=seed,
                         episode=1 + sum(1 for entry in entries if entry.get("pillar") == pillar),
                         sequel_of=sequel["title"] if sequel else "", viral_hashtags=viral_tags)
            strip_speaker_names(story, cast)
            act_out_the_ending(story)
            issues = quality.problems(story)
            for text in (story["topic"], story["title"]):
                repeat = history.repeat_problem(others, text)
                if repeat:
                    issues.append(f"story {repeat}; write a completely different situation")
            if issues:
                feedback = "; ".join(issues)
                if fixable(issues):
                    repair = story, issues
                print(f"Rejected by quality check: {feedback}")
                continue
            verdict = brain.review(session, story)
        except brain.BadAnswer as error:
            feedback = f"The last answer was unusable: {error}"
            print(f"Rejected: {feedback}")
            continue

        if not verdict["approved"]:
            feedback = "; ".join(verdict["problems"]) or "The editor rejected the story."
            print(f"Rejected by the editor: {feedback}")
            continue
        story["sources"] = []
        corrected = brain.correct_spelling(story, verdict.get("misspelled"))
        if corrected != story and not quality.problems(corrected):
            print(f"Spelling corrected: {verdict['misspelled']}")
            story = corrected
        try:
            viral = brain.viral_check(session, story)
        except brain.BadAnswer as error:
            print(f"Viral QC answer unusable ({error}); keeping the editor's approval only")
            viral = {"average": config.VIRAL_FALLBACK_AVERAGE, "lowest": 0, "fixes": []}
        scores = ", ".join(f"{field} {viral[field]}" for field in brain.VIRAL_FIELDS if field in viral)
        print(f"Viral QC: average {viral['average']} ({scores})")
        if brain.viral_passes(viral):
            print(f"Approved (editor score {verdict['score']}, viral {viral['average']}): {story['title']}")
            return story
        if viral["average"] > best_score:
            best, best_score = story, viral["average"]
            if best_score >= config.VIRAL_REPAIR_AVERAGE and viral.get("fixes"):
                repair = story, viral["fixes"]  # a repair that did not help is dropped: the next one is a new story
        feedback = ("A top Hindi Shorts creator says this would not go viral yet. Rewrite it with these fixes: "
                    + "; ".join(viral.get("fixes") or ["make the hook, emotion and ending much stronger"]))
        print(f"Rejected by viral QC: {feedback}")
    if best is not None and best_score >= config.VIRAL_FALLBACK_AVERAGE:
        print(f"No attempt reached the viral bar; posting the best one (viral {best_score}): {best['title']}")
        return best
    raise RuntimeError(f"No story passed the checks after {config.MAX_ATTEMPTS} attempts")


def make_pictures(story: dict, folder: Path) -> dict:
    """Pixar-style 3D pictures for the scenes, or {} to draw the Short in 2D (no free account, or a picture
    failed). Never stops the Short."""
    from . import art

    if not art.enabled(story.get("pillar", "")):
        print("Look: 2D (AI pictures are off or the free Cloudflare account is not connected)")
        return {}
    import requests

    try:
        looks = casting.generate(story["cast_seed"], story.get("pillar", ""))["looks"]
        with requests.Session() as session:
            pictures = art.paint_story(session, story, looks, folder)
        kind = "dark horror art" if story.get("pillar") in config.HORROR_PILLARS else "Pixar-style 3D"
        print(f"Look: {kind} ({sum(len(shots) for shots in pictures.values())} pictures)")
        return pictures
    except Exception as error:  # noqa: BLE001
        print(f"AI pictures failed, drawing this Short in 2D instead: {error}")
        return {}


def track(youtube, entries: list[dict], moment) -> None:
    """Updates the 7-day performance numbers. A failure here never stops the day's Short."""
    from . import tracker

    try:
        if tracker.update(youtube, entries, moment):
            history.save(entries)
        tracker.write_report(entries, moment)
    except Exception as error:  # noqa: BLE001
        print(f"7-day tracking skipped: {error}")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Make and upload one cartoon Short")
    parser.add_argument("--fixture", type=Path, help="render this saved story instead of calling Gemini")
    parser.add_argument("--no-upload", action="store_true", help="make the video but do not publish it")
    args = parser.parse_args(argv)
    if args.fixture:
        args.no_upload = True  # A saved test story must never reach the channel

    moment = history.now()
    entries = history.load()
    if not args.no_upload:
        allowed, reason = history.can_upload(entries, moment)
        if not allowed:
            print(f"Nothing to do: {reason}")
            return 0

    youtube = None
    if args.fixture:
        story = json.loads(args.fixture.read_text(encoding="utf-8"))
        issues = quality.problems(story)
        if issues:
            print("Fixture failed checks: " + "; ".join(issues))
            return 1
    else:
        import requests

        from . import strategy as weekly
        from . import youtube as youtube_api

        session = requests.Session()
        session.headers["User-Agent"] = USER_AGENT
        youtube = youtube_api.service()
        youtube_api.check_channel(youtube)
        track(youtube, entries, moment)
        story = create_story(session, youtube, entries, weekly.review_if_due(session, youtube, entries, moment))

    stamp = moment.strftime("%Y%m%d-%H%M")
    video_path = config.OUTPUT_DIR / f"cartoon-{stamp}.mp4"
    pictures = make_pictures(story, video_path.with_name(video_path.stem + "-art"))
    story["art_style"] = ("horror_art" if story.get("pillar") in config.HORROR_PILLARS else "3d") if pictures else "2d"
    clips = voice.synthesize(story)
    seconds = render.render(story, clips, video_path, pictures=pictures)
    video_path.with_suffix(".json").write_text(json.dumps(story, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Rendered {video_path} ({seconds:.1f}s): {story['title']}")
    thumb_path = video_path.with_name(video_path.stem + "-thumb.jpg")
    try:
        from . import story_thumb

        story_thumb.make(story, thumb_path, pictures[min(pictures)][0] if pictures else None)
        print(f"Thumbnail made: {thumb_path} ({story_thumb.hook_text(story)})")
    except Exception as error:  # noqa: BLE001  a thumbnail problem never stops the video
        thumb_path = None
        print(f"Thumbnail skipped: {error}")

    if args.no_upload:
        return 0

    from . import youtube as youtube_api

    youtube = youtube or youtube_api.service()
    publish_at = youtube_api.go_live_time(history.now(), history.public_times(entries))
    video_id = youtube_api.upload(youtube, story, video_path, publish_at)
    history.record(entries, moment, story, video_id, public=publish_at)
    print(f"Uploaded: https://www.youtube.com/shorts/{video_id}"
          + (f" (private until it goes public at {publish_at:%d %b %I:%M %p} India time)" if publish_at else ""))
    if thumb_path:
        youtube_api.set_thumbnail(youtube, video_id, thumb_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
