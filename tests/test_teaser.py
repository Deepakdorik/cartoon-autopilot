"""The teaser of a long episode: same lines, same recordings, but a Short of its own."""
import json
import re
import tempfile
import unittest
from pathlib import Path

from autopilot import film, qc, youtube


class Teaser(unittest.TestCase):
    def setUp(self):
        self.whole, self.story = film.sample("gullak-raaz"), film.sample("gullak-teaser")

    def test_it_is_a_short_with_the_same_lines(self):
        self.assertEqual(self.story["lines"], self.whole["lines"])
        self.assertNotEqual(self.story["title"], self.whole["title"])
        for key in ("long", "size", "public"):
            self.assertNotIn(key, self.story)
        self.assertIn(self.story["show"], qc.KINDS)
        self.assertIn("#Shorts", youtube.hashtags(self.story))
        self.assertEqual(qc.upload_faults(youtube.build_body(self.story)["snippet"])[0], [])

    def test_the_recordings_of_the_long_story_are_used_again(self):
        with tempfile.TemporaryDirectory() as folder:
            earlier, work = Path(folder) / "earlier", Path(folder) / "work"
            (earlier / "voice").mkdir(parents=True)
            (earlier / "voice" / "voice-1.wav").write_bytes(b"sound")
            lines = [{**line, "cut": [1, 0, 2]} for line in self.whole["lines"]]
            (earlier / "daily.json").write_text(json.dumps({"lines": lines}), encoding="utf-8")
            film.write(work, "sample:gullak-teaser", True, earlier)
            made = json.loads((work / "daily.json").read_text(encoding="utf-8"))
            self.assertEqual((made["show"], made["lines"]), ("teaser", lines))
            self.assertEqual((work / "voice" / "voice-1.wav").read_bytes(), b"sound")
            (earlier / "daily.json").write_text(json.dumps({"lines": lines[1:]}), encoding="utf-8")
            with self.assertRaises(ValueError):
                film.write(work, "sample:gullak-teaser", True, earlier)

    def test_every_file_the_studio_loads_is_there(self):  # a missing one stops the page without a word (1 Jan 2027)
        missing = {f"{page.name}: {name}" for page in film.STUDIO.glob("*.*") if page.suffix in (".js", ".html")
                   for name in re.findall(r"(?:from |import\()'\./([\w-]+\.js)'", page.read_text(encoding="utf-8"))
                   if not (film.STUDIO / name).is_file()}
        self.assertEqual(missing, set())


if __name__ == "__main__":
    unittest.main()