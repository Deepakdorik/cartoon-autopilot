"""Tests the cartoon flow with fake services: nothing is uploaded and no API is called."""
import json
import os
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

import numpy as np
import requests
from googleapiclient.discovery import build
from googleapiclient.http import HttpMockSequence

from autopilot import brain, config, history, quality, render, run, tracker, youtube

SAMPLE = json.loads((config.ROOT / "fixtures" / "sample.json").read_text(encoding="utf-8"))
CHART = json.dumps({"items": [{
    "snippet": {"title": "Popular comedy clip"},
    "contentDetails": {"duration": "PT40S"},
    "statistics": {"viewCount": "1000"},
}]})
GOOD = {"approved": True, "funny_score": 8, "problems": []}
BAD = {"approved": False, "funny_score": 8, "problems": ["punchline is too weak"]}


def story() -> dict:
    keys = ("premise", "title", "description", "tags", "hashtags", "cast", "scenes")
    return json.loads(json.dumps({key: SAMPLE[key] for key in keys}))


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


class FakeGemini:
    def __init__(self, verdicts):
        self.verdicts = list(verdicts)
        self.requests = []

    def post(self, url, headers, json, timeout):
        self.requests.append((url, headers, json))
        if "scenes" in json["response_format"]["schema"]["properties"]:
            return text_response(story())
        return text_response(self.verdicts.pop(0))


def fake_youtube(responses):
    return build("youtube", "v3", developerKey="test", http=HttpMockSequence(responses), static_discovery=True)


class Rules(unittest.TestCase):
    def test_sample_passes(self):
        self.assertEqual(quality.problems(SAMPLE), [])

    def test_offensive_or_brand_words_are_rejected(self):
        for line in ("Bunty ne daaru pi li", "Uncle ka mota pet", "Pinky ne Swiggy se order kiya"):
            bad = story()
            bad["scenes"][0]["caption"] = line
            self.assertTrue(any("blocked" in issue for issue in quality.problems(bad)), line)

    def test_dog_never_talks_and_speakers_are_in_the_cast(self):
        bad = story()
        bad["scenes"][0]["speaker"] = "moti"
        bad["scenes"][1]["speaker"] = "pinky"
        issues = " ".join(quality.problems(bad))
        self.assertIn("Moti never talks", issues)
        self.assertIn("pinky speaks but is not in the cast", issues)

    def test_one_cartoon_a_day(self):
        self.assertEqual([history.slot_for(at(25, hour)) for hour in (12, 16, 20)], ["noon", "afternoon", "evening"])
        entries = []
        self.assertTrue(history.can_upload(entries, at(25, 20))[0])
        entries.append({"date": "2026-11-25", "slot": "evening", "format": "dadi_wins"})
        self.assertFalse(history.can_upload(entries, at(25, 20))[0])  # no double post in a slot
        self.assertFalse(history.can_upload(entries, at(25, 12))[0])  # and never a second cartoon that day
        self.assertTrue(history.can_upload(entries, at(26, 20))[0])

    def test_repeated_story_is_rejected(self):
        entries = [{"topic": SAMPLE["premise"], "title": SAMPLE["title"], "sources": []}]
        self.assertTrue(history.repeat_problem(entries, "Bunty sets ten alarms to wake up at 5 AM for gym"))
        self.assertEqual(history.repeat_problem(entries, "Verma Uncle teaches Pinky to bargain for tomatoes"), "")

    def test_fixture_is_never_uploaded(self):
        with tempfile.TemporaryDirectory() as folder, \
                mock.patch.object(config, "OUTPUT_DIR", Path(folder)), \
                mock.patch.object(config, "TTS_PROVIDER", "dry"), \
                mock.patch.object(run.render, "render", lambda *_: 33.0), \
                mock.patch.object(youtube, "upload", side_effect=AssertionError("fixture reached upload")):
            self.assertEqual(run.main(["--fixture", str(config.ROOT / "fixtures" / "sample.json")]), 0)


@mock.patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"})
class Flow(unittest.TestCase):
    def chart(self):
        return fake_youtube([({"status": "200"}, CHART)] * 2)

    def test_story_passes_after_editor_retry(self):
        fake = FakeGemini([BAD, GOOD])
        result = run.create_story(fake, self.chart(), [], {"plan": "More Dadi stories"})
        self.assertEqual(result["topic"], SAMPLE["premise"])
        self.assertEqual(len(fake.requests), 4)
        self.assertIn("punchline is too weak", fake.requests[2][2]["input"])
        self.assertIn("More Dadi stories", fake.requests[0][2]["input"])

    def test_unfunny_story_is_never_published(self):
        fake = FakeGemini([{"approved": True, "funny_score": 4, "problems": []}] * config.MAX_ATTEMPTS)
        with self.assertRaises(RuntimeError):
            run.create_story(fake, self.chart(), [])

    def test_repeat_is_rejected_before_the_editor(self):
        entries = [{"topic": SAMPLE["premise"], "title": SAMPLE["title"], "format": "dadi_wins", "sources": []}]
        fake = FakeGemini([])
        with self.assertRaises(RuntimeError):
            run.create_story(fake, self.chart(), entries)
        self.assertTrue(all("scenes" in body["response_format"]["schema"]["properties"]
                            for _, _, body in fake.requests))  # editor never asked


class Video(unittest.TestCase):
    def test_frames_draw_for_every_setting_action_and_emotion(self):
        stage = render.Stage(story())
        for setting in config.SETTINGS:
            for action, emotion in zip(config.ACTIONS, config.EMOTIONS):
                for speaker in ("bunty", "dadi", "narrator"):
                    scene = {"speaker": speaker, "caption": "Test line", "emotion": emotion,
                             "action": action, "setting": setting}
                    image = render.draw_scene(stage, scene, .4, 2.0, .7, 1.0, 30.0, True)
                    self.assertEqual(image.size, (config.WIDTH, config.HEIGHT))

    def test_transition_and_punchline_frames(self):
        stage = render.Stage(story())
        before = {"speaker": "bunty", "caption": "Pehle", "emotion": "happy", "action": "idle", "setting": "home"}
        scene = {"speaker": "dadi", "caption": "Baje na beta", "emotion": "shocked", "action": "shake",
                 "setting": "park"}
        flash = render.draw_scene(stage, scene, .02, 2.0, .5, 10.0, 30.0, False, before, False)
        self.assertGreater(sum(flash.getpixel((540, 700))), 600)  # white flash on a change of place
        punch = render.draw_scene(stage, scene, 1.9, 2.0, .5, 29.9, 30.0, False, scene, True)
        self.assertEqual(punch.size, (config.WIDTH, config.HEIGHT))
        zoom, *_ = render.camera(stage, scene, 1.9, 2.0, False, True)
        self.assertGreater(zoom, 1.3)  # hard zoom on the punchline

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


class Upload(unittest.TestCase):
    def test_metadata_is_honest_and_not_for_kids(self):
        body = youtube.build_body({**SAMPLE, "sources": []})
        self.assertFalse(body["status"]["selfDeclaredMadeForKids"])
        self.assertEqual(body["snippet"]["categoryId"], "23")
        description = body["snippet"]["description"]
        self.assertTrue(description.startswith("#BuntyKiDuniya #DadiKeJokes #Shorts"))
        self.assertIn("AI tools", description)
        self.assertNotIn("Sources", description)

    def test_only_the_configured_channel_is_allowed(self):
        wrong = json.dumps({"items": [{"snippet": {"customUrl": "@bgminews7424"}}]})
        with self.assertRaises(RuntimeError):
            youtube.check_channel(fake_youtube([({"status": "200"}, wrong)]))


if __name__ == "__main__":
    unittest.main()
