"""The daily children's episodes: always new, always honest, always declared as made for kids."""
import re
import unittest
from datetime import datetime, timedelta, timezone
from unittest import mock

from autopilot import config, history, kids, qc, youtube

STUDIO = config.ROOT / "studio"


def a_season(days: int) -> list[dict]:
    entries = history.load(kids.STATE)[:1]
    start = datetime(2026, 12, 26)
    for number in range(days):
        story = kids.create(entries, (start + timedelta(days=number)).date().isoformat())
        entries.append({"date": story["day"], "video_id": f"v{number}", **{k: story[k] for k in (
            "title", "title_kind", "big", "small", "food", "place", "scenes")}, "story": story})
    return entries


class KidsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.season = a_season(120)

    def test_the_studio_knows_every_name(self):
        scenes = (STUDIO / "munchy-scenes.js").read_text(encoding="utf-8")
        for block, names in (("OPEN", kids.OPENINGS), ("LOSS", kids.PLOTS), ("SHARE", kids.SHARES), ("BONUS", kids.BONUSES),
                             ("TRY", [n for tries, _ in kids.PLOTS.values() for n in tries]),
                             ("TEAM", [n for _, teams in kids.PLOTS.values() for n in teams])):
            body = scenes.split(f"export const {block} = ")[1].split("\n};")[0]
            self.assertEqual(sorted(re.findall(r"^  (\w+): C =>", body, re.MULTILINE)), sorted(names), block)
        zoo, meadow = ((STUDIO / name).read_text(encoding="utf-8") for name in ("zoo.js", "meadow.js"))
        foods, show = ((STUDIO / name).read_text(encoding="utf-8") for name in ("foods.js", "munchy.js"))
        for animal in (*kids.BIG, *kids.SMALL):
            self.assertRegex(zoo, rf"(?m)^  {animal}: {{ size")
        for place in kids.PLACES:
            self.assertRegex(meadow, rf"(?m)^  {place}: ")
        for food in kids.FOODS:
            self.assertRegex(foods, rf"(?m)^  '?{food}'?: ")
            self.assertRegex(show, rf"[ {{]'?{food}'?: \[")

    def test_every_sound_exists(self):
        scenes, sound = ((STUDIO / name).read_text(encoding="utf-8") for name in ("munchy-scenes.js", "munchy-sound.js"))
        noises = sound.split("const NOISE = {")[1]
        for cue in set(re.findall(r"\[(?:[\d.]+|[a-zA-Z]\w*(?: [-+] [\d.]+)?|from [-+] [\d.]+), '(\w+)'", scenes)):
            self.assertRegex(noises, rf"\b{cue}(:|,)", cue)

    def test_the_long_episode_fits_together(self):
        from autopilot import film

        story = film.sample("hungry-hamster")
        scenes, sound, more, stage, silly = ((STUDIO / name).read_text(encoding="utf-8") for name in
                                      ("long-scenes.js", "munchy-sound.js", "long-sound.js", "long.js", "orchestra.js"))
        cast = {"hamster", "elephant", "bear", "pig", "chick1", "chick2", "chick3", "word"}
        used = set(re.findall(r"\[[\d.]+(?: \+ [^,\]]+)?, '([a-zA-Z0-9]+)'", scenes)) - cast
        self.assertGreater(len(used), 40)
        for name in used:
            self.assertRegex(sound.split("const NOISE = {")[1] + more.split("const MORE = {")[1] + silly.split("const SILLY")[1], rf"\b{name}(:|,)", name)
        self.assertIn(f"{story['long']}: {{", scenes.split("export const STORIES")[1])
        self.assertEqual(story["size"], [1920, 1080])
        self.assertIn("W = 1920, H = 1080", stage)
        body = kids.build_body(story)
        self.assertEqual(qc.upload_faults(body["snippet"])[0], [])
        self.assertNotIn("#Shorts", body["snippet"]["title"] + body["snippet"]["description"])
        self.assertTrue(body["status"]["selfDeclaredMadeForKids"])
        wide = {"streams": [{"codec_type": "video", "width": 1920, "height": 1080}, {"codec_type": "audio"}], "format": {"duration": "225"}}
        self.assertEqual(film.faults(wide, "mean_volume: -16.0 dB", story["seconds"], story["size"]), [])
        self.assertTrue(film.faults(wide, "mean_volume: -16.0 dB", story["seconds"]))

    def test_the_song_fits_together(self):
        from autopilot import film, sing

        story, song = film.sample("bunny-song"), sing.load("bunny")
        scenes, music, sound, silly, plots, stage = ((STUDIO / name).read_text(encoding="utf-8") for name in (
            "dance-scenes.js", "dance-sound.js", "munchy-sound.js", "orchestra.js", "long-scenes.js", "long.js"))
        cues = set(re.findall(r"\[[\d.]+, '(\w+)'[,\]](?! \d+, \.)", scenes.split("// ============================== the bars")[1])) - {"word"}
        self.assertGreater(len(cues), 10)
        noises = ("hamster, pig, bear, elephant, " + music.split("const MORE = {")[1] + silly.split("const SILLY")[1]
                  + sound.split("const NOISE = {")[1])
        for name in cues:
            self.assertRegex(noises, rf"\b{name}(:|,)", name)
        bars = [int(number) for number in re.findall(r"^  bar\((\d+),", scenes, re.M)]
        self.assertEqual(bars, list(range(song["bars"])))  # one shot for every bar
        known = scenes.split("const WIDE = {")[1].split("}")[0]
        for line in song["lines"]:
            self.assertTrue(set(line["who"]) <= set(sing.SINGERS))
            self.assertEqual("band" in line, "chords" in line)
            for before, after in zip(line["notes"], line["notes"][1:]):
                self.assertLessEqual(before[0] + before[2], after[0] + .001, line["bar"])  # nobody sings two words at once
            for start, note, long, phrase, part in line["notes"]:
                text = sing.syllables(song["phrases"][phrase])[part]
                self.assertRegex(known, rf"(?<![\w']){re.escape(re.sub(r'[^a-z]', '', text.lower()) if chr(39) not in text else text.lower().strip('?!,.'))}\"?:", text)
                self.assertLess(start + long, 4.01)
        for spoken, parts in song["phrases"].values():
            self.assertEqual(sing.plain(spoken), sing.plain(parts))
        self.assertIn(f"  {story['long']}: DANCE,", plots)
        self.assertIn("this.over?.(", stage)
        seconds = song["bars"] * 4 * song["beat"]
        self.assertTrue(story["seconds"][0] <= seconds <= story["seconds"][1])
        body = kids.build_body(story)
        self.assertEqual(qc.upload_faults(body["snippet"])[0], [])
        self.assertIn("Hoppy hippo, hop!", body["snippet"]["description"])
        self.assertNotIn("No words", body["snippet"]["description"])
        self.assertTrue(body["status"]["selfDeclaredMadeForKids"])

    def test_a_spoken_phrase_is_cut_and_put_on_the_beat(self):
        import numpy as np
        from autopilot import sing

        rate, tone = sing.RATE, lambda sec: np.sin(np.arange(int(sec * sing.RATE)) * 2 * np.pi * 220 / sing.RATE) * .5
        quiet = lambda sec: np.zeros(int(sec * rate))  # noqa: E731
        sound = np.concatenate([quiet(.3), tone(.5), quiet(.9), tone(.2), quiet(.15), tone(.3), quiet(1.0), tone(.4), quiet(.3)])
        cuts = sing.pieces(sound, 3)
        self.assertEqual(len(cuts), 3)
        self.assertAlmostEqual(cuts[1][0], 1.64, delta=.05)  # the short pause inside the second phrase stays inside
        self.assertAlmostEqual(cuts[1][1], 2.47, delta=.06)
        spoken = mock.Mock(marks=[0, 40, 90], vowels=[10, 52], closes=[34, 80])
        source, gain = sing.path(spoken, [(0, 0.0, .25), (1, .25, .4)], .5, 300)
        self.assertEqual(round(source[100]), 10)  # half a second of air, then the first vowel exactly on the beat
        self.assertEqual(round(source[150]), 52)
        self.assertTrue(source[89] < 0 <= source[91])
        self.assertTrue(gain[100] == 1 and gain[240] == 0)
    def test_no_two_episodes_tell_the_same_story(self):
        plots = [tuple(entry["scenes"]) for entry in self.season]
        self.assertEqual(len(plots), len(set(plots)))
        titles = [entry["title"] for entry in self.season]
        self.assertGreater(len(set(titles)), len(titles) - 4)
        for before, after in zip(self.season, self.season[1:]):
            self.assertFalse(before["big"] == after["big"] or before["small"] == after["small"] or before["food"] == after["food"]
                             or before["place"] == after["place"], after)
            self.assertNotEqual(set(before["scenes"][2:4]), set(after["scenes"][2:4]))
        for field, options in (("big", kids.BIG), ("small", kids.SMALL), ("food", kids.FOODS), ("place", kids.PLACES)):
            self.assertEqual({entry[field] for entry in self.season}, set(options))

    def test_stories_make_sense(self):
        for entry in self.season[1:]:
            tries, teams = kids.PLOTS[entry["scenes"][1]]
            self.assertTrue(set(entry["scenes"][2:4]) <= set(tries) and entry["scenes"][4] in teams)
            self.assertFalse(entry["food"] == "apple" and "blow" in entry["scenes"])
            self.assertFalse(entry["small"] == "frog" and "hop" in entry["scenes"])
            self.assertTrue(not entry["title_kind"] or entry["title_kind"] in entry["scenes"])

    def test_the_words_of_every_upload_are_clean(self):
        for entry in self.season[1:]:
            snippet = kids.build_body(entry["story"])["snippet"]
            self.assertEqual(qc.upload_faults(snippet)[0], [], snippet["title"])
            self.assertEqual(qc.upload_faults(snippet)[1], [], snippet["title"])
            self.assertLessEqual(len(snippet["title"]), 100)

    def test_it_is_always_declared_as_made_for_kids(self):
        when = datetime(2026, 12, 28, 20, tzinfo=timezone.utc)
        status = kids.build_body(self.season[1]["story"], when)["status"]
        self.assertIs(status["selfDeclaredMadeForKids"], True)
        self.assertEqual((status["privacyStatus"], status["publishAt"]), ("private", "2026-12-28T20:00:00Z"))

    def test_one_episode_a_day_when_children_are_free(self):
        def slot(text, entries=()):
            return kids.next_slot(list(entries), datetime.fromisoformat(text).replace(tzinfo=timezone.utc))
        day, opens = slot("2026-12-28T06:00")  # a Monday, one in the morning in New York
        self.assertEqual((day, opens.astimezone(timezone.utc).hour), ("2026-12-28", 20))
        self.assertEqual(slot("2026-12-28T21:00"), ("2026-12-28", None))  # after school: at once
        self.assertEqual(slot("2026-12-29T01:00")[0], "2026-12-29")  # too late for Monday
        self.assertEqual(slot("2026-12-27T08:00")[1].astimezone(timezone.utc).hour, 14)  # Sunday morning
        day, opens = slot("2026-12-25T13:00", history.load(kids.STATE)[:1])  # Friday is done: Saturday's is made ahead
        self.assertEqual((day, opens.astimezone(timezone.utc).hour), ("2026-12-26", 14))
        both = [{"date": "2026-12-28"}, {"date": "2026-12-29"}]
        self.assertEqual(slot("2026-12-28T06:00", both[1:])[0], "2026-12-28")  # today's always comes first
        self.assertIsNone(slot("2026-12-28T06:00", both))  # never more than one day ahead

    def test_more_of_what_children_watch(self):
        entries = [{"big": "lion" if n % 2 else "bear", "views": 900 if n % 2 else 100, "days": 5} for n in range(8)]
        self.assertGreater(kids.boost(entries, lambda e: e["big"] == "lion"), 1.2)
        self.assertLess(kids.boost(entries, lambda e: e["big"] == "bear"), 1)
        self.assertEqual(kids.boost(entries[:3], lambda e: True), 1.0)

    def test_only_the_right_channel(self):
        client = mock.Mock()
        client.channels().list().execute.return_value = {"items": [{"snippet": {"customUrl": "@MunchyMeadow"}}]}
        youtube.check_channel(client, kids.HANDLE)
        with self.assertRaises(RuntimeError):
            youtube.check_channel(client)


if __name__ == "__main__":
    unittest.main()
