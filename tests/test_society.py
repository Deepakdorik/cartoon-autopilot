"""Checks for the 3D society Shorts: the facts, the story rules, the voice cutting and the studio's desk."""
import json
import random
import re
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from datetime import datetime
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest import mock

import numpy as np

from autopilot import config, dub, film, history, qc, quality, society, youtube
from autopilot.situations import ALL, COMEDY, DANGERS, LOVE, OPENERS, PEOPLE, REMEMBER, VOICES

STAGE = (config.ROOT / "studio" / "daily.js").read_text(encoding="utf-8")
PROPS = (config.ROOT / "studio" / "stage.js").read_text(encoding="utf-8")
PEOPLE_KIT = (config.ROOT / "studio" / "people.js").read_text(encoding="utf-8")
CAST = {"hero": "papa", "smart": "zoya", "cast": ["papa", "zoya", "mummy", "kabir"]}


def line(beat, who, voice, text, **more):
    return {"beat": beat, "who": who, "voice": voice, "text": text, "style": "loud, funny", "face": "angry",
            "act": "point", "to": "danger", "others": "shocked", "hold": "none", "sticker": "", **more}


def love_draft(people):
    hero, heart, third = people["cast"]
    talk = ("अरे सच बताओ यह रोज़ किसके लिए छुपाते हो आप", "Arre sach batao yeh roz kiske liye chhupate ho aap")
    calm = {"memory_who": "none", "memory_with": "none", "memory_act": "say", "memory_face": "happy", "memory_place": "hall"}
    then = {**calm, "memory_who": "guard", "memory_with": heart, "memory_act": "show", "memory_place": "corridor"}
    lines = [line("hook", hero, "यह रोज़ किसके लिए है?", "Yeh roz kiske liye hai?", **calm),
             line("stop", heart, "अरे! हाथ मत लगाना!", "Arre! Haath mat lagana!", **calm),
             *(line(beat, who, *talk, **more) for beat, who, more in (
                 ("talk", third, calm), ("talk", heart, calm), ("worse", third, calm), ("climax", hero, calm), ("fix", heart, calm),
                 ("fix", heart, then), ("fix", heart, then), ("twist", third, calm), ("twist", hero, calm))),
             line("end", hero, "पराँठे वाला मेरा है!", "Paranthe wala mera hai!", **calm)]
    return {**draft(), "topic": "Papa hides a tiffin for the guard and mummy knew it all along.",
            "title": "Papa roz extra tiffin kiske liye chhupate hain? 🥺", "hook_top": "Papa ka secret", "hook_big": "Extra tiffin?",
            "lines": lines}


def draft():
    talk = ("अरे इतनी छोटी सी बात पर इतना शोर क्यों मचा रही हो", "Arre itni chhoti si baat par itna shor kyun macha rahi ho")
    return {
        "topic": "Papa wants to switch on the fan during a gas leak but Zoya stops him and mummy's nose is the alarm.",
        "title": "Papa kitchen mein switch dabane hi wale the 😱", "hook_top": "Kitchen mein", "hook_big": "Gas leak!",
        "description": "Papa ko lagta hai sab control mein hai.\nPar kitchen kuch aur bol raha hai.",
        "tags": ["gas leak comedy", "papa comedy"], "hashtags": ["#PapaComedy", "#DesiFamily", "#GasLeak"],
        "lines": [
            line("hook", "papa", "रुको, पंखा चालू कर दूँ?", "Ruko, pankha chalu kar doon?"),
            line("stop", "zoya", "अंकल नहीं! स्विच मत छूना!", "Uncle nahi! Switch mat chhuna!", sticker="ruko!"),
            line("talk", "papa", *talk), line("talk", "mummy", *talk), line("talk", "kabir", *talk),
            line("worse", "kabir", *talk), line("climax", "zoya", *talk), line("fix", "zoya", *talk),
            line("twist", "mummy", *talk),
            line("end", "papa", "अब से चाय बाहर पीऊँगा!", "Ab se chai bahar piyunga!"),
        ],
    }


class Facts(unittest.TestCase):
    def test_the_studio_can_draw_every_kind_and_every_person(self):
        for kind in LOVE:  # the thing on the table, and the same thing in a hand
            self.assertRegex(PROPS, rf"\n  {kind}: \(g, k = 1\)")
            self.assertIn(f"onTable('{kind}'", PROPS)
        for kind in {**DANGERS, **COMEDY}:
            self.assertRegex(STAGE, rf"\b{kind}: \{{ place:", kind)
        for name in set(PEOPLE) - {"fraud", "chor"} | {"tall", "short"}:  # the fraud is only a face on a phone
            self.assertRegex(PEOPLE_KIT, rf"\n\s+{name}: \{{ name:")
        self.assertEqual(set(PEOPLE), set(VOICES))
        self.assertEqual(len(set(VOICES.values())), len(VOICES))
        self.assertEqual(set(society.ORDER), set(DANGERS))

    def test_every_face_and_move_exists_in_the_studio(self):
        for act in society.ACTS[1:]:
            self.assertIn(f"case '{act}'", STAGE)
        for face in society.FACES:
            self.assertRegex(PEOPLE_KIT, rf"\b{face}: \[")

    def test_rules_are_short_true_to_their_text_and_spoken_in_devanagari(self):
        for kind, facts in DANGERS.items():
            self.assertEqual(len(facts["rules"]), 3, kind)
            for voice, text, card, icon in facts["rules"]:
                self.assertNotRegex(voice, r"[A-Za-z0-9]")
                self.assertIsNone(quality.DEVANAGARI.search(text + card))
                self.assertLessEqual(len(card), 28, card)
                self.assertTrue(icon)
                if not re.search(r"\d", text):
                    self.assertEqual(len(voice.split()), len(text.split()), text)
        for kind, facts in {**DANGERS, **COMEDY}.items():
            self.assertEqual([len(option) for option in facts["options"]], [3, 3], kind)
        for kind, facts in LOVE.items():  # two rows on the screen and one question under the video
            top, big, question = facts["ask"]
            self.assertTrue(len(top) <= 30 and len(big) <= 30 and " YA " in big and question.endswith("?"), kind)

    def test_the_emergency_numbers(self):
        shown = {kind: " ".join(rule[1] for rule in facts["rules"]) for kind, facts in DANGERS.items()}
        for kind, number in (("gas", "1906"), ("scam", "1930"), ("otp", "1930"), ("fire", "101"), ("smoke", "101"),
                             ("door", "112")):
            self.assertEqual(re.findall(r"\d+", shown[kind]), [number], kind)


class Stories(unittest.TestCase):
    def test_two_comedies_a_feeling_and_a_danger_in_turn_and_no_kind_twice_in_a_row(self):
        entries, kinds = [], []
        for number in range(24):
            kind = society.pick_kind(entries)
            people = society.pick_people(kind, entries, random.Random(number))
            self.assertEqual((len(people["cast"]), len(set(people["cast"]))), (3, 3))
            self.assertNotEqual(people["hero"], people["smart"])
            entries.append({"situation": kind, "hero": people["hero"], "smart": people["smart"], "topic": "t"})
            kinds.append(kind)
        comedy, feeling, danger = (False, True), (True, False), (False, False)
        self.assertEqual([(kind in LOVE, kind in COMEDY) for kind in kinds], [comedy, feeling, comedy, danger] * 6)
        self.assertEqual((len(set(kinds[0::2])), len(set(kinds[1::4])), len(set(kinds[3::4]))), (8, 6, 6))
        # after the last video of the old order the new one starts at once, whatever that video was
        for last, group in (("tiffin", COMEDY), ("gas", COMEDY), ("samosa", LOVE)):
            self.assertIn(society.pick_kind([{"situation": "gas"}, {"situation": last}]), group)

    def test_a_good_draft_passes_and_mistakes_are_named(self):
        story = society.tidy(draft())
        self.assertEqual(society.problems(story, CAST), [])
        self.assertEqual((story["hook_big"], story["lines"][1]["sticker"]), ("GAS LEAK!", "RUKO!"))
        for change, words in ((lambda s: s["lines"].pop(1), "beats "),
                              (lambda s: s["lines"][0].update(who="mummy"), "people"),
                              (lambda s: s["lines"][0].update(text="Ruko, pankha chalu karta hoon!"), "must be a question"),
                              (lambda s: s["lines"][3].update(voice="call करो 112 पर"), "Devanagari"),
                              (lambda s: s["lines"][3].update(text="bahut hi alag"), "must match"),
                              (lambda s: s["lines"][3].update(text=s["lines"][3]["text"].replace("Arre", "1906")), "phone"),
                              (lambda s: s.update(title="Shocking gas leak 100% sach"), "clickbait"),
                              (lambda s: s.update(title="Jab Papa ne kitchen mein switch dabaya 😱"), "must not begin"),
                              (lambda s: s.update(topic="Jethalal has a gas leak"), "somebody else")):
            wrong = society.tidy(draft())
            change(wrong)
            self.assertIn(words, "; ".join(society.problems(wrong, CAST)))

    def test_the_rules_come_after_the_solution_and_the_joke_is_last(self):
        story = society.finish(society.tidy(draft()), "gas", CAST, random.Random(1))
        beats = [item["beat"] for item in story["lines"]]
        self.assertEqual(beats[-4:], ["fix", "recap", "twist", "end"])
        self.assertEqual(story["lines"][-1]["to"], "viewer")
        self.assertRegex(story["description"], r"Pankha chalu, ya khidki khologe\? Comment mein likho!$")
        recap = story["lines"][-3]
        shown = recap["text"].split()
        self.assertEqual([shown[item["word"]] for item in story["recap"]], ["Switch", "Regulator", "Bahar"])
        self.assertIn("1906", shown)
        self.assertEqual([item["id"] for item in story["lines"]], list(range(1, len(beats) + 1)))
        self.assertNotIn("hold", story["lines"][0])
        self.assertEqual(story["ask"], ["AAP KYA KARTE?", "PANKHA CHALU YA KHIDKI KHOLO?"])
        comedy = society.finish(society.tidy(draft()), "samosa", CAST, random.Random(1))
        self.assertNotIn("recap", comedy)
        self.assertEqual([item["beat"] for item in comedy["lines"]], [item["beat"] for item in draft()["lines"]])
        self.assertIn("Comment mein likho!", comedy["description"])

    def test_a_story_with_feeling_is_written_checked_and_directed(self):
        for number, kind in enumerate(LOVE):
            people = society.pick_people(kind, [], random.Random(number))
            self.assertTrue(people["hero"] in society.FINDERS and people["smart"] in society.HEARTS)
            story = society.tidy(love_draft(people))
            self.assertEqual(society.problems(story, people, kind), [])
            self.assertIn("FINDER", society._people_text(people, kind))
            done = society.finish(story, kind, people, random.Random(1))
            lines = done["lines"]
            self.assertEqual((done["show"], done["format"], len(done["ask"])), ("love", "society_love", 2))
            self.assertNotIn("recap", done)
            self.assertEqual([number for number, item in enumerate(lines) if item.get("memory")], [7, 8])
            self.assertEqual(lines[7]["memory"], {"who": "guard", "with": people["smart"], "act": "show", "face": "happy",
                                                  "place": "corridor"})
            self.assertFalse(any(key.startswith("memory_") for item in lines for key in item))
            self.assertEqual(lines[-2]["hug"], [people["hero"], people["smart"]])
            self.assertEqual([item.get("calm", False) for item in lines], [False] * 6 + [True] * 5 + [False])
            self.assertRegex(done["description"], r"\? Comment mein likho!$")
        for change, words in ((lambda s: [item.update(memory_who="none") for item in s["lines"]], "memory_who"),
                              (lambda s: s["lines"][2].update(memory_who="guard"), "memory_who"),
                              (lambda s: s["lines"][-2].update(who=people["smart"]), "last twist line")):
            wrong = society.tidy(love_draft(people))
            change(wrong)
            self.assertIn(words, "; ".join(society.problems(wrong, people, kind)))

    def test_a_story_with_feeling_goes_through_the_whole_desk(self):
        people = society.pick_people("tiffin", [], random.Random(3))

        def answer(_session, prompt, schema, _system):
            if schema is society.LOVE_SCHEMA:
                self.assertIn("FINDER", prompt)
                return love_draft(people)
            self.assertIn("story with feeling", prompt)
            self.assertIn("a memory is seen: guard with", prompt)
            return {**{field: 8 for field in society.brain.VIRAL_FIELDS}, "safe_and_original": True, "fixes": [], "misspelled": []}

        with mock.patch.object(society.gemini, "ask", answer), \
                mock.patch.object(society, "pick_people", lambda *_: people), mock.patch("builtins.print"):
            story = society.create(None, None, [], kind="tiffin", seed=3)
        body = youtube.build_body(story)["snippet"]
        self.assertIn("Maa ya Papa? Comment mein likho!", body["description"])
        self.assertIn("#EmotionalStory", body["description"])

    def test_added_lines_are_clean(self):
        for voice, text in (*OPENERS, *REMEMBER):
            self.assertNotRegex(voice, r"[A-Za-z0-9]")
            self.assertEqual(len(voice.split()), len(text.split()), text)

    def test_the_upload_carries_the_series_and_the_history_remembers_the_kind(self):
        story = {**society.finish(society.tidy(draft()), "gas", CAST, random.Random(1)), "viral_hashtags": []}
        body = youtube.build_body(story)
        self.assertIn("#DhamakaHeights", body["snippet"]["description"])
        self.assertIn("112", body["snippet"]["description"])
        entries = []
        with tempfile.TemporaryDirectory() as folder:
            history.record(entries, history.now(), story, "abc", Path(folder) / "history.json")
        self.assertEqual((entries[0]["situation"], entries[0]["hero"], entries[0]["smart"]), ("gas", "papa", "zoya"))
        self.assertTrue(set(history.formats_for("comedy")).isdisjoint(config.SOCIETY_FORMATS))

    def test_a_weak_story_is_improved_and_the_pass_mark_holds(self):
        scores = [6, 6, 8]
        good = {field: 0 for field in society.brain.VIRAL_FIELDS}

        def answer(_session, prompt, schema, _system):
            if schema is society.STORY_SCHEMA:
                asked.append("came close" in prompt)
                return draft()
            score = scores.pop(0)
            return {**{field: score for field in good}, "safe_and_original": True, "fixes": ["louder"], "misspelled": []}

        asked = []
        with mock.patch.object(society.gemini, "ask", answer), \
                mock.patch.object(society, "pick_people", lambda *_: CAST), mock.patch("builtins.print"):
            story = society.create(None, None, [], kind="gas", seed=3)
            self.assertEqual((story["score"], asked), (8, [False, True, False]))
            scores[:] = [6] * 5
            with self.assertRaises(RuntimeError):
                society.create(None, None, [], kind="gas", seed=3)
            asked.clear()
            scores[:] = [5, 5, 6, 7]  # the close one came last: it gets an extra round before the slot stays empty
            self.assertEqual(society.create(None, None, [], kind="gas", seed=3)["score"], 7)
            self.assertEqual(asked, [False, False, False, True])
            scores[:] = [5, 5, 5]  # nothing close: no extra round
            with self.assertRaises(RuntimeError):
                society.create(None, None, [], kind="gas", seed=3)


class CleanPicture(unittest.TestCase):
    """The user's wish of 28 Dec 2026: one title, one caption line, nothing else over the pictures."""
    def test_nothing_is_stuck_over_the_pictures_and_no_smear_between_them(self):
        for name in ("daily.js", "inside.js", "science.js"):
            code = (config.ROOT / "studio" / name).read_text(encoding="utf-8")
            for gone in ("whipped", "sticker", "COMMENT KARO", "story.question", "story.options", "story.meter"):
                self.assertNotIn(gone, code, name)

    def test_saved_stories_end_on_the_joke(self):
        for name in ("gas", "cooker-science", "onion-inside"):
            beats = [item["beat"] for item in film.sample(name)["lines"]]
            self.assertNotIn("ask", beats)
            self.assertLess(beats.index("recap"), beats.index("twist"))
            self.assertEqual(beats[-1], "end")

    def test_saved_stories_have_all_a_trial_run_needs(self):
        for name in ("gas", "cooker-science", "onion-inside", "kheer", "papa-tiffin"):
            story = film.sample(name)
            self.assertEqual({item["who"] for item in story["lines"]}, set(story["cast"]), name)
            self.assertEqual(set(story["voices"]), set(story["cast"]), name)
            self.assertTrue(all(item.get("voice") and item.get("style") for item in story["lines"]), name)

    def test_a_story_with_feeling_shows_every_word_it_says(self):
        for name, count in (("kheer", 15), ("papa-tiffin", 14)):
            story = film.sample(name)
            for item in story["lines"]:
                self.assertEqual(len(item["voice"].split()), len(item["text"].split()), item["text"])
                self.assertNotRegex(item["voice"], r"[A-Za-z0-9]")
            self.assertEqual([item["id"] for item in story["lines"]], list(range(1, count + 1)))
        self.assertIn("heart: Heart, love: Love", (film.STUDIO / "daily.html").read_text(encoding="utf-8"))

    def test_nothing_is_drawn_without_the_channels_lettering(self):
        page = (film.STUDIO / "daily.html").read_text(encoding="utf-8")
        self.assertLess(page.index("await letters()"), page.index("new Munchy(story)"))
        self.assertNotIn("document.fonts.check", page)  # says yes when the list of fonts never arrived
        self.assertIn("throw new Error", (film.STUDIO / "letters.js").read_text(encoding="utf-8"))


class Voices(unittest.TestCase):
    LINES = ["रुको पंखा चालू करता हूँ", "अंकल नहीं स्विच मत छूना", "मैंने तो बस चाय चढ़ाई थी"]

    def speech(self):
        """Three spoken lines (tones), with pauses, and the words a listener would hear."""
        rate, parts, words, at = dub.RATE, [np.zeros(int(.3 * dub.RATE))], [], .3
        for text in self.LINES:
            for word in text.split():
                parts.append(.3 * np.sin(np.arange(int(.3 * rate)) / rate * 2 * np.pi * 200))
                parts.append(np.zeros(int(.05 * rate)))
                words.append([round(at, 2), round(at + .3, 2), word])
                at += .35
            parts.append(np.zeros(int(.6 * rate)))
            at += .6
        return np.concatenate(parts).astype(np.float32), words

    def test_lines_are_cut_in_the_pauses(self):
        sound, words = self.speech()
        cuts, average, worst = dub.cut(sound, self.LINES, words)
        self.assertGreater(worst, .95)
        self.assertGreater(average, .95)
        starts, at = [], .3
        for text in self.LINES:
            starts.append(at)
            at += .35 * len(text.split()) + .6
        for (start, end), wanted, text in zip(cuts, starts, self.LINES):
            self.assertAlmostEqual(start, wanted - .05, delta=.04)
            self.assertAlmostEqual(end, wanted + .35 * len(text.split()) - .05 + .09, delta=.06)
        again, _, _ = dub.cut(sound, self.LINES, [])  # nothing heard: the long pauses are enough
        self.assertEqual(again, cuts)

    def test_long_pauses_are_cut_out_and_slow_lines_sped_up(self):
        rate = dub.RATE
        tone = lambda seconds: .3 * np.sin(np.arange(int(seconds * rate)) / rate * 2 * np.pi * 200)  # noqa: E731
        sound = np.concatenate([tone(.5), np.zeros(rate), tone(.5), np.zeros(rate // 2)]).astype(np.float32)
        words = [[0, .5, "रुको"], [1.5, 2.0, "भागो"], [2.4, 2.5, "नहीं"]]
        piece, said = dub.brisk(sound, words, (0, 2.1), "रुको भागो अभी के अभी")
        self.assertAlmostEqual(len(piece) / rate, 1.3, delta=.03)
        self.assertEqual([word[2] for word in said], ["रुको", "भागो"])
        self.assertAlmostEqual(said[1][0], .7, delta=.03)
        slow, _ = dub.brisk(tone(3).astype(np.float32), [], (0, 3), "रुको भागो")
        self.assertAlmostEqual(len(slow) / rate, 3 / dub.FASTEST, delta=.08)
        self.assertAlmostEqual(dub.pitch(slow), 200, delta=5)
        calm, _ = dub.brisk(sound, words, (0, 2.1), "रुको भागो अभी के अभी", calm=True)
        self.assertAlmostEqual(len(calm) / rate, 1.6, delta=.06)  # a quiet line keeps more of its pause
        self.assertAlmostEqual(len(dub.brisk(tone(3).astype(np.float32), [], (0, 3), "रुको भागो", calm=True)[0]) / rate, 3, delta=.02)

    def test_misheard_words_still_find_their_line(self):
        sound, words = self.speech()
        words[1][2], words[6][2] = "पंका", "स्विछ"
        self.assertEqual(len(dub.cut(sound, self.LINES, words)[0]), 3)
        wrong = [[start, end, "क"] for start, end, _ in words]
        self.assertLess(dub.cut(sound, self.LINES, wrong)[2], dub.WORST_MATCH)

    def test_pairs_and_swapped_voices(self):
        self.assertEqual(dub.groups(["papa", "zoya", "mummy", "kabir"]), [["papa", "zoya"], ["kabir", "mummy"]])
        self.assertEqual(dub.groups(["papa", "kabir", "guard"]), [["papa", "kabir"], ["guard"]])
        hum = lambda hertz: .3 * np.sign(np.sin(np.arange(dub.RATE) / dub.RATE * 2 * np.pi * hertz))  # noqa: E731
        lines, cuts = [{"who": "papa"}, {"who": "zoya"}], [(0, 1), (1, 2)]
        self.assertAlmostEqual(dub.pitch(hum(120)), 120, delta=3)
        self.assertFalse(dub.mixed_up(np.concatenate([hum(120), hum(220)]), cuts, lines))
        self.assertTrue(dub.mixed_up(np.concatenate([hum(220), hum(120)]), cuts, lines))


class Film(unittest.TestCase):
    def test_the_desk_serves_only_the_studio_and_the_story(self):
        with tempfile.TemporaryDirectory() as folder:
            work, out = Path(folder) / "work", Path(folder) / "out"
            (work / "voice").mkdir(parents=True)
            out.mkdir()
            (work / "daily.json").write_text("{}", encoding="utf-8")
            desk = film.Desk(work, out, None)
            server = ThreadingHTTPServer(("127.0.0.1", 0), film._handler(desk))
            threading.Thread(target=server.serve_forever, daemon=True).start()
            base = f"http://127.0.0.1:{server.server_address[1]}"
            try:
                self.assertEqual(urllib.request.urlopen(f"{base}/daily.json").read(), b"{}")
                self.assertIn(b"daily.js", urllib.request.urlopen(f"{base}/daily.html?x=1").read())
                for bad in ("/voice/../../secret.txt", "/../README.md", "/nothing.js"):
                    with self.assertRaises(urllib.error.HTTPError):
                        urllib.request.urlopen(base + bad)
                urllib.request.urlopen(f"{base}/save?name=sound.wav", data=b"RIFF").read()
                self.assertEqual((out / "sound.wav").read_bytes(), b"RIFF")
                with self.assertRaises(urllib.error.HTTPError):
                    urllib.request.urlopen(f"{base}/save?name=..%2Fbad.wav", data=b"x")
                urllib.request.urlopen(f"{base}/failed", data=b"no lettering").read()
                self.assertTrue(desk.done.is_set())
                self.assertEqual(desk.failed, "no lettering")
            finally:
                server.shutdown()
                server.server_close()

    def test_an_approved_video_is_posted_as_it_is(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(film, "check"), \
                mock.patch.object(film, "good_cover", return_value=True), mock.patch.object(film, "send") as send:
            (Path(folder) / "trial.json").write_text('{"title": "old", "qc": {"seconds": 69.6}}', encoding="utf-8")
            film.approved(Path(folder), "kheer")
            story, video, thumb, _ = send.call_args.args
        self.assertEqual((video.name, thumb.name, story["qc"]["seconds"]), ("trial.mp4", "trial-thumb.jpg", 69.6))
        snippet = youtube.build_body(story)["snippet"]
        self.assertIn("kheer", snippet["title"].lower())
        self.assertIn("Comment mein likho", snippet["description"])
        for field in ("topic", "format", "sources", "situation"):  # what the history writes down
            self.assertIn(field, story)

    def test_a_long_episode_has_its_own_time_and_record(self):
        now = datetime.fromisoformat("2026-12-31T20:00+05:30")
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(film, "check"), \
                mock.patch.object(film, "good_cover", return_value=True), mock.patch.object(film, "send") as send, \
                mock.patch.object(film.config, "HISTORY_FILE", Path(folder) / "history.json"), \
                mock.patch.object(film.history, "now", return_value=now), mock.patch.object(youtube, "service"), \
                mock.patch.object(youtube, "check_channel"), mock.patch.object(youtube, "set_thumbnail") as thumb, \
                mock.patch.object(youtube, "upload", return_value="abc") as upload:
            (Path(folder) / "trial.json").write_text('{"title": "old"}', encoding="utf-8")
            film.approved(Path(folder), "gullak-raaz")
            film.approved(Path(folder), "gullak-raaz")  # started twice by mistake
            record = json.loads((Path(folder) / "long.json").read_text(encoding="utf-8"))
        send.assert_not_called()  # it takes no place of a daily Short
        upload.assert_called_once()
        thumb.assert_called_once()
        self.assertEqual(record["gullak-raaz"]["video_id"], "abc")
        body = upload.call_args.kwargs["body"]
        self.assertEqual((body["status"]["privacyStatus"], body["status"]["publishAt"]), ("private", "2027-01-01T10:30:00Z"))
        self.assertNotIn("#shorts", (body["snippet"]["title"] + body["snippet"]["description"]).lower())
        self.assertTrue(20 <= len(body["snippet"]["title"]) <= 70, len(body["snippet"]["title"]))
        self.assertLessEqual(sum(len(tag) + 1 for tag in body["snippet"]["tags"]), 500)

    def test_a_missing_part_stops_the_video(self):
        with tempfile.TemporaryDirectory() as folder:
            for number in (0, 2):
                (Path(folder) / f"part-{number:02d}.mp4").write_bytes(b"x")
            with self.assertRaisesRegex(RuntimeError, "missing"):
                film.join(Path(folder), Path(folder) / "video.mp4")

    def test_faulty_videos_are_caught(self):
        probe = {"streams": [{"codec_type": "video", "width": 1080, "height": 1920, "duration": "60.0"},
                             {"codec_type": "audio", "duration": "60.0"}], "format": {"duration": "60.0"}}
        self.assertEqual(film.faults(probe, "mean_volume: -15.2 dB"), [])
        for log, words in (("mean_volume: -40.0 dB", "loudness"), ("", "loudness"),
                           ("black_duration:1.2 mean_volume: -15 dB", "black"),
                           ("silence_duration: 3.1 mean_volume: -15 dB", "silence"),
                           ("freeze_start: 7.2 mean_volume: -15 dB", "stands still")):
            self.assertIn(words, "; ".join(film.faults(probe, log)))
        self.assertEqual(film.faults(json.loads(json.dumps(probe).replace("60.0", "24.0")), "mean_volume: -15 dB", (18, 75)), [])
        self.assertIn("seconds long", "; ".join(film.faults(
            json.loads(json.dumps(probe).replace("60.0", "9.0")), "mean_volume: -15 dB")))

    def test_saved_science_story_can_be_played(self):
        story = film.sample("cooker-science")
        self.assertEqual({line["who"] for line in story["lines"]}, set(story["cast"]))
        self.assertLessEqual(set(story["cast"]), set(PEOPLE))
        recap = next(line for line in story["lines"] if line["beat"] == "recap")
        self.assertLess(max(tip["word"] for tip in story["recap"]), len(recap["text"].split()))
        with self.assertRaises(ValueError):
            film.sample("../secrets")
        with self.assertRaises(ValueError):
            film.write(Path("work"), "sample:cooker-science")  # never outside a trial

    def test_science_stories_from_the_other_project_can_be_drawn(self):
        story, code = film.sample("onion-inside"), (film.STUDIO / "inside.js").read_text(encoding="utf-8")
        for name in (story["inside"]["world"], *(line["step"] for line in story["lines"] if line.get("show") == "inside")):
            self.assertIn(f"'{name}'", code)
        for name in (story["inside"]["hue"], story["inside"]["crowd"], story["inside"]["rival"]):
            self.assertRegex(code, rf"\b{name}:")


class Thumbnail(unittest.TestCase):
    def picture(self, folder, size=(1080, 1920), kind="JPEG"):
        from PIL import Image

        path = Path(folder) / "cover.jpg"
        Image.new("RGB", size, "red").save(path, kind)
        return path

    def test_only_a_real_picture_in_the_right_format_is_used(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertTrue(film.good_cover(self.picture(folder)))
            self.assertFalse(film.good_cover(self.picture(folder, size=(1920, 1080))))
            self.assertFalse(film.good_cover(self.picture(folder, kind="PNG")))
            whole = self.picture(folder).read_bytes()
            (Path(folder) / "cover.jpg").write_bytes(whole[:len(whole) // 2])
            self.assertFalse(film.good_cover(Path(folder) / "cover.jpg"))
            self.assertFalse(film.good_cover(Path(folder) / "nothing.jpg"))

    def finish(self, seen, drawn):
        with tempfile.TemporaryDirectory() as name:
            folder = Path(name)
            (folder / "parts").mkdir()
            (folder / "daily.json").write_text('{"title": "Papa aur gas"}', encoding="utf-8")
            (folder / "video.mp4").write_bytes(b"x")
            if drawn:
                self.picture(folder / "parts")
            thumb = folder / "thumb.jpg"
            with mock.patch.object(film, "join"), mock.patch.object(film, "check", return_value=40.0), \
                    mock.patch.object(film, "_run", lambda *args: thumb.write_bytes(b"frame")), mock.patch("builtins.print"), \
                    mock.patch.object(qc, "review", return_value={"pictures": seen} if seen else {}) as review:
                film.finish(folder, folder / "parts", folder / "video.mp4", thumb)
            return thumb.read_bytes() != b"frame", review.call_args.args[3] is not None

    def test_the_drawn_thumbnail_is_used_unless_it_does_not_fit_the_video(self):
        self.assertEqual(self.finish({"cover_fits": True}, True), (True, True))
        self.assertEqual(self.finish({"cover_fits": False}, True), (False, True))
        self.assertEqual(self.finish(None, True), (True, True))  # nobody could look today
        self.assertEqual(self.finish(None, False), (False, False))

    def test_the_last_check_looks_at_it_in_the_same_request(self):
        answer = {"broken": False, "problems": [], "opening": 8, "clear_text": 9, "tips": [],
                  "cover_fits": True, "cover_strength": 8, "cover_note": "fine"}
        reply = mock.Mock(status_code=200)
        reply.json.return_value = {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": json.dumps(answer)}]}}]}
        session = mock.Mock()
        session.post.return_value = reply
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(qc, "sheet", return_value=[b"one", b"two"]), \
                mock.patch.dict("os.environ", {"GEMINI_API_KEY": "test"}), mock.patch("builtins.print"):
            seen = qc.look(session, Path("v.mp4"), {"title": "Papa aur gas"}, 40.0, 0, self.picture(folder))
        self.assertEqual((seen["cover_fits"], session.post.call_count), (True, 1))
        self.assertIn("LAST picture", json.dumps(session.post.call_args.kwargs["json"]))

    def test_a_failure_of_the_drawing_costs_nothing(self):
        self.assertIn("'cover'", (film.STUDIO / "daily.html").read_text(encoding="utf-8"))
        with tempfile.TemporaryDirectory() as folder, mock.patch("builtins.print"), \
                mock.patch.object(film, "play", side_effect=RuntimeError("no browser")):
            film.cover(Path(folder), Path(folder))

    def test_every_title_of_the_kids_channel_has_its_moment(self):
        from autopilot import kids

        table = re.search(r"const WHEN = \{(.*?)\};", (film.STUDIO / "cover.js").read_text(encoding="utf-8")).group(1)
        self.assertEqual({kind or "" for kind, _ in kids.TITLES} - set(re.findall(r"'?(\w*)'?: \[", table)), set())

    def test_it_is_sent_again_when_youtube_is_not_ready(self):
        from googleapiclient.errors import HttpError

        def answer(status):
            return HttpError(mock.Mock(status=status, reason="x"), b"{}")

        for replies, tries, done in (([answer(404), answer(503), {}], 3, True), ([answer(403)], 1, False)):
            service = mock.MagicMock()
            send = service.thumbnails.return_value.set.return_value.execute
            send.side_effect = replies
            with tempfile.TemporaryDirectory() as folder, mock.patch.object(youtube.time, "sleep"), mock.patch("builtins.print"):
                self.assertEqual(youtube.set_thumbnail(service, "abc", self.picture(folder)), done)
            self.assertEqual(send.call_count, tries)


class LastCheck(unittest.TestCase):
    STORY = {"title": "Papa ne gas ke saath kya kiya 😱"}

    def test_a_silent_or_frozen_first_second_is_a_fault(self):
        self.assertEqual(qc.opening_faults("max_volume: -4.0 dB", ""), [])
        self.assertIn("silent", qc.opening_faults("max_volume: -62.0 dB", "")[0])
        self.assertIn("silent", qc.opening_faults("", "")[0])
        self.assertIn("still", qc.opening_faults("max_volume: -4.0 dB", "lavfi.freezedetect.freeze_start: 0")[0])

    def test_the_words_of_the_upload(self):
        good = {"title": "Papa ne lighter kyun jalaya? 😱 #Comedy", "description": "Dekho!", "tags": ["gas leak"] * 6}
        self.assertEqual(qc.upload_faults(good), ([], []))
        for change in ({"title": "Jethalal ne gas khol di 😱"}, {"description": "a <b>"}, {"tags": ["mr beast hindi"] * 6}):
            self.assertTrue(qc.upload_faults({**good, **change})[0])
        with self.assertRaises(RuntimeError), mock.patch("builtins.print"):
            qc.words({**good, "tags": ["doraemon"] * 6})

    def review(self, *answers):
        look = mock.Mock(side_effect=answers)
        with mock.patch.object(qc, "opening", return_value=[]), mock.patch.object(qc, "look", look), \
                mock.patch.dict("os.environ", {"GEMINI_API_KEY": "test"}), mock.patch("builtins.print"):
            return qc.review(Path("v.mp4"), self.STORY, 40.0), look.call_count

    def test_broken_pictures_stop_the_upload_only_when_seen_twice(self):
        fine = {"broken": False, "problems": [], "opening": 8, "clear_text": 9, "tips": []}
        bad = {**fine, "broken": True, "problems": ["black picture at the end"]}
        self.assertEqual(self.review(fine)[1], 1)
        self.assertEqual(self.review(bad, fine)[1], 2)  # one bad moment, fine at the others
        self.assertNotIn("pictures", self.review(RuntimeError("free limit used up"))[0])
        with self.assertRaises(RuntimeError):
            self.review(bad, bad)


if __name__ == "__main__":
    unittest.main()
