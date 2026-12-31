"""The automatic road trip: it stays off until the owner switches it on, remembers yesterday, and only says checked words."""
import json
import random
import re
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

from autopilot import dub, kids, kids_approved, kidtrip, qc

ROOT = Path(__file__).resolve().parent.parent
MORNING = datetime(2027, 1, 5, 7, 0, tzinfo=kids.VIEWERS)  # a Tuesday


def state(**more):
    return {"on": True, "next": {"day": 3, "land": "snow", "hide": "egg"}, "days": [], **more}


def travel(count):
    """A long trip with the saved lines only."""
    trip, stories = state(), []
    for number in range(count):
        story = kidtrip.create(None, trip, f"day-{number}")
        stories.append(story)
        trip["days"].append({"day": story["day"], "date": f"day-{number}", "title": story["title"], "friend": story["friend"],
                             "game": story["game"], "land": story["to"]["land"], "hide": story["to"]["hide"],
                             "said": [line["text"] for line in story["lines"]]})
        trip["next"] = {"day": story["day"], "land": story["to"]["land"], "hide": story["to"]["hide"]}
    return stories


class Switch(unittest.TestCase):
    def test_nothing_happens_while_it_is_off(self):
        self.assertIsNone(kidtrip.next_slot(state(on=False), MORNING))
        self.assertIsNone(kidtrip.next_slot(state(next=None), MORNING))
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "state.json"
            self.assertFalse(kidtrip.load(path)["on"])
            path.write_text('{"on": "yes", "days": []}', encoding="utf-8")
            self.assertFalse(kidtrip.load(path)["on"])  # only a real true switches it on

    def test_public_when_american_children_are_free(self):
        day, opens = kidtrip.next_slot(state(), MORNING)
        self.assertEqual((day, opens.hour), ("2027-01-05", 17))
        self.assertEqual(kidtrip.next_slot(state(days=[{"date": day}]), MORNING)[0], "2027-01-06")
        self.assertIsNone(kidtrip.next_slot(state(days=[{"date": day}, {"date": "2027-01-06"}]), MORNING))
        self.assertEqual(kidtrip.next_slot(state(), MORNING.replace(hour=16, minute=45))[0], "2027-01-06")
        self.assertEqual(kidtrip.next_slot(state(), datetime(2027, 1, 9, 6, 0, tzinfo=kids.VIEWERS))[1].hour, 11)

    def test_it_waits_for_its_first_day_and_keeps_clear_of_other_videos(self):
        trip, quiz = state(**{"from": "2027-01-02"}), datetime(2027, 1, 2, 11, tzinfo=kids.VIEWERS)
        for day in (datetime(2026, 12, 31, 8, 30, tzinfo=kids.VIEWERS), datetime(2026, 12, 31, 23, 50, tzinfo=kids.VIEWERS)):
            self.assertIsNone(kidtrip.next_slot(trip, day, {quiz}))
        day, opens = kidtrip.next_slot(trip, datetime(2027, 1, 1, 3, 47, tzinfo=kids.VIEWERS), {quiz})
        self.assertEqual((day, opens.hour), ("2027-01-02", 13))  # the quiz has 11 AM
        self.assertEqual(kidtrip.next_slot(trip, datetime(2027, 1, 1, 3, 47, tzinfo=kids.VIEWERS))[1].hour, 11)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "kids-approved.json"
            self.assertEqual(kidtrip.booked(path), set())
            path.write_text('{"quiz": {"public": "2027-01-02T11:00:00-05:00"}}', encoding="utf-8")
            self.assertEqual(kidtrip.booked(path), {quiz})

    def test_upload_is_refused_when_off(self):
        story = kidtrip.create(None, state(), "x")
        with mock.patch("autopilot.film.finish", return_value=story), mock.patch("autopilot.youtube.upload") as upload, \
                mock.patch.object(kidtrip, "load", return_value=state(on=False)):
            kidtrip.post(Path("work"), Path("parts"), True)
        upload.assert_not_called()


class Trip(unittest.TestCase):
    def test_every_day_answers_yesterday_and_changes(self):
        stories = travel(60)
        self.assertEqual([story["day"] for story in stories], list(range(4, 64)))
        for old, new in zip(stories, stories[1:]):
            self.assertEqual(old["to"], new["from"])
            self.assertNotEqual(new["from"]["land"], new["to"]["land"])
            self.assertNotEqual(new["from"]["hide"], new["to"]["hide"])
            self.assertNotEqual(old["game"], new["game"])
        for start in range(50):
            self.assertEqual(len({story["friend"] for story in stories[start:start + 10]}), 10)
        self.assertEqual({story["game"] for story in stories}, set(kidtrip.BOOK["games"]))
        self.assertEqual({story["to"]["hide"] for story in stories}, set(kidtrip.BOOK["hides"]))
        self.assertTrue(all(story["to"]["hide"] == "pile" for story in stories if story["game"] == "sneeze"))
        self.assertEqual(stories[0]["friends"], 6)
        self.assertEqual(stories[-1]["friends"], 15)
        self.assertGreater(len({re.sub(r" Road Trip.*", "", story["title"]) for story in stories}), 15)

    def test_words_of_the_upload(self):
        for story in travel(60):
            body = kids_approved.build_body(story, MORNING)
            self.assertEqual(qc.upload_faults(body["snippet"]), ([], []), story["title"])
            self.assertTrue(body["status"]["selfDeclaredMadeForKids"])
            self.assertIn("made with AI", body["snippet"]["description"])
            self.assertNotIn("{", json.dumps([story["lines"], story["title"], story["description"]]).replace("{\"", ""))

    def test_every_saved_line_passes_the_checks(self):
        book = kidtrip.BOOK
        for number, game in enumerate(book["games"]):
            for friend in book["friends"]:
                for hide in book["hides"]:
                    lands = random.Random(f"{game}{friend}{hide}").sample(sorted(book["places"]), 2)
                    day = {"day": 4, "friend": friend, "friends": 6, "game": game, "old": {"land": lands[0], "hide": hide},
                           "land": lands[1], "hide": "pile" if game == "sneeze" else sorted(book["hides"])[number]}
                    for row in kidtrip.slots(day):
                        for line in row["lines"]:
                            self.assertEqual(kidtrip.faults(line, row, day), [], line)

    def test_a_picture_for_every_line(self):
        code = (ROOT / "studio" / "kidday.js").read_text(encoding="utf-8")
        for story in travel(12):
            for line in story["lines"]:
                if line["show"] == "land":
                    self.assertIn(f"case '{line['cam'][0]}'", code)
            self.assertLessEqual(set(story["cast"]), set(story["crew"]))
            self.assertLessEqual({line["to"] for line in story["lines"]}, {"viewer", "danger", *story["crew"]})

    def test_voices(self):
        for story in travel(12):
            for pair in dub.groups(story["cast"], story["sex"], story["apart"]):
                self.assertEqual(len({story["sex"][name] for name in pair}), len(pair))  # two alike are never recorded together
            self.assertEqual(len(set(story["voices"].values())), 4)
        self.assertEqual(kidtrip.spoken("Welcome to SNOW TOWN! ACHOO! It's ME."), "Welcome to Snow Town! Achoo! It's me.")
        self.assertEqual(kidtrip.spoken("I can't see it! One! FOUR!"), "I can't see it! One! Four!")


class Writer(unittest.TestCase):
    def setUp(self):
        self.day = {"day": 4, "friend": "frog", "friends": 6, "game": "hunt", "old": {"land": "snow", "hide": "egg"},
                    "land": "pumpkin", "hide": "box"}
        self.rows = {row["slot"]: row for row in kidtrip.slots(self.day)}

    def test_bad_lines_are_refused(self):
        for text in ("The egg has a monster!", "The egg is moving! It is a frog!", "The egg moves 3 times!", "The thing is MOVING!",
                     "The egg is in Candy Land!", "Peppa Pig is in the egg!", "Who is under the egg?", "The egg", "The " + "very " * 12 + "big egg!"):
            self.assertTrue(kidtrip.faults(text, self.rows["hook"], self.day), text)
        self.assertEqual(kidtrip.faults("Whoa! That egg is DANCING! Who is it?", self.rows["hook"], self.day), [])

    def test_good_lines_are_used_and_bad_ones_replaced(self):
        answers = [{"lines": [{"slot": "hook", "text": "Whoa! That egg is DANCING! Who is it?"}, {"slot": "count", "text": "Nine!"},
                              {"slot": "ask", "text": "You stupid egg!"}, {"slot": "wish", "text": "I like CARS! Can I come?"}]},
                   {"bad": [{"slot": "wish", "why": "test"}]}]
        with mock.patch("autopilot.gemini.ask", side_effect=answers):
            texts = kidtrip.wording(object(), self.day, list(self.rows.values()), state(), random.Random(1))
        self.assertEqual(texts["hook"], "Whoa! That egg is DANCING! Who is it?")
        for slot in ("count", "ask", "wish"):
            self.assertIn(texts[slot], self.rows[slot]["lines"])

    def test_a_broken_answer_never_costs_the_day(self):
        with mock.patch("autopilot.gemini.ask", side_effect=RuntimeError("busy")):
            texts = kidtrip.wording(object(), self.day, list(self.rows.values()), state(), random.Random(1))
        self.assertEqual(set(texts), set(self.rows))


class Workflow(unittest.TestCase):
    def test_only_main_can_post(self):
        text = (ROOT / ".github" / "workflows" / "kids-trip.yml").read_text(encoding="utf-8")
        self.assertNotIn("pull_request", text)
        self.assertIn("github.ref_name == 'main' && inputs.trial != true", text)
        self.assertEqual(text.count("--upload"), 1)


if __name__ == "__main__":
    unittest.main()
