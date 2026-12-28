"""Tests the cartoon flow with fake services: nothing is uploaded and no API is called."""
import json
import os
import ssl
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

import numpy as np
import requests
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import HttpMockSequence

from autopilot import brain, cast, config, history, quality, render, run, tracker, youtube

SAMPLE = json.loads((config.ROOT / "fixtures" / "sample.json").read_text(encoding="utf-8"))
FOUND = json.dumps({"items": [{"id": {"videoId": "viral1"}}]})  # what each viral search finds
CHART = json.dumps({"items": [{
    "id": "viral1",
    "snippet": {"title": "Papa ne AC band kar diya 😂 #HindiCartoon", "channelId": "c1",
                "defaultAudioLanguage": "hi"},
    "contentDetails": {"duration": "PT47S"},
    "statistics": {"viewCount": "1200000"},
}]})
GOOD = {"approved": True, "score": 8, "problems": []}
BAD = {"approved": False, "score": 8, "problems": ["the tip is too vague"]}
CARDS = {
    "none": {"kind": "none", "heading": "", "lines": []},
    "tip": {"kind": "tip", "heading": "Yaad rakho", "lines": ["Pehle save karo", "Phir kharch karo"]},
    "steps": {"kind": "steps", "heading": "3 steps", "lines": ["Likho", "Socho", "Bolo"]},
    "number": {"kind": "number", "heading": "Emergency fund", "lines": ["6 mahine", "ka kharcha alag rakho"]},
    "wrong_right": {"kind": "wrong_right", "heading": "Galti pakdo", "lines": ["I am agree", "I agree"]},
    "word": {"kind": "word", "heading": "Agree", "lines": ["Matlab: sehmat hona", "I agree with you."]},
}


def story() -> dict:
    keys = ("topic", "title", "thumbnail_text", "description", "tags", "hashtags", "cast", "scenes")
    return json.loads(json.dumps({key: SAMPLE[key] for key in keys}))


def full_story() -> dict:
    return json.loads(json.dumps(SAMPLE))


def at(day: int, hour: int) -> datetime:
    return datetime(2026, 11, day, hour, 0, tzinfo=config.TIMEZONE)


class FakeResponse:
    def __init__(self, payload, status_code=200):
        self.payload, self.status_code = payload, status_code

    def json(self):
        return self.payload


def text_response(answer) -> FakeResponse:
    return FakeResponse({"steps": [{"type": "model_output", "content": [
        {"type": "text", "text": json.dumps(answer, ensure_ascii=False)}]}]})


VIRAL = {"hook": 9, "relatable": 8, "emotion": 8, "escalation": 8, "ending": 9, "title": 8, "fixes": []}
WEAK = {"hook": 5, "relatable": 6, "emotion": 5, "escalation": 6, "ending": 5, "title": 6,
        "fixes": ["open on the fight, not the setup"]}


class FakeGemini:
    def __init__(self, verdicts, viral=None):
        self.verdicts = list(verdicts)
        self.viral = list(viral or [])  # the viral QC's answers; a passing one when the list runs out
        self.requests = []

    def post(self, url, headers, json, timeout):
        self.requests.append((url, headers, json))
        properties = json["response_format"]["schema"]["properties"]
        if "scenes" in properties:
            return text_response(story())
        if "hook" in properties:
            return text_response(self.viral.pop(0) if self.viral else VIRAL)
        return text_response(self.verdicts.pop(0))


class Line(HttpMockSequence):
    """YouTube's answers in order. An error in the list is a dropped line: as in the real library, nothing gets through
    after it until the line is closed and opened again."""
    broken = None

    def request(self, *args, **kwargs):
        if not self.broken and isinstance(self._iterable[0], Exception):
            self.broken = self._iterable.pop(0)
        if self.broken:
            raise self.broken
        return super().request(*args, **kwargs)

    def close(self):
        self.broken = None


def fake_youtube(responses):
    return build("youtube", "v3", developerKey="test", http=Line(responses), static_discovery=True)


class Rules(unittest.TestCase):
    def test_sample_passes(self):
        self.assertEqual(quality.problems(SAMPLE), [])

    def test_offensive_or_brand_words_are_rejected(self):
        for line in ("Usne daaru pi li", "Uncle ka mota pet", "Swiggy se order kiya", "ChatGPT se poocho"):
            bad = story()
            bad["scenes"][0]["caption"] = line
            self.assertTrue(any("blocked" in issue for issue in quality.problems(bad)), line)

    def test_risky_money_and_job_claims_are_rejected(self):
        for line in ("Crypto mein invest karo", "10 din mein double ho jayega", "Guaranteed returns milenge",
                     "Ghar baithe kamao", "Earn 5000 per day", "Job guarantee hai"):
            bad = story()
            bad["scenes"][1]["card"]["lines"][0] = line
            self.assertTrue(any("risky" in issue for issue in quality.problems(bad)), line)

    def test_honest_money_examples_are_allowed(self):
        for line in ("Maan lo salary 30,000 hai", "If you earn 30000 a month, save first",
                     "Rule of 72 se samjho paisa kab double hoga"):
            ok = story()
            ok["scenes"][1]["caption"] = line
            self.assertFalse(any("risky" in issue for issue in quality.problems(ok)), line)

    def test_speakers_must_be_in_the_cast(self):
        bad = story()
        bad["cast"] = ["learner", "guide"]
        issues = " ".join(quality.problems(bad))
        self.assertIn("friend speaks but is not in the cast", issues)
        bad["cast"] = ["learner", "friend"]
        self.assertIn("cast must be learner and guide", " ".join(quality.problems(bad)))

    def test_cards_are_checked(self):
        bad = story()
        bad["scenes"][0]["card"] = CARDS["tip"]
        self.assertIn("scene 1 must use card kind none", " ".join(quality.problems(bad)))
        ok = story()
        for scene in ok["scenes"]:
            scene["card"] = CARDS["none"]
        self.assertEqual(quality.problems(ok), [])  # a story needs no cards at all
        bad = story()
        for scene in bad["scenes"][1:-1]:
            scene["card"] = CARDS["tip"]
        self.assertIn("use at most 2 cards", " ".join(quality.problems(bad)))
        bad = story()
        bad["scenes"][1]["card"] = {"kind": "wrong_right", "heading": "Galti", "lines": ["सिर्फ एक"]}
        issues = " ".join(quality.problems(bad))
        self.assertIn("Roman script", issues)
        self.assertIn("needs 2 to 2 lines", issues)

    def test_two_cartoons_a_day_one_per_slot(self):
        self.assertEqual([history.slot_for(at(25, hour)) for hour in (1, 12, 16, 20)], ["noon", "noon", "evening", "evening"])
        entries = []
        self.assertTrue(history.can_upload(entries, at(25, 20))[0])
        entries.append({"date": "2026-11-25", "slot": "evening", "format": "dadi_wins"})
        self.assertFalse(history.can_upload(entries, at(25, 20))[0])  # no double post in a slot
        self.assertTrue(history.can_upload(entries, at(25, 12))[0])  # the noon slot is still free
        entries.append({"date": "2026-11-25", "slot": "noon"})
        self.assertFalse(any(history.can_upload(entries, at(25, hour))[0] for hour in range(24)))  # at most 2 a day
        self.assertTrue(history.can_upload(entries, at(26, 20))[0])
        self.assertEqual(config.MAX_UPLOADS_PER_DAY, 2)

    def test_repeated_story_is_rejected(self):
        entries = [{"topic": SAMPLE["topic"], "title": SAMPLE["title"], "sources": []}]
        self.assertTrue(history.repeat_problem(
            entries, "A student scrolls reels for hours, then starts Day 1 keeping his phone in another room"))
        self.assertEqual(history.repeat_problem(entries, "How the 50-30-20 budgeting rule splits a salary"), "")

    def test_speaker_names_are_not_read_out(self):
        drawn = cast.generate(4)
        name = drawn["looks"]["guide"]["name"]
        episode = story()
        episode["scenes"][1]["caption"] = f"{name}: Kyunki galat hai."
        episode["scenes"][1]["voice_text"] = "नाम: क्योंकि गलत है।"
        episode["scenes"][2]["caption"] = "Yaad rakho: ye sahi hai."
        run.strip_speaker_names(episode, drawn)
        self.assertEqual(episode["scenes"][1]["caption"], "Kyunki galat hai.")
        self.assertEqual(episode["scenes"][1]["voice_text"], "क्योंकि गलत है।")
        self.assertEqual(episode["scenes"][2]["caption"], "Yaad rakho: ye sahi hai.")  # not a name, kept

    def test_focus_series_come_in_a_fixed_order_with_their_own_styles(self):
        picks = []
        for _ in range(6):
            picks.append(history.next_pillar([{"pillar": "english"}, *({"pillar": p} for p in picks)]))
        self.assertEqual(picks, list(config.FOCUS_PILLARS) * 2)
        self.assertEqual(history.next_format([], {}, "horror_comedy"), "bhoot_comedy")
        self.assertIn(history.next_format([], {}, "horror"), ("first_person_horror", "horror_twist"))
        self.assertTrue(set(history.formats_for("comedy")).isdisjoint(config.HORROR_FORMATS))
        looks = cast.generate(77, "horror")["looks"]
        self.assertTrue(all(look["kind"] == "human" for look in looks.values()))  # no pandas in a ghost story

    @mock.patch.object(config, "FOCUS_PILLARS", ())
    def test_series_and_styles_rotate(self):
        entries = [{"pillar": "english", "format": "mistake_fix"}]
        self.assertNotEqual(history.next_pillar(entries), "english")
        self.assertNotEqual(history.next_format(entries), "mistake_fix")
        used = [{"pillar": name, "format": "comedy_skit"} for name in config.PILLARS if name != "family"]
        self.assertEqual(history.next_pillar(used), "family")  # comedy is due; the unused comedy series comes first
        laughs = used + [{"pillar": "comedy"}, {"pillar": "family"}]
        self.assertEqual(history.next_pillar(laughs), "horror")  # after two comedies, the others rotate (oldest first)
        self.assertEqual(history.next_pillar(laughs, {"favour_pillars": ["money"]}), "money")
        picks = []
        for _ in range(9):
            picks.append(history.next_pillar([*used, *({"pillar": p} for p in picks)]))
        self.assertEqual(sum(p in config.MASS_PILLARS for p in picks), 6)  # 2 of every 3 are mass-appeal series

    def test_every_episode_gets_a_new_cast_and_colours(self):
        drawn = [cast.generate(seed) for seed in range(1, 21)]
        names = {tuple(look["name"] for look in d["looks"].values()) for d in drawn}
        themes = {d["theme"]["name"] for d in drawn}
        self.assertGreater(len(names), 15)
        self.assertGreater(len(themes), 4)
        self.assertEqual(cast.generate(7), cast.generate(7))  # same seed, same characters
        for d in drawn:
            self.assertEqual(len({look["name"] for look in d["looks"].values()}), 3)
        text = cast.describe(drawn[0])
        self.assertIn("learner", text)
        self.assertTrue("man" in text or "male" in text)
        many = [look for seed in range(200) for look in cast.generate(seed, "ai_tech")["looks"].values()]
        self.assertEqual({look["kind"] for look in many}, {"human", "animal", "robot"})
        self.assertEqual({look["species"] for look in many if look["kind"] == "animal"}, set(cast.SPECIES))
        self.assertGreater(len({(look.get("hair"), look.get("outfit")) for look in many}), 25)

    def test_every_third_comedy_short_is_a_quick_gag(self):
        gag = config.GAG_FORMAT
        self.assertNotEqual(history.next_format([{"format": gag}], {}, "comedy"), gag)  # just had one
        self.assertNotEqual(history.next_format([{"format": gag}, {"format": "comedy_skit"}], {}, "family"), gag)
        self.assertEqual(history.next_format([{"format": gag}] + [{"format": "comedy_skit"}] * 2, {}, "family"), gag)
        self.assertNotEqual(history.next_format([{"format": "comedy_skit"}] * 5, {}, "kismat"), gag)  # not a gag series
        self.assertNotIn(gag, history.formats_for("comedy"))  # never picked by the normal rotation
        self.assertIn("QUICK GAG RULES", brain.gag_rules(gag))
        self.assertEqual(brain.gag_rules("comedy_skit"), "")
        sample = full_story()
        scenes = [{**sample["scenes"][0], "voice_text": "अरे! ट्रेन में जगह है क्या भैया?", "card": {"kind": "none"}},
                  {**sample["scenes"][2], "voice_text": "जगह? भैया, यहाँ तो साँस लेने की भी जगह नहीं है, हाहाहा!",
                   "card": {"kind": "none"}}]
        short = {**sample, "pillar": "comedy", "format": gag, "scenes": scenes}
        self.assertFalse([issue for issue in quality.problems(short) if "gag" in issue or "voice script" in issue])
        self.assertTrue([issue for issue in quality.problems({**short, "scenes": sample["scenes"]})
                         if "quick gag" in issue])  # 7 scenes, a card and a black ending: not a gag
        from autopilot import series
        self.assertEqual(series.outro_voice(short), config.GAG_OUTRO_VOICE)  # a short subscribe line, not a speech
        demo = json.loads((config.ROOT / "fixtures" / "sample-gag.json").read_text(encoding="utf-8"))
        self.assertEqual(quality.problems(demo), [])  # the preview's gag demo passes the same checks

    def test_a_comedy_punchline_is_acted_not_read_on_a_black_screen(self):
        sample = full_story()
        self.assertEqual(sample["scenes"][-1]["setting"], "black")
        comedy = {**full_story(), "pillar": "comedy", "format": "two_paths"}
        run.act_out_the_ending(comedy)
        ending = comedy["scenes"][-1]
        self.assertEqual((ending["setting"], ending["emotion"]), (sample["scenes"][-2]["setting"], "laughing"))
        self.assertEqual(ending["voice_text"], sample["scenes"][-1]["voice_text"])  # the same words, now acted
        self.assertEqual(comedy["scenes"][:-1], sample["scenes"][:-1])
        self.assertEqual(quality.problems(comedy), [])
        for pillar, style in (("comedy", "emotional_story"), ("self_growth", "day_one"), ("horror", "horror_twist")):
            kept = {**full_story(), "pillar": pillar, "format": style}
            run.act_out_the_ending(kept)
            self.assertEqual(kept["scenes"], sample["scenes"])  # a quiet black ending still fits these

    def test_fixture_is_never_uploaded(self):
        with tempfile.TemporaryDirectory() as folder, \
                mock.patch.object(config, "OUTPUT_DIR", Path(folder)), \
                mock.patch.object(config, "TTS_PROVIDER", "dry"), \
                mock.patch.object(run.render, "render", lambda *_, **__: 33.0), \
                mock.patch.object(youtube, "upload", side_effect=AssertionError("fixture reached upload")):
            self.assertEqual(run.main(["--fixture", str(config.ROOT / "fixtures" / "sample.json")]), 0)


@mock.patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"})
@mock.patch.object(config, "FOCUS_PILLARS", ())  # these check the comedy flow (strategy, hits, stars)
@mock.patch.object(config, "GAG_EVERY", 0)  # with the full-length sample story, not a quick gag
class Flow(unittest.TestCase):
    def chart(self):
        return fake_youtube([({"status": "200"}, FOUND)] * len(config.TREND_QUERIES) + [({"status": "200"}, CHART)])

    def test_story_passes_after_editor_retry(self):
        fake = FakeGemini([BAD, GOOD])
        result = run.create_story(fake, self.chart(), [], {"plan": "More money episodes"})
        self.assertEqual(result["topic"], SAMPLE["topic"])
        self.assertIn(result["pillar"], config.PILLARS)
        self.assertEqual(result["episode"], 1)
        self.assertIn("cast_seed", result)
        self.assertEqual(len(fake.requests), 5)  # write, editor (rejects), write, editor, viral QC
        self.assertIn("the tip is too vague", fake.requests[2][2]["input"])
        self.assertIn("More money episodes", fake.requests[0][2]["input"])
        for _, _, body in fake.requests:  # the writer and both judges know that a gadget cannot talk
            self.assertIn(brain.SPEAKER_RULE, body["input"])
        # The writer studies today's viral titles, and the upload will carry their hashtags
        self.assertIn("Papa ne AC band kar diya 😂 (1.2M views, 47 s)", fake.requests[0][2]["input"])
        self.assertIn("#hindicartoon", fake.requests[0][2]["input"])
        self.assertEqual(result["viral_hashtags"], ["#HindiCartoon"])

    def test_viral_qc_rewrites_weak_episodes_and_keeps_recurring_stars(self):
        fake = FakeGemini([GOOD, GOOD], viral=[WEAK])
        entries = [{"pillar": "career", "topic": "A resume with a typo", "title": "Resume ki galti"},
                   {"pillar": "english", "topic": "Saying I am agree at work", "title": "I am agree?"}]
        result = run.create_story(fake, self.chart(), entries)
        self.assertIn(result["pillar"], config.MASS_PILLARS)
        self.assertEqual(result["cast_seed"], config.RECURRING_CAST_SEEDS[result["pillar"]])
        self.assertEqual(len(fake.requests), 6)  # the weak first draft was rewritten
        self.assertIn("open on the fight, not the setup", fake.requests[3][2]["input"])
        self.assertIn("millions of", fake.requests[2][2]["input"])  # the judge compares with million-view Shorts

    def test_a_never_viral_slot_posts_the_best_draft_only_if_it_is_decent(self):
        decent = {**WEAK, "hook": 7, "relatable": 7, "emotion": 7, "escalation": 7, "ending": 7, "title": 7}
        fake = FakeGemini([GOOD] * config.MAX_ATTEMPTS, viral=[decent] + [WEAK] * (config.MAX_ATTEMPTS - 1))
        self.assertEqual(run.create_story(fake, self.chart(), [])["topic"], SAMPLE["topic"])
        fake = FakeGemini([GOOD] * config.MAX_ATTEMPTS, viral=[WEAK] * config.MAX_ATTEMPTS)
        with self.assertRaises(RuntimeError):
            run.create_story(fake, self.chart(), [])  # nothing good enough: the slot is skipped

    def test_a_draft_that_came_close_is_improved_not_thrown_away(self):
        close = {"hook": 7, "relatable": 7, "emotion": 6, "escalation": 6, "ending": 6, "title": 7,
                 "fixes": ["end on the chappal, not on a smile"]}  # averages 6.5
        fake = FakeGemini([GOOD, GOOD], viral=[close])
        result = run.create_story(fake, self.chart(), [])
        self.assertEqual((result["episode"], result["viral_hashtags"]), (1, ["#HindiCartoon"]))
        prompt = fake.requests[3][2]["input"]  # write, editor, viral QC, then the repair
        self.assertIn("- end on the chappal, not on a smile", prompt)
        self.assertIn(SAMPLE["scenes"][0]["voice_text"], prompt)  # the writer sees its own lines
        for rule in (brain.SPEAKER_RULE, brain.NAME_RULE):
            self.assertIn(rule, prompt)
        # The mark to post stays the same: a draft that only ever comes close leaves the slot empty
        fake = FakeGemini([GOOD] * config.MAX_ATTEMPTS, viral=[close] * config.MAX_ATTEMPTS)
        with self.assertRaises(RuntimeError):
            run.create_story(fake, self.chart(), [])
        writing = [body["input"] for _, _, body in fake.requests
                   if "scenes" in body["response_format"]["schema"]["properties"]]
        self.assertEqual(["<draft>" in text for text in writing], [False, True, False])  # no gain: then a new story

    def test_a_gag_that_is_only_too_long_is_shortened(self):
        gag = config.GAG_FORMAT
        with mock.patch.object(history, "next_format", return_value=gag):
            fake = FakeGemini([])
            with self.assertRaises(RuntimeError):
                run.create_story(fake, self.chart(), [])  # the fake always answers with the long sample story
        first, second = (body["input"] for _, _, body in fake.requests[:2])
        self.assertIn("15 to 28 words", first)
        self.assertNotIn("50 to 70 words", first)  # one word count, not two that disagree
        self.assertIn("<draft>", second)
        self.assertIn("- voice script should be 15 to 28 words", second)
        for text in (first, second):
            self.assertNotIn("whatsapp", text.lower())  # never suggest a name that the checks refuse
        self.assertFalse(run.fixable(["blocked word or topic: Swiggy", "voice script should be 15 to 28 words"]))
        self.assertFalse(run.fixable(["story too similar to an earlier Short: X; write a completely different one"]))

    def test_a_misspelled_word_on_screen_is_corrected(self):
        slips = [{"wrong": "Karunga", "right": "karoonga"},
                 {"wrong": "hazaar", "right": "bazaar"},  # another word: refused
                 {"wrong": "shuru", "right": "shuri"}]  # another ending: refused
        fake = FakeGemini([{**GOOD, "misspelled": slips}])
        lines = [scene["caption"] for scene in run.create_story(fake, self.chart(), [])["scenes"]]
        self.assertIn("Bas paanch minute aur... phir padhai shuru karoonga.", lines)
        self.assertIn("Teen saal mein hazaar reels! Aur ek bhi kitaab poori nahi?", lines)
        self.assertIn("shuru karoonga", fake.requests[2][2]["input"])  # the viral judge reads the corrected line
        fake = FakeGemini([{**GOOD, "misspelled": ["karunga"]}])  # an odd answer never costs the draft
        self.assertEqual(run.create_story(fake, self.chart(), [])["scenes"], SAMPLE["scenes"])

    def test_part_twos_are_switched_off(self):
        from autopilot import strategy

        rows = [{"title": title, "topic": title, "pillar": "", "views": views}
                for title, views in (("Bunty hit", 1100), ("A", 55), ("B", 54), ("C", 20))]
        sequel = strategy.pick_sequel(rows, [])
        self.assertEqual((sequel["title"], sequel["pillar"]), ("Bunty hit", "comedy"))
        self.assertFalse(config.MAKE_PART_TWOS)  # both Part 2s flopped; hits get fresh stand-alone stories
        fake = FakeGemini([GOOD])
        result = run.create_story(fake, self.chart(), [], {"sequel": sequel})  # an old saved Part 2 plan
        self.assertEqual(result["sequel_of"], "")
        self.assertNotIn("PART 2 of our best-performing", fake.requests[0][2]["input"])
        self.assertEqual(config.STRATEGY_DAYS, 1)  # the review runs every day

    def test_recent_hits_steer_the_next_stories(self):
        from autopilot import strategy

        rows = [{"title": title, "topic": title + " story", "pillar": "", "views": views, "days_live": days}
                for title, views, days in (("Interview hit", 857, 1), ("Old hit", 900, 20), ("A", 88, 2),
                                           ("B", 116, 3), ("C", 120, 4))]
        winners = strategy.pick_winners(rows)
        self.assertEqual([w["title"] for w in winners], ["Interview hit"])  # the 20-day-old hit no longer steers
        fake = FakeGemini([GOOD])
        run.create_story(fake, self.chart(), [], {"plan": "Lean into careers", "winners": winners})
        prompt = fake.requests[0][2]["input"]
        self.assertIn("Lean into careers", prompt)
        self.assertIn("Interview hit (857 views)", prompt)
        self.assertIn("burning question", prompt)  # question-first or action-first opening

    def test_weak_episode_is_never_published(self):
        fake = FakeGemini([{"approved": True, "score": 4, "problems": []}] * config.MAX_ATTEMPTS)
        with self.assertRaises(RuntimeError):
            run.create_story(fake, self.chart(), [])

    def test_repeat_is_rejected_before_the_editor(self):
        entries = [{"topic": SAMPLE["topic"], "title": SAMPLE["title"], "format": "mistake_fix", "sources": []}]
        fake = FakeGemini([])
        with self.assertRaises(RuntimeError):
            run.create_story(fake, self.chart(), entries)
        self.assertTrue(all("scenes" in body["response_format"]["schema"]["properties"]
                            for _, _, body in fake.requests))  # editor never asked


class Video(unittest.TestCase):
    def test_frames_draw_for_every_setting_action_emotion_and_card(self):
        stage = render.Stage(full_story())
        for setting in config.SETTINGS:
            for index, (action, emotion) in enumerate(zip(config.ACTIONS, config.EMOTIONS)):
                card = CARDS[config.CARD_KINDS[index % len(config.CARD_KINDS)]]
                for speaker in ("learner", "guide", "narrator"):
                    scene = {"speaker": speaker, "caption": "Test line ₹ 500 \U0001F600", "emotion": emotion,
                             "action": action, "setting": setting, "card": card}
                    image = render.draw_scene(stage, scene, .4, 2.0, .7, 1.0, 30.0, False)
                    self.assertEqual(image.size, (config.WIDTH, config.HEIGHT))

    def test_no_black_opening_and_short_length(self):
        bad = story()
        bad["scenes"][0] = {**bad["scenes"][-1]}
        self.assertIn("scene 1 must not be black", " ".join(quality.problems(bad)))
        long = story()
        long["scenes"][1]["voice_text"] += " " + " ".join(["शब्द"] * 40)
        self.assertIn("50 to 70 words", " ".join(quality.problems(long)))
        self.assertEqual(quality.problems(story()), [])  # the sample story fits the new 20 to 28 second length
        narrated = story()
        narrated["scenes"][0] = {**narrated["scenes"][0], "speaker": "narrator"}
        self.assertIn("not the narrator", " ".join(quality.problems(narrated)))

    def test_opening_starts_on_the_first_word_with_big_hook_words(self):
        import numpy as np

        from autopilot import voice

        rate = config.TTS_SAMPLE_RATE
        audio = np.concatenate([np.zeros(rate // 2, dtype=np.float32), np.ones(rate, dtype=np.float32) * .5])
        self.assertLess(len(audio) - len(voice.trim_start(audio)), rate // 2 + 1)
        self.assertLess(len(voice.trim_start(audio)), len(audio) - rate // 3)  # the half-second lead-in is gone
        self.assertEqual(render.hook_words(full_story()), "1000 REELS, 0 KITAAB")
        stage = render.Stage(full_story())
        first = full_story()["scenes"][0]
        box = (60, 260, config.WIDTH - 60, 340)
        hooked = render.draw_scene(stage, first, .1, 2.0, .5, .1, 25.0, True).crop(box)
        later = render.draw_scene(stage, first, .1, 2.0, .5, 3.0, 25.0, True).crop(box)
        self.assertNotEqual(list(hooked.getdata()), list(later.getdata()))  # big hook words only on the opening
        # A long hook shrinks to fit 2 lines instead of losing its last word
        for hook in ("COOKER KYUN CHILLATA?", "MUMMY NE PAKDA PHONE", "1000 REELS, 0 KITAAB"):
            font, lines = render.hook_lines({**full_story(), "thumbnail_text": hook})
            self.assertEqual(" ".join(lines), hook)
            self.assertLessEqual(len(lines), 2)
            self.assertGreaterEqual(font.size, 72)
        self.assertEqual(render.hook_lines({**full_story(), "thumbnail_text": "FAN ULTA?"})[0].size, 118)  # short: full size

    def test_every_short_ends_with_thank_you_and_subscribe(self):
        from autopilot import voice

        sample = full_story()
        with mock.patch.object(config, "TTS_PROVIDER", "dry"):
            clips = voice.synthesize(sample)
        self.assertEqual(len(clips), len(sample["scenes"]) + 1)  # one extra clip for the spoken thank-you
        self.assertIn("subscribe", config.OUTRO_VOICE.lower())
        audio, durations = render.mix_audio(clips, sample, 1, config.TTS_SAMPLE_RATE)
        self.assertEqual(len(durations), len(sample["scenes"]) + 1)
        stage = render.Stage(sample)
        card = render.draw_outro(stage, 1.0, 2.5, .5, 30.0, 31.0)
        self.assertEqual(card.size, (config.WIDTH, config.HEIGHT))
        red = card.getpixel((config.WIDTH // 2, render.CAPTION_Y + 60 - 50))  # above the white word
        self.assertEqual(red, render.SUBSCRIBE_RED)  # the big red Subscribe button

    def test_custom_thumbnail_is_fresh_art_under_two_megabytes(self):
        from PIL import Image

        from autopilot import story_thumb

        with tempfile.TemporaryDirectory() as folder:
            path = story_thumb.make(full_story(), Path(folder) / "thumb.jpg")
            self.assertLess(path.stat().st_size, 2_000_000)
            with Image.open(path) as image:
                self.assertEqual(image.size, (config.WIDTH, config.HEIGHT))
                top = image.convert("RGB").crop((60, 150, config.WIDTH - 60, 330))
                self.assertTrue(any(r > 230 and g > 200 and b < 90 for r, g, b in top.getdata()))  # yellow hook words
        self.assertEqual(story_thumb.hook_text(full_story()), "1000 REELS, 0 KITAAB")
        bad = story()
        bad["thumbnail_text"] = "SHOCKING SECRET REVEALED NOW"
        self.assertIn("thumbnail_text", " ".join(quality.problems(bad)))

    def test_thumbnail_failure_never_stops_the_run(self):
        class Refusing:
            def thumbnails(self):
                raise RuntimeError("custom thumbnails are not allowed for this channel yet")

        self.assertFalse(youtube.set_thumbnail(Refusing(), "abc", Path("x.jpg")))

    def test_black_opening_line(self):
        stage = render.Stage(full_story())
        scene = full_story()["scenes"][-1]  # the black closing line
        image = render.draw_scene(stage, scene, 1.5, 3.0, 0, 1.5, 30.0, True)
        self.assertLess(sum(image.getpixel((40, 700))), 60)  # black screen, no scenery
        band = image.crop((60, int(config.HEIGHT * .3), config.WIDTH - 60, int(config.HEIGHT * .6))).convert("L")
        self.assertGreater(band.getextrema()[1], 200)  # the white line is there
        quiet = render.draw_scene(stage, scene, .01, 3.0, 0, .01, 30.0, True)
        self.assertLess(quiet.crop((60, int(config.HEIGHT * .3), config.WIDTH - 60,
                                    int(config.HEIGHT * .6))).convert("L").getextrema()[1], 80)  # fades in

    def test_cards_show_on_screen(self):
        stage = render.Stage(full_story())
        for kind, card in CARDS.items():
            if kind == "none":
                continue
            scene = {"speaker": "guide", "caption": "Dekho", "emotion": "happy", "action": "idle",
                     "setting": "studio", "card": card}
            image = render.draw_scene(stage, scene, 1.9, 2.0, .3, 10.0, 30.0, False)
            corner = image.getpixel((render.SAFE_LEFT + 10, render.CARD_TOP + 120))
            self.assertGreater(sum(corner), 760, kind)  # the white card is there
            self.assertEqual(render.card_rows(card, 2.0)[0]["text"][0], render.screen_text(card["lines"][0]))

    def test_every_hair_style_draws(self):
        from PIL import Image

        import random

        rng = random.Random(5)
        base = cast._human(rng, "female", False, set(), set())
        animal = cast._animal(rng, "male", set(), set())
        robot = cast._robot(rng, "female", set(), set())
        looks = [{**base, "hair": style, "outfit": outfit, "head": head, "eyes": eyes, "nose": nose,
                  "glasses": True, "headphones": True, "beard": True, "moustache": True, "scarf": True,
                  "freckles": True, "bindi": True, "earrings": True, "lashes": True}
                 for style, outfit, head, eyes, nose in zip(
                     ("spiky", "short", "sidepart", "curly", "afro", "mohawk", "cap", "topknot", "ponytail", "long",
                      "bob", "bun", "braid", "bald"),
                     ("tee", "hoodie", "shirt_tie", "jacket", "stripes", "kurta", "saree") * 2,
                     ("round", "oval", "wide") * 5, ("big", "normal", "sleepy") * 5, ("dot", "button", "long") * 5)]
        looks += [{**animal, "species": species, "glasses": True, "headphones": True} for species in cast.SPECIES]
        looks.append(robot)
        for who in looks:
            for emotion, action, talk, blink in (("happy", "wave", .6, False), ("angry", "facepalm", 0, False),
                                                 ("shocked", "idle", .3, False), ("sad", "idle", 0, True),
                                                 ("smug", "idle", 0, False), ("confused", "idle", 0, False)):
                layer = Image.new("RGBA", (config.WIDTH, config.HEIGHT), (0, 0, 0, 0))
                top = render.draw_person(layer, who, 500, 1350, 1.3, emotion, talk, 0, blink, action, 1.0)
                self.assertIsNotNone(layer.getbbox(), who.get("species") or who.get("hair") or who["kind"])
                self.assertLess(top[1], 1350)

    def test_step_numbers_are_not_shown_twice(self):
        rows = render.card_rows({"kind": "steps", "heading": "3 steps", "lines": ["1. Role do", "Step 2: Context", "3) Task"]}, 3.0)
        self.assertEqual([row["text"][0] for row in rows], ["Role do", "Context", "Task"])

    def test_character_sheet(self):
        from autopilot import sheet

        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "characters.png"
            sheet.main(str(path), 4)
            self.assertTrue(path.exists())

    def test_screen_text_drops_what_the_font_cannot_draw(self):
        self.assertEqual(render.screen_text("Bachat ₹500 \U0001F4B8"), "Bachat Rs 500")

    def test_transition_and_punchline_frames(self):
        from PIL import Image

        stage = render.Stage(full_story())
        before = {"speaker": "learner", "caption": "Pehle", "emotion": "happy", "action": "idle", "setting": "home"}
        scene = {"speaker": "guide", "caption": "Ab samjhe", "emotion": "shocked", "action": "shake",
                 "setting": "park"}
        # a change of place is a whip pan: the last shot (plain red here) rushes off as the new place rushes in
        old = Image.new("RGB", (config.WIDTH, config.HEIGHT), (250, 20, 20))
        handoff = {"view": old, "camera": (1.0, 540.0, 960.0), "drawn": {}, "effects": {}}

        def whip(t):
            return render.draw_scene(stage, scene, t, 2.0, .5, 10.0, 30.0, False, before, False, None, handoff)

        r, g, _ = whip(.01).getpixel((300, 700))
        self.assertTrue(r > 200 and g < 80)  # it starts on the old place...
        middle = whip(render.WHIP_SECONDS / 2)
        r, g, _ = middle.getpixel((150, 700))
        self.assertTrue(r > 200 and g < 80)  # ...half way, the old place is leaving on the left...
        self.assertNotEqual(middle.getpixel((930, 700)), middle.getpixel((150, 700)))  # ...the new one coming in
        self.assertNotEqual(whip(render.WHIP_SECONDS + .05).getpixel((300, 700)), (250, 20, 20))  # then only new
        punch = render.draw_scene(stage, scene, 1.9, 2.0, .5, 29.9, 30.0, False, scene, True)
        self.assertEqual(punch.size, (config.WIDTH, config.HEIGHT))
        zoom, *_ = render.camera(stage, scene, 1.9, 2.0, False, True)
        self.assertGreater(zoom, 1.3)  # a zoom onto the face for the punchline
        calm = {**scene, "emotion": "neutral", "action": "idle"}
        wide, *_ = render.camera(stage, calm, .5, 4.0, False, False)
        close, *_ = render.camera(stage, calm, 2.4, 4.0, False, False)
        self.assertGreater(close - wide, .15)  # the close-up...
        shots = [render.camera(stage, calm, frame / config.FPS, 6.0, False, False) for frame in range(180)]
        jumps = [max(abs(b[0] - a[0]) * 300, abs(b[1] - a[1]), abs(b[2] - a[2])) for a, b in zip(shots, shots[1:])]
        self.assertLess(max(jumps), 25)  # ...is reached by gliding there, never by a hard cut

    def test_mouth_follows_speech_loudness(self):
        rate = config.TTS_SAMPLE_RATE
        clip = np.concatenate([np.zeros(rate // 2), np.sin(np.arange(rate // 2) / 5) * .5]).astype(np.float32)
        track = render.mouth_track(clip, rate, config.FPS)
        self.assertLess(track[:10].max(), .1)
        self.assertGreater(track[-10:].mean(), .5)

    def test_audio_has_sound_effects_and_matches_scenes(self):
        rate = config.TTS_SAMPLE_RATE
        clips = [np.zeros(rate, dtype=np.float32) for _ in SAMPLE["scenes"]]
        audio, durations = render.mix_audio(clips, SAMPLE, 1, rate)
        self.assertEqual(len(durations), len(SAMPLE["scenes"]))
        self.assertGreater(np.abs(audio).max(), 1000)
        self.assertLessEqual(np.abs(audio).max(), 32767)

    def test_a_sound_hit_lands_at_least_every_two_and_a_half_seconds(self):
        rate = config.TTS_SAMPLE_RATE
        story = full_story()
        durations = [3.0] * len(story["scenes"])
        starts = np.cumsum([0] + durations[:-1])
        times = sorted(start for start, _ in render.sound_cues(story, starts, durations, rate))
        spoken = [t for t in times if t < starts[-1]]  # up to the black ending
        gaps = np.diff([0.0, *spoken, starts[-1]])
        self.assertLessEqual(max(gaps), 2.5)
        stickers = [i for i, scene in enumerate(story["scenes"]) if render.shows_sticker(scene, i == 0)]
        self.assertTrue(stickers)  # the saved script has pop-up keywords
        self.assertNotIn(0, stickers)  # the first scene shows the hook words instead

    def test_comedy_moments_headline_and_clean_tags(self):
        rate = config.TTS_SAMPLE_RATE
        story = full_story()
        story["scenes"][1].update(emotion="shocked", setting="home")
        story["scenes"][2].update(emotion="sad", action="idle")
        durations = [3.0] * len(story["scenes"])
        starts = np.cumsum([0] + durations[:-1])
        sounds = [sound for _, sound in render.sound_cues(story, starts, durations, rate)]
        for comic in (render.rimshot(rate), render.record_scratch(rate)):
            self.assertTrue(any(sound is comic for sound in sounds))
        self.assertEqual(render.shock_scene(story), 1)
        # the shocked line's last word echoes, and the scene grows to make room for it
        voice = np.sin(np.arange(rate) * .2).astype(np.float32) * .5
        clips = [voice.copy() for _ in story["scenes"]]
        _, plain = render.mix_audio(clips, {**story, "scenes": [{**s, "emotion": "happy"} for s in story["scenes"]]},
                                    1, rate)
        _, echoed = render.mix_audio(clips, story, 1, rate)
        self.assertGreater(echoed[1], plain[1] + .5)
        self.assertAlmostEqual(echoed[2], plain[2])
        # the joke's headline stays on top through the whole video, not only the opening
        stage = render.Stage(story)
        scene = {**story["scenes"][1], "card": {"kind": "none", "heading": "", "lines": []}}
        frame = render.draw_scene(stage, scene, 1.0, 3.0, 0, 8.0, 30.0, False)
        band = frame.crop((render.SAFE_LEFT, render.HEADLINE_TOP + 10, render.SAFE_RIGHT,
                           render.HEADLINE_TOP + 140)).convert("L")
        self.assertGreater(band.getextrema()[1], 200)  # bright headline words on the dark plate
        tags = youtube.search_tags({**SAMPLE, "tags": ["viral", "shorts feed", "ytshorts", "Trending",
                                                       "office mein boss"]}, [])
        self.assertIn("office mein boss", tags)
        self.assertFalse({"viral", "shorts feed", "ytshorts", "trending"} & {t.lower() for t in tags})

    def test_slapstick_gags_draw_and_sound(self):
        rate = config.TTS_SAMPLE_RATE
        demo = json.loads((config.ROOT / "fixtures" / "sample-gag.json").read_text(encoding="utf-8"))
        count = len(demo["scenes"])
        last = count - 1
        self.assertEqual(demo["scenes"][last]["gag"], "lightning")  # the liar is struck on his last word
        voice = np.sin(np.arange(rate) * .2).astype(np.float32) * .5
        plain = {**demo, "scenes": [{**s, "gag": "none"} for s in demo["scenes"]]}
        _, without = render.mix_audio([voice] * count, plain, 1, rate)
        _, durations = render.mix_audio([voice] * count, demo, 1, rate)
        self.assertAlmostEqual(durations[last], without[last] + render.GAG_HOLD, places=2)  # time for the slapstick
        starts = np.cumsum([0] + durations[:-1])
        sounds = [sound for _, sound in render.sound_cues(demo, starts, durations, rate)]
        for comic in (render.zap(rate), render.soul_rise(rate), render.shades_whoosh(rate)):
            self.assertTrue(any(sound.shape == comic.shape for sound in sounds))
        self.assertFalse(any(sound is render.rimshot(rate) for sound in sounds))  # the lightning is the punchline
        for gag in config.GAGS[1:]:
            self.assertTrue(render.gag_sounds(gag, 2.0, rate))  # every gag has its own sounds
        stage = render.Stage(demo)
        beat = render.gag_beat(durations[last])
        for gag in config.GAGS[1:]:
            scene = {**demo["scenes"][last], "gag": gag}
            for moment in (beat - .3, beat + .03, beat + .2, beat + .6, beat + 1.0):
                frame = render.draw_scene(stage, scene, moment, durations[last], 0, 8.0, 12.0, False, last=True)
                self.assertEqual(frame.size, (render.W, render.H))
        for moment in (beat - .2, beat + .2, beat + .8):  # the storm gathers, the bolt strikes, the liar smokes
            hit = render.draw_scene(stage, demo["scenes"][last], moment, durations[last], 0, 8.0, 12.0, False,
                                    last=True)
            calm = render.draw_scene(stage, plain["scenes"][last], moment, durations[last], 0, 8.0, 12.0, False,
                                     last=True)
            self.assertNotEqual(hit.tobytes(), calm.tobytes())
        # a gag stops the move where it lands: a chased runner, or a dancer, no longer moves after the hit
        chase = {**demo["scenes"][last], "action": "run_around", "gag": "chappal"}
        for scene in (chase, demo["scenes"][last]):
            stopped = [render.acting_pose(stage, "learner", scene, beat + k, durations[last], 0, 9.0, beat)
                       for k in (.1, .5)]
            self.assertEqual(stopped[0]["dx"], stopped[1]["dx"])
            self.assertEqual(stopped[0]["stride"], 0.0)
        too_many = {**demo, "scenes": [{**s, "gag": "chappal"} for s in demo["scenes"]]}
        self.assertIn("use at most 2 slapstick gags", quality.problems(too_many))

    def test_characters_act_with_their_whole_body(self):
        import hashlib

        from PIL import Image

        def fingerprint(image):
            return hashlib.md5(image.tobytes()).hexdigest()

        rate = config.TTS_SAMPLE_RATE
        demo = json.loads((config.ROOT / "fixtures" / "sample-gag.json").read_text(encoding="utf-8"))
        stage = render.Stage(demo)
        who = stage.looks["learner"]
        # every gesture is its own pose: arms bend at the elbow to reach it
        gestures = ("rest", "explain", "point", "hips", "cross", "cheeks", "hands_up", "belly", "scratch", "shrug",
                    "fist", "dance", "run", "clap", "wave", "facepalm", "droop")
        drawn = set()
        for gesture in gestures:
            layer = Image.new("RGBA", (render.W, render.H), (0, 0, 0, 0))
            render.draw_person(layer, who, 500, 1350, 1.3, "happy", .5, 0, False, "idle", 1.0,
                               {"gesture": gesture, "facing": 1})
            drawn.add(fingerprint(layer))
        self.assertEqual(len(drawn), len(gestures))
        # running legs: every step of the cycle is a different leg pose
        legs = set()
        for phase in (0.0, 1.5, 3.0, 4.5):
            layer = Image.new("RGBA", (render.W, render.H), (0, 0, 0, 0))
            render.draw_person(layer, who, 500, 1350, 1.3, "shocked", .5, 1, False, "run_around", 1.0,
                               {"gesture": "run", "stride": 1.0, "phase": phase, "facing": 1})
            legs.add(fingerprint(layer.crop((0, 1150, render.W, 1400))))
        self.assertEqual(len(legs), 4)
        # the chase: really crosses the room, leaning into the run, legs going
        chase = {**demo["scenes"][-1], "emotion": "shocked", "action": "run_around", "gag": "none"}
        poses = [render.acting_pose(stage, "learner", chase, t, 3.0, .5, 10 + t) for t in (0.0, .4, .8, 1.2)]
        self.assertTrue(all(p["stride"] > .9 and abs(p["lean"]) > 10 for p in poses))
        self.assertGreater(max(p["dx"] for p in poses) - min(p["dx"] for p in poses), 300)
        run_in = [render.acting_pose(stage, "guide", {**chase, "speaker": "guide", "action": "run_in"}, t, 3.0, .5, t)
                  for t in (0.0, 1.2)]
        self.assertGreater(run_in[0]["dx"], 300)  # starts off-screen on the right...
        self.assertEqual(run_in[1]["dx"], 0)  # ...and skids to a stop on its spot
        skid = [render.acting_pose(stage, "learner", {**chase, "action": "run_in"}, f / config.FPS, 3.0, .5, 1.0)
                for f in range(15, 40)]
        self.assertLess(max(abs(b["lean"] - a["lean"]) for a, b in zip(skid, skid[1:])), 14)  # rocks back, no snap
        self.assertLess(max(abs(b["stride"] - a["stride"]) for a, b in zip(skid, skid[1:])), .5)  # legs wind down
        away = render.acting_pose(stage, "learner", {**chase, "action": "run_away"}, 2.9, 3.0, .5, 3.0)
        self.assertLess(stage.home["learner"] + away["dx"], 0)  # bolted off the left edge
        # the listener reacts with the body; without a reaction it follows the line
        brag = {**demo["scenes"][-1], "emotion": "smug", "action": "idle", "reaction": "shocked", "gag": "none"}
        listener = render.acting_pose(stage, "guide", brag, .5, 2.0, 0, 5.0)
        self.assertEqual((listener["emotion"], listener["gesture"]), ("shocked", "cheeks"))
        quiet = {key: value for key, value in brag.items() if key != "reaction"}
        self.assertEqual(render.acting_pose(stage, "guide", quiet, .5, 2.0, 0, 5.0)["gesture"], "shrug")
        self.assertEqual(render.acting_pose(stage, "learner", brag, .5, 2.0, .5, 5.0)["gesture"], "cross")
        # leaning pivots on the feet
        layer = Image.new("RGBA", (render.W, render.H), (0, 0, 0, 0))
        render.draw_person(layer, who, 500, 1350, 1.3, "happy", 0, 0, False, "idle", 1.0)
        straight, leaning = (Image.new("RGBA", (render.W, render.H), (0, 0, 0, 0)) for _ in range(2))
        render._place(straight, layer, 1.0)
        render._place(leaning, layer, 1.0, 15, 500)
        self.assertGreater(leaning.getbbox()[2], straight.getbbox()[2] + 60)  # the head leans right
        self.assertLess(abs(leaning.getbbox()[3] - straight.getbbox()[3]), 45)  # the feet stay on the floor
        # the runner is drawn last, so it passes in FRONT of the friend instead of vanishing behind him
        order, real = [], render.draw_person

        def spy(layer, who, *args, **kwargs):
            order.append(who["name"])
            return real(layer, who, *args, **kwargs)

        with mock.patch.object(render, "draw_person", spy):
            render.draw_scene(stage, chase, .5, 3.0, 0, .5, 20.0, False)
        self.assertEqual(order[-1], stage.looks["learner"]["name"])
        # every new action draws, and has its own sounds
        for action in ("dance", "point", "run_in", "run_away", "run_around", "celebrate"):
            for t in (.1, .8, 1.7):
                frame = render.draw_scene(stage, {**brag, "action": action}, t, 2.0, .5, 3.0 + t, 20.0, False)
                self.assertEqual(frame.size, (render.W, render.H))
        dancing = next(scene for scene in demo["scenes"] if scene["action"] == "dance")
        dance = render.action_sounds(dancing, 0.0, 2.0, rate)
        self.assertTrue(any(sound is render.dhol_hit(rate, True) for _, sound in dance))
        steps = render.action_sounds(chase, 0.0, 2.0, rate)
        self.assertGreater(sum(sound is render.footstep(rate) for _, sound in steps), 8)
        skids = render.action_sounds({**chase, "action": "run_in"}, 0.0, 2.0, rate)
        self.assertTrue(any(sound is render.skid(rate) for _, sound in skids))
        self.assertEqual(quality.problems(demo), [])  # the 4-scene demo is a valid quick gag

    def test_new_effects_and_lines_that_flow_into_each_other(self):
        from PIL import Image, ImageDraw

        rate = config.TTS_SAMPLE_RATE
        demo = json.loads((config.ROOT / "fixtures" / "sample-gag.json").read_text(encoding="utf-8"))
        stage = render.Stage(demo)
        # each emotion puts its own effect on the face: sunglasses drop onto a smug one
        pose = {"gesture": "rest", "facing": 1}
        layer = Image.new("RGBA", (render.W, render.H), (0, 0, 0, 0))
        render.draw_person(layer, stage.looks["learner"], 500, 1350, 1.3, "smug", 0, 0, False, "idle", 1.0, pose)
        face, plain = pose["face"], layer.copy()
        render.draw_face_fx(layer, face, "smug", 1.0, render.shades_drop(1.0))
        spot = (int(face["x"] - face["eye_dx"] - 14 * face["es"]), int(face["eye_y"] - 18 * face["es"]))
        self.assertEqual(layer.getpixel(spot)[:3], (14, 12, 18))  # the dark lens is over the eye
        self.assertEqual(render.shades_drop(0.0), 0.0)  # they start above the head
        faces = {plain.tobytes()}
        for emotion in ("laughing", "angry", "shocked", "confused"):  # tears, anger vein, flying sweat, one drop
            marked = plain.copy()
            render.draw_face_fx(marked, face, emotion, .3)
            faces.add(marked.tobytes())
        self.assertEqual(len(faces), 5)
        # ...and its own symbol over the head: "!", "?", HA letters, hearts, a rain cloud, sparkles
        blank = Image.new("RGB", (render.W, render.H), (40, 40, 40))
        shown = set()
        for emotion in config.EMOTIONS:
            canvas = blank.copy()
            render.draw_reaction(ImageDraw.Draw(canvas, "RGBA"), 400, 700, emotion, .6, 1.0)
            if canvas.tobytes() != blank.tobytes():
                shown.add(emotion)
        self.assertEqual(shown, {"shocked", "confused", "laughing", "happy", "sad", "smug"})
        # a new line carries on from the last: the runner starts where he was and walks back to his spot, and the
        # camera starts exactly where it stopped
        chase = {**demo["scenes"][-1], "emotion": "shocked", "action": "run_around", "gag": "none", "sticker": ""}
        warning = {**demo["scenes"][1], "sticker": ""}  # Foxy speaks, Tanmay listens
        ended = {}
        render.draw_scene(stage, chase, 1.2, 3.0, 0, 5.0, 20.0, False, None, False, None, None, ended)
        ran_to = ended["drawn"]["learner"]["dx"]
        self.assertGreater(abs(ran_to), 150)
        start, settled = {}, {}
        render.draw_scene(stage, warning, 0.0, 2.0, 0, 5.1, 20.0, False, chase, False, None, ended, start)
        render.draw_scene(stage, warning, render.SETTLE_SECONDS, 2.0, 0, 5.5, 20.0, False, chase, False, None, ended,
                          settled)
        self.assertAlmostEqual(start["drawn"]["learner"]["dx"], ran_to, delta=1)
        self.assertEqual(settled["drawn"]["learner"]["dx"], 0)
        self.assertEqual(start["camera"], ended["camera"])
        # the soul floats out after "Kya?! Kal exam?!", then sinks back in as the next line starts
        shocked = demo["scenes"][2]
        out, back, gone = {}, {}, {}
        render.draw_scene(stage, shocked, 2.03, 2.5, 0, 6.0, 20.0, False, demo["scenes"][1], False, None, None, out)
        self.assertGreater(out["effects"]["learner"]["soul"], 200)
        for t, memo in ((.2, back), (render.SETTLE_SECONDS, gone)):
            render.draw_scene(stage, demo["scenes"][3], t, 3.0, .5, 6.2 + t, 20.0, False, shocked, True, None, out,
                              memo)
        self.assertTrue(0 < back["effects"]["learner"]["soul"] < out["effects"]["learner"]["soul"])
        self.assertEqual(gone["effects"]["learner"]["soul"], 0)
        # the whole video: every line after the first is handed the last frame of the line before, and the story
        # dissolves into the thank-you card instead of cutting to it
        clips = [np.zeros(int(rate * .35), dtype=np.float32) for _ in range(len(demo["scenes"]) + 1)]
        frames, handoffs, real = [], [], render.draw_scene

        def spy(*args):
            handoffs.append(args[11])
            return real(*args)

        class Encoder:
            def __init__(self, *_, **__):
                self.stdin = self

            def write(self, data):
                frames.append(np.frombuffer(data, np.uint8).reshape(render.H, render.W, 3)[::8, ::8].astype(np.int16))

            def close(self):
                pass

            def wait(self):
                return 0

        with tempfile.TemporaryDirectory() as folder, mock.patch.object(render.subprocess, "Popen", Encoder), \
                mock.patch.object(render, "draw_scene", spy), mock.patch.object(config, "MIN_SECONDS", 0):
            total = render.render(demo, clips, Path(folder) / "gag.mp4", rate)
        self.assertEqual(len(frames), int(total * config.FPS))
        passed = {id(h): h for h in handoffs if h is not None}
        self.assertEqual(len(passed), len(demo["scenes"]) - 1)
        self.assertTrue(all(h.get("view") is not None for h in passed.values()))
        _, durations = render.mix_audio(clips, demo, 1, rate)
        starts = list(np.cumsum([0] + durations[:-1]))
        outro = next(f for f in range(len(frames)) if f / config.FPS >= starts[-1])
        card = np.asarray(render.draw_outro(stage, 0.0, durations[-1], 0.0, outro / config.FPS, total))[::8, ::8]
        cut = np.abs(card.astype(int) - frames[outro - 1]).mean()
        self.assertLess(np.abs(frames[outro] - frames[outro - 1]).mean(), cut / 3)

    def test_horror_opens_on_a_one_second_flash_forward_of_the_scariest_picture(self):
        from types import SimpleNamespace

        stage = SimpleNamespace(horror=True, pictures={0: ["calm face"], 3: ["middle"], 6: ["ghost reveal"]})
        self.assertEqual(render.tease_picture(stage, 0, 0.0), ["ghost reveal"])
        self.assertEqual(render.tease_picture(stage, 0, render.TEASE_SECONDS - .05), ["ghost reveal"])
        self.assertIsNone(render.tease_picture(stage, 0, render.TEASE_SECONDS))  # then the story starts
        self.assertIsNone(render.tease_picture(stage, 1, 0.5))
        self.assertIsNone(render.tease_picture(SimpleNamespace(horror=False, pictures=stage.pictures), 0, 0.0))
        self.assertIsNone(render.tease_picture(SimpleNamespace(horror=True, pictures={}), 0, 0.0))  # 2D fallback
        # horror scripts are now about 25-30 seconds: an old 90-word script is too long
        horror = json.loads((config.ROOT / "fixtures" / "sample-horror.json").read_text(encoding="utf-8"))
        long_one = {**horror, "scenes": [{**scene, "voice_text": scene["voice_text"] + " " + "डर " * 4}
                                         for scene in horror["scenes"]]}
        self.assertTrue(any("45 to 65 words" in issue for issue in quality.problems(long_one)))

    def test_horror_sample_passes_and_gets_its_own_look_and_sound(self):
        from autopilot import art, series, voice

        horror = json.loads((config.ROOT / "fixtures" / "sample-horror.json").read_text(encoding="utf-8"))
        self.assertEqual(quality.problems(horror), [])
        gory = {**horror, "scenes": [{**horror["scenes"][0], "caption": "Farsh par khoon tha"}, *horror["scenes"][1:]]}
        self.assertTrue(any("gory" in issue for issue in quality.problems(gory)))
        true_claim = {**horror, "title": "Yeh true story hai, raat 3 baje 😨"}
        self.assertTrue(any("true" in issue for issue in quality.problems(true_claim)))
        # dark horror art, a red accent, the horror narrator and the "agar himmat hai" outro
        looks = cast.generate(horror["cast_seed"], "horror")["looks"]
        self.assertIn("dark atmospheric", art.scene_prompt(horror, horror["scenes"][1], looks))
        self.assertIn("Pixar", art.scene_prompt(SAMPLE, SAMPLE["scenes"][0],
                                                cast.generate(SAMPLE["cast_seed"], SAMPLE["pillar"])["looks"]))
        with mock.patch.dict(os.environ, {"CLOUDFLARE_ACCOUNT_ID": "a", "CLOUDFLARE_API_TOKEN": "t"}), \
                mock.patch.object(config, "ART_STYLE", "2d"):
            self.assertTrue(art.enabled("horror"))  # horror always gets pictures
            self.assertFalse(art.enabled("comedy"))
        self.assertEqual(voice.voice_for(horror)[0], config.HORROR_VOICE)
        self.assertIn("himmat", series.outro_voice(horror))
        stage = render.Stage(horror)
        self.assertEqual(stage.accent, render.HORROR_RED)
        frame = render.draw_scene(stage, horror["scenes"][2], 1.0, 3.0, 0, 5.0, 30.0, False)
        self.assertLess(np.asarray(frame).mean(), np.asarray(render.draw_scene(
            render.Stage(SAMPLE), SAMPLE["scenes"][2], 1.0, 3.0, 0, 5.0, 30.0, False)).mean())  # a night scene
        rate = config.TTS_SAMPLE_RATE
        durations = [3.0] * len(horror["scenes"])
        cues = render.sound_cues(horror, np.cumsum([0] + durations[:-1]), durations, rate)
        self.assertTrue(any(sound is render.boom(rate) for _, sound in cues))  # scares hit with a boom
        audio, _ = render.mix_audio([np.zeros(rate * 3, dtype=np.float32) for _ in horror["scenes"]], horror, 1, rate)
        self.assertGreater(np.abs(audio).max(), 1000)
        # real music: the music-box melody plays notes (bright, changing pitch), not only a low hum
        music = render.make_horror_music(5, 12.0, rate)
        self.assertEqual(len(music), 12 * rate)
        spectrum = np.abs(np.fft.rfft(music[rate * 3:rate * 9]))
        freqs = np.fft.rfftfreq(rate * 6, 1 / rate)
        self.assertGreater(spectrum[(freqs > 300) & (freqs < 1500)].sum(), spectrum[freqs < 120].sum() * .5)
        # no bindi in horror pictures (it drifted into a blood-like mark), and the style forbids face marks
        with_bindi = {role: {**look, "bindi": True} for role, look in looks.items()}
        prompt = art.scene_prompt(horror, horror["scenes"][1], with_bindi)
        self.assertNotIn("small bindi", prompt)
        self.assertIn("no red marks", prompt)

    def test_pop_up_keyword_is_drawn_in_its_scene(self):
        story = full_story()
        index = next(i for i, scene in enumerate(story["scenes"]) if render.shows_sticker(scene, i == 0))
        scene = story["scenes"][index]
        stage = render.Stage(story)
        with_sticker = render.draw_scene(stage, scene, 1.0, 3.0, 0, 5.0, 30.0, False)
        without = render.draw_scene(stage, {**scene, "sticker": ""}, 1.0, 3.0, 0, 5.0, 30.0, False)
        y = int(render.sticker_y(stage, 600, 150))
        band = lambda img: [img.getpixel((x, y)) for x in range(300, 780, 40)]  # noqa: E731
        self.assertNotEqual(band(with_sticker), band(without))
        # the longest one stays clear of the headline and its "wait for the end" line at every tilt
        top = (0, 0, render.W, render.HEADLINE_TOP + render.HEADLINE_HEIGHT)
        for t in (.3, .8, 1.4, 2.0, 2.8):
            long_one, none = (render.draw_scene(stage, {**scene, "sticker": text}, t, 3.0, 0, 5.0, 30.0, False)
                              for text in ("REAL MESSAGE HAI", ""))
            self.assertEqual(long_one.crop(top).tobytes(), none.crop(top).tobytes())
            self.assertNotEqual(long_one.tobytes(), none.tobytes())
        self.assertTrue(quality.problems({**story, "scenes": [{**s, "sticker": "BAHUT LAMBA STICKER HAI"}
                                                             for s in story["scenes"]]}))


class Pixar3D(unittest.TestCase):
    """The Pixar-style 3D look: pictures from the free Cloudflare models, with a safe fall back to 2D."""

    @staticmethod
    def picture_bytes(color=(200, 120, 60)) -> bytes:
        import io

        from PIL import Image

        buffer = io.BytesIO()
        Image.new("RGB", (1024, 1024), color).save(buffer, "JPEG")  # flux-1-schnell's square pictures
        return buffer.getvalue()

    def fake_cloudflare(self, fail_first=0):
        import base64

        test = self

        class Answer:
            def __init__(self, status, payload):
                self.status_code, self.payload, self.headers, self.text = status, payload, {}, "busy"

            def json(self):
                return self.payload

        class Session:
            calls = []

            def post(self, url, headers, timeout, json=None, files=None):
                Session.calls.append((url, json or {k: v[1] for k, v in files.items()}))
                if len(Session.calls) <= fail_first:
                    return Answer(500, {})
                return Answer(200, {"result": {"image": base64.b64encode(test.picture_bytes()).decode()}})

        return Session()

    def test_every_character_is_described_the_same_way_in_every_scene(self):
        sample = full_story()
        looks = cast.generate(sample["cast_seed"], sample.get("pillar", ""))["looks"]
        from autopilot import art

        prompts = [art.scene_prompt(sample, scene, looks) for scene in sample["scenes"]]
        for scene, prompt in zip(sample["scenes"], prompts):
            if scene["speaker"] in looks:
                line = art.describe_look(looks[scene["speaker"]], scene["speaker"])
                self.assertTrue(line.startswith(looks[scene["speaker"]]["name"]))
                self.assertIn(line, prompt)  # the same words for the same character, every time
                self.assertIn("always with", line)  # their signature item, so they stay recognisable
                close = art.scene_prompt(sample, scene, looks, reaction=True)
                self.assertIn("close-up", close)
                self.assertEqual(sum(art.describe_look(looks[r], r) in close for r in sample["cast"]), 1)
            described = [role for role in sample["cast"] if art.describe_look(looks[role], role) in prompt]
            self.assertLessEqual(len(described), 2)  # never all three: the model blends them into one face
        self.assertTrue(all("Pixar" in prompt and "No text" in prompt for prompt in prompts))
        self.assertTrue(all("maroon" not in art.describe_look(look) for look in looks.values()))
        # Words the free model's safety filter reads as NSFW (a whole test Short fell back to 2D over "adult body")
        for prompt in prompts + [art.safe_prompt(scene, looks) for scene in sample["scenes"]]:
            self.assertNotRegex(prompt.lower(), r"\badult|\bbody\b|\bchild|\bnude|\bsexy")

    def test_pictures_are_made_for_every_scene_but_black_ones(self):
        from autopilot import art

        sample = full_story()
        looks = cast.generate(sample["cast_seed"])["looks"]
        session = self.fake_cloudflare(fail_first=1)  # one busy answer is retried
        env = {"CLOUDFLARE_ACCOUNT_ID": "acct", "CLOUDFLARE_API_TOKEN": "tok"}
        with tempfile.TemporaryDirectory() as folder, mock.patch.dict(os.environ, env), \
                mock.patch("time.sleep"):
            pictures = art.paint_story(session, sample, looks, Path(folder))
            wanted = [i for i, scene in enumerate(sample["scenes"]) if scene["setting"] != "black"]
            self.assertEqual(sorted(pictures), wanted)
            from PIL import Image

            # main shot, plus a reaction close-up when ART_SHOTS_PER_SCENE is 2
            self.assertTrue(all(len(shots) == config.ART_SHOTS_PER_SCENE for shots in pictures.values()))
            with Image.open(pictures[wanted[0]][0]) as image:
                self.assertEqual(image.size, (config.WIDTH, config.HEIGHT))  # filled to a full vertical frame
        self.assertTrue(all("/ai/run/@cf/" in url for url, _ in session.calls))

    def test_no_account_or_a_failed_picture_means_a_2d_short(self):
        from autopilot import art

        with mock.patch.dict(os.environ, {"CLOUDFLARE_ACCOUNT_ID": "", "CLOUDFLARE_API_TOKEN": ""}):
            self.assertFalse(art.enabled())
            self.assertEqual(run.make_pictures(full_story(), Path("unused")), {})
        env = {"CLOUDFLARE_ACCOUNT_ID": "acct", "CLOUDFLARE_API_TOKEN": "tok"}
        with mock.patch.dict(os.environ, env), mock.patch.object(config, "ART_STYLE", "3d"), \
                mock.patch.object(art, "paint_story", side_effect=RuntimeError("daily limit")):
            self.assertEqual(run.make_pictures(full_story(), Path("unused")), {})
        with mock.patch.dict(os.environ, env), mock.patch.object(config, "ART_STYLE", "2d"):
            self.assertFalse(art.enabled())

    def test_3d_frames_outro_and_thumbnail_use_the_pictures(self):
        from PIL import Image

        from autopilot import story_thumb

        sample = full_story()
        with tempfile.TemporaryDirectory() as folder:
            pictures = {}
            for index, scene in enumerate(sample["scenes"]):
                if scene["setting"] != "black":
                    pictures[index] = Path(folder) / f"scene-{index}.jpg"
                    Image.new("RGB", (config.WIDTH, config.HEIGHT), (0, 160, 90)).save(pictures[index])
            stage = render.Stage(sample, pictures)
            first = min(pictures)
            frame = render.draw_scene(stage, sample["scenes"][first], 2.0, 3.0, .5, 2.0, 30.0, False,
                                      None, False, stage.pictures[first])
            r, g, b = frame.getpixel((config.WIDTH // 2, config.HEIGHT // 2))
            self.assertTrue(g > 120 and r < 60)  # the 3D picture fills the frame, no 2D scenery
            outro = render.draw_outro(stage, 1.0, 2.5, .5, 30.0, 31.0)
            self.assertEqual(outro.getpixel((config.WIDTH // 2, render.CAPTION_Y + 10)), render.SUBSCRIBE_RED)
            thumb = story_thumb.make(sample, Path(folder) / "thumb.jpg", pictures[first])
            with Image.open(thumb) as image:
                r, g, b = image.convert("RGB").getpixel((config.WIDTH // 2, config.HEIGHT - 200))
                self.assertTrue(g > 120 and r < 60)


class Series(unittest.TestCase):
    """Viewers subscribe to characters: a running series names its two stars everywhere."""

    def test_a_running_series_names_its_stars_and_counts_its_own_episodes(self):
        from autopilot import series, voice

        pillar = "family"
        seed = config.RECURRING_CAST_SEEDS[pillar]
        looks = cast.generate(seed, pillar)["looks"]
        star, partner = looks["learner"]["name"], looks["guide"]["name"]
        episode = full_story()
        episode.update(pillar=pillar, cast_seed=seed, episode=3)
        self.assertEqual(series.stars(episode), (star, partner))
        self.assertEqual(series.label(episode), f"{star} & {partner} • EP 3".upper())
        self.assertIn(star, series.outro_voice(episode))
        self.assertIn("subscribe", series.outro_voice(episode).lower())
        self.assertIn(partner, series.outro_line(episode))
        self.assertIn("RUNNING SERIES", series.brief(pillar, cast.generate(seed, pillar), seed))
        with mock.patch.object(config, "TTS_PROVIDER", "dry"):
            self.assertEqual(len(voice.synthesize(episode)), len(episode["scenes"]) + 1)
        self.assertEqual(render.Stage(episode).series_label, series.label(episode))

        one_off = full_story()
        one_off.update(pillar=pillar, cast_seed=seed + 1, episode=2)
        self.assertIsNone(series.stars(one_off))
        self.assertEqual(series.outro_voice(one_off), config.OUTRO_VOICE)
        self.assertEqual(series.brief(pillar, cast.generate(seed + 1, pillar), seed + 1), "")

    def test_3d_scenes_cut_between_the_main_shot_and_the_reaction(self):
        from PIL import Image

        sample = full_story()
        first = next(i for i, scene in enumerate(sample["scenes"])
                     if scene["setting"] != "black" and not render.has_card(scene))
        with tempfile.TemporaryDirectory() as folder:
            a, b = Path(folder) / "a.jpg", Path(folder) / "b.jpg"
            Image.new("RGB", (config.WIDTH, config.HEIGHT), (200, 30, 30)).save(a)
            Image.new("RGB", (config.WIDTH, config.HEIGHT), (30, 30, 200)).save(b)
            stage = render.Stage(sample, {first: [a, b]})
            shots = stage.pictures[first]
            main = render.draw_scene(stage, sample["scenes"][first], .2 + render.CUT_EVERY * 2, 9.0, 0, 5.0, 30.0,
                                     False, None, False, shots)
            cut = render.draw_scene(stage, sample["scenes"][first], .2 + render.CUT_EVERY, 9.0, 0, 5.0, 30.0,
                                    False, None, False, shots)
            self.assertGreater(main.getpixel((config.WIDTH // 2, 700))[0], 150)  # red main shot
            self.assertGreater(cut.getpixel((config.WIDTH // 2, 700))[2], 150)  # blue reaction close-up


class ModelFallback(unittest.TestCase):
    def test_slow_or_exhausted_model_moves_to_the_next(self):
        from autopilot import errors

        daily = FakeResponse({"error": {"code": 429, "status": "RESOURCE_EXHAUSTED",
                                        "message": "Generate content requests per day limit exceeded"}}, 429)
        calls = []

        def post(model):
            calls.append(model)
            if model == "slow":
                raise requests.exceptions.ReadTimeout("read timed out")
            if model == "spent":
                return daily
            return FakeResponse({"ok": True})

        with mock.patch.object(config, "RETRY_WAITS", (0, 0)):
            self.assertEqual(errors.call_models(post, ("slow", "spent", "good"), "Test").status_code, 200)
            calls.clear()
            with self.assertRaises(RuntimeError):
                errors.call_models(post, ("spent",), "Test")
            self.assertEqual(calls, ["spent"])  # a used-up daily limit is not retried in the same run


class Tracking(unittest.TestCase):
    def test_views_are_recorded_daily_for_seven_days(self):
        stats = json.dumps({"items": [{"id": "abc", "statistics": {"viewCount": "1200", "likeCount": "90",
                                                                     "commentCount": "7"}}]})
        entries = [
            {"date": "2026-11-25", "slot": "noon", "title": "Fresh one", "video_id": "abc"},
            {"date": "2026-11-10", "slot": "noon", "title": "Too old", "video_id": "old"},
        ]
        self.assertTrue(tracker.update(fake_youtube([({"status": "200"}, stats)]), entries, at(27, 13)))
        self.assertEqual(entries[0]["daily"]["3"]["views"], 1200)
        self.assertNotIn("daily", entries[1])
        text = tracker.report(entries, at(27, 13))
        self.assertIn("Day 7", text)
        self.assertIn("1,200", text)

    def test_hashtags_stay_under_youtube_limit(self):
        tags = youtube.hashtags({"hashtags": ["#One", "#Two", "#Three", "#Four", "#Five"]})
        self.assertLessEqual(len(tags), 15)
        self.assertEqual(tags[:4], ["#One", "#Two", "#Three", "#Four"])

    def test_glued_and_spammy_hashtags_are_cleaned(self):
        tags = youtube.hashtags({"hashtags": ["#DesiComedy #GharKiKahani funny comedy", "#viral", "#Trending"]})
        self.assertEqual(tags[:4], ["#DesiComedy", "#GharKiKahani", "#funny", "#comedy"])
        self.assertFalse({"#viral", "#trending"} & {tag.lower() for tag in tags})

    def test_search_tags_name_the_stars_and_fit_youtube_limit(self):
        pillar = "family"
        seed = config.RECURRING_CAST_SEEDS[pillar]
        looks = cast.generate(seed, pillar)["looks"]
        episode = {**SAMPLE, "pillar": pillar, "cast_seed": seed, "tags": ["word " * 20] * 30}
        body = youtube.build_body({**episode, "sources": []})
        keywords = body["snippet"]["tags"]
        self.assertLessEqual(sum(len(tag) + 1 for tag in keywords), 500)
        self.assertLessEqual(len(keywords), 15)
        short = {**SAMPLE, "pillar": pillar, "cast_seed": seed}
        self.assertIn(f"{looks['learner']['name']} {looks['guide']['name']}",
                      youtube.build_body({**short, "sources": []})["snippet"]["tags"])
        self.assertIn(looks["learner"]["name"], youtube.build_body({**short, "sources": []})["snippet"]["description"])


class Upload(unittest.TestCase):
    def test_late_runs_go_public_in_the_next_viewing_window(self):
        at = lambda day, hour, minute=0: datetime(2026, 12, day, hour, minute, tzinfo=config.TIMEZONE)  # noqa: E731
        with mock.patch.object(config, "PRIVACY_STATUS", "public"):
            self.assertIsNone(youtube.go_live_time(at(7, 20, 5)))  # on time: public now
            self.assertIsNone(youtube.go_live_time(at(7, 12, 30)))  # lunch window: public now
            self.assertEqual(youtube.go_live_time(at(8, 2, 33)), at(8, 12))  # a 2:33 AM run waits for noon
            self.assertEqual(youtube.go_live_time(at(8, 16, 30)), at(8, 19))  # waits for the evening
            self.assertIsNone(youtube.go_live_time(at(8, 18, 50)))  # ten minutes away: public now
            self.assertEqual(youtube.go_live_time(at(7, 23, 10)), at(8, 12))
            self.assertEqual(youtube.go_live_time(at(8, 20, 7), [at(8, 20)]), at(9, 12))  # one is out: the next window
            self.assertEqual(youtube.go_live_time(at(8, 22, 40), [at(8, 22, 30)]), at(9, 12))  # no room left tonight
            self.assertEqual(youtube.go_live_time(at(8, 0, 40), [at(8, 12)]), at(8, 19))
            self.assertEqual(youtube.go_live_time(at(8, 18, 50), [at(8, 19)]), at(9, 12))
            for hour in range(24):  # whatever GitHub does: never at night, and never two at once
                public = youtube.go_live_time(at(8, hour, 25), [at(8, 12), at(8, 19)]) or at(8, hour, 25)
                self.assertTrue(12 <= public.hour < 15 or 19 <= public.hour < 23)
                self.assertTrue(all(abs(public - other) >= config.LIVE_GAP for other in (at(8, 12), at(8, 19))))
        status = youtube.build_body({**SAMPLE, "sources": []}, at(8, 19))["status"]
        self.assertEqual((status["privacyStatus"], status["publishAt"]), ("private", "2026-12-08T13:30:00Z"))

    def test_a_dropped_line_does_not_lose_the_finished_video(self):
        drop = ssl.SSLEOFError(8, "EOF occurred in violation of protocol")
        start = ({"status": "200", "location": "http://upload.test/resume"}, "")
        done = ({"status": "200"}, json.dumps({"id": "abc123"}))

        def send(*answers):
            line = list(answers)
            with mock.patch.object(youtube.time, "sleep"), tempfile.TemporaryDirectory() as folder:
                video = Path(folder) / "test.mp4"
                video.write_bytes(b"0" * 2048)
                video_id = youtube.upload(fake_youtube(line), {**SAMPLE, "sources": []}, video)
            self.assertEqual((video_id, line), ("abc123", []))

        send(drop, start, done)  # YouTube had closed the line while the video was being made
        send(start, drop, ({"status": "308"}, ""), done)  # cut halfway: the rest goes on a new line
        send(start, drop, done)  # cut after the last byte: YouTube has the video, so nothing is sent again
        with self.assertRaises(ssl.SSLEOFError):
            send(*[drop] * 6)  # no way through: give up after a minute
        with self.assertRaises(HttpError):
            send(({"status": "403"}, "{}"), start, done)  # YouTube says no: never insist

    def test_metadata_is_honest_and_not_for_kids(self):
        body = youtube.build_body({**SAMPLE, "sources": []})
        self.assertFalse(body["status"]["selfDeclaredMadeForKids"])
        self.assertEqual(body["snippet"]["categoryId"], "23")  # Comedy
        description = body["snippet"]["description"]
        self.assertTrue(description.startswith(SAMPLE["description"].strip()))  # the story first, not hashtags
        self.assertIn("#ReelAddiction #Day1 #Motivation", description)
        self.assertIn("#SelfImprovement", description)
        self.assertIn("AI tools", description)
        self.assertNotIn("Sources", description)
        self.assertNotIn("financial advice", description)

    def test_money_episodes_carry_the_education_only_note(self):
        description = youtube.build_body({**SAMPLE, "pillar": "money", "sources": []})["snippet"]["description"]
        self.assertIn("financial advice nahi", description)
        self.assertIn("#MoneyTips", description)

    def test_only_the_configured_channel_is_allowed(self):
        wrong = json.dumps({"items": [{"snippet": {"customUrl": "@bgminews7424"}}]})
        with self.assertRaises(RuntimeError):
            youtube.check_channel(fake_youtube([({"status": "200"}, wrong)]))


if __name__ == "__main__":
    unittest.main()
