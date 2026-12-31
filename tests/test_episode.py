"""The long wide-screen episodes: every line is recorded exactly once, and the saved story fits the studio."""
import re
import unittest

from autopilot import dub, film, qc


class Episode(unittest.TestCase):
    def setUp(self):
        self.story = film.sample("gullak-raaz")

    def test_every_line_is_in_one_recording(self):
        takes = dub.takes(self.story, self.story["lines"])
        self.assertEqual(sorted(line["id"] for _, mine in takes for line in mine), list(range(1, len(self.story["lines"]) + 1)))
        for people, mine in takes:
            self.assertLessEqual(len(people), 2)  # Google allows two voices per request
            self.assertEqual({line["who"] for line in mine}, set(people))
        broken = {**self.story, "takes": self.story["takes"][1:]}
        with self.assertRaises(ValueError):
            dub.takes(broken, self.story["lines"])

    def test_a_short_story_is_recorded_as_before(self):
        story = {"cast": ["papa", "mummy", "kabir"]}
        lines = [{"id": 1, "who": "papa"}, {"id": 2, "who": "kabir"}, {"id": 3, "who": "mummy"}]
        self.assertEqual([(who, [line["id"] for line in mine]) for who, mine in dub.takes(story, lines)],
                         [(["papa", "mummy"], [1, 3]), (["kabir"], [2])])

    def test_the_story_fits(self):
        self.assertEqual((self.story["size"], self.story["long"], self.story["show"]), ([1920, 1080], True, "episode"))
        self.assertIn("episode", qc.KINDS)
        self.assertEqual(set(self.story["voices"]), set(self.story["cast"]))
        for line in self.story["lines"]:
            self.assertIn(line["who"], self.story["cast"])
            self.assertFalse(re.search(r"[A-Za-z0-9]", line["voice"]), line["id"])
            self.assertEqual(len(line["voice"].split()), len(line["text"].split()), line["id"])


if __name__ == "__main__":
    unittest.main()
