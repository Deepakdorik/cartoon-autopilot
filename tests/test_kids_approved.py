import unittest
from datetime import datetime, timezone

from autopilot import film, kids_approved, qc


class ApprovedKidsShort(unittest.TestCase):
    def test_it_goes_public_two_hours_after_the_daily_episode(self):
        for now, wanted in (("2026-12-30T10:00", "2026-12-30T17:00"),   # Wednesday morning: 5 PM the same day
                            ("2026-12-30T22:10", "2026-12-31T17:00"),   # after 5 PM: the next day
                            ("2027-01-02T03:00", "2027-01-02T11:00")):  # Saturday: 11 AM
            when = kids_approved.free_time(datetime.fromisoformat(now).replace(tzinfo=timezone.utc))
            self.assertEqual(when.strftime("%Y-%m-%dT%H:%M"), wanted)

    def test_a_chosen_day_is_waited_for(self):
        when = kids_approved.free_time(kids_approved.earliest({"not_before": "2100-01-02"}))
        self.assertEqual(when.strftime("%Y-%m-%dT%H:%M"), "2100-01-02T11:00")  # a Saturday: 11 AM
        self.assertLess(kids_approved.earliest({}), when)

    def test_the_words_are_for_children_and_name_the_ai(self):
        story = film.sample("not-a-bunny")
        body = kids_approved.build_body(story, datetime(2026, 12, 30, 22, tzinfo=timezone.utc), ["#Cartoon", "#Shorts"])
        self.assertIs(body["status"]["selfDeclaredMadeForKids"], True)
        self.assertEqual((body["status"]["privacyStatus"], body["status"]["publishAt"]), ("private", "2026-12-30T22:00:00Z"))
        self.assertIn("AI (Veo)", body["snippet"]["description"])
        self.assertEqual(body["snippet"]["description"].count("#Shorts"), 1)
        self.assertLessEqual(len(body["snippet"]["title"]), 100)
        self.assertEqual(qc.upload_faults(body["snippet"])[0], [])


if __name__ == "__main__":
    unittest.main()
