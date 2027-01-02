import datetime as dt
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

import status


class Status(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for n in (9, 44, 100):
            self.put(f"sources/incremental/Fonte_{n}.proposals.json", dict(source=dict(
                code=f"S{n:02}", coverage=dict(end="2026-12-25"), exhaustive_cutoff="2026-12-03")))
        self.put("data/sources/S09.json", {})
        for key, review, timeline, day in (("EXT-005", "needs_review", "pending_integration", "2026-10-01"),
                                           ("EXT-057", "ai_verified", "integrated", "2026-12-03"),
                                           ("EXT-037", "ai_verified", "integrated", "2026-11-12"),
                                           ("EXT-060", "needs_review", "pending_integration", "2026-12-17")):
            self.event(key, review, timeline, day)
        for n, value in ((12, "ai_verified"), (13, '"needs_review"')):
            self.put(f"content/articles/ART-00{n}.it.md",
                     f'---\ndate: "2026-12-25"\nlinks:\n  status: x\nreview:\n  status: {value}\n---\n\nreview:\n  status: reviewed\n')

    def event(self, key, review="needs_review", timeline="pending_integration", day="2026-12-17", **extra):
        self.put(f"data/events/{key}.json", {**dict(
            id=key, record_type="event", date=dict(start=day, precision="day"), timeline_status=timeline,
            url="https://example.org/" + key, evidence_level="E1", evidence_note=dict(it="nota"),
            known_issues=[], provenance=[], review=dict(status=review)), **extra})

    def put(self, path, value):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(value if isinstance(value, str) else json.dumps(value))

    def test_a_historical_recovery_keeps_the_search_dates(self):
        self.put("sources/incremental/Fonte_101.proposals.json", dict(source=dict(
            code="S101", coverage=dict(end="2025-12-31"), exhaustive_cutoff="2026-12-03")))
        s = status.snapshot(self.root, {}, 7200)
        self.assertEqual((s["last_source_archived"], s["exhaustive_cutoff"], s["targeted_until"]),
                         ("S101", "2026-12-03", "2026-12-25"))

    def test_each_stage_is_distinct(self):
        rows = {"ingest": dict(status="failed", severity="failed", since=0, reason="a | b"),
                "deploy": dict(status="public_verified", severity="ok", sha="a"*40)}
        s = status.snapshot(self.root, rows, 7200)
        self.assertEqual((s["last_source_archived"], s["last_source_imported"], s["sources_waiting"]),
                         ("S100", "S09", ["S44", "S100"]))
        self.assertEqual((s["last_candidate"], s["candidates_waiting"]), ("EXT-060 (2026-12-17)", 2))
        self.assertEqual({k: v for k, v in s["events"].items() if v}, dict(published=2, publishable=1, protected=1))
        self.assertEqual((s["last_published_event"], s["published_events"]), ("EXT-057 (2026-12-03)", 2))
        self.assertEqual((s["last_published_article"], s["drafts_waiting"]), ("ART-0012", ["ART-0013"]))
        self.assertEqual((s["exhaustive_cutoff"], s["targeted_until"]), ("2026-12-03", "2026-12-25"))
        self.assertEqual(s["blocks"], [dict(item="ingest", status="failed", hours=2, reason="a | b")])
        text = status.markdown(s)
        self.assertIn("| Sources waiting for import | 2 (S44 to S100) |", text)
        self.assertIn("| ingest | failed | 2 | a / b |", text)

    def test_every_event_has_exactly_one_category(self):
        original = dict(provenance=[dict(file="sources/original/Fonte_07.csv")])
        self.event("TL-0001", "imported_unreviewed", "integrated", **original)
        self.event("EXT-001", "imported_unreviewed", **original)
        self.event("EXT-035", evidence_level="E3")
        self.event("EXT-061", date=dict(start="2026-12", precision="month"))
        self.event("EXT-062", record_type="dataset_metadata")
        self.event("EXT-063", "superseded")
        self.put("data/events/EXT-064.json", dict(id="EXT-064", date=dict(start="2026-12-17")))
        events = status.snapshot(self.root, {}, 0)["events"]
        self.assertEqual(events, dict(baseline=1, published=2, publishable=1, ineligible=3, protected=1,
                                      historical=1, unclassified=2))
        self.assertEqual(sum(events.values()), len(list(self.root.glob("data/events/*.json"))))

    def test_categories_add_up_to_the_archive(self):
        root = Path(__file__).parents[1]
        s = status.snapshot(root, {}, 0)
        self.assertEqual(sum(s["events"].values()), len(list(root.glob("data/events/*.json"))))
        self.assertEqual(s["events"]["unclassified"], 0)
        waiting = [e for e in status.load(root, "data/events/*.json") if e["timeline_status"] == "pending_integration"]
        self.assertEqual(s["candidates_waiting"], len(waiting))

    def git(self, *args, date=None):
        # Identity and dates are set here, and ambient GIT_* variables never reach the temporary repository.
        env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_SYSTEM=os.devnull)
        if date:
            env.update(GIT_AUTHOR_DATE=date, GIT_COMMITTER_DATE=date)
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.org", *args],
                       cwd=self.root, env=env, check=True, capture_output=True)

    def commit(self, date):
        self.git("add", "-A")
        self.git("commit", "-qm", "x", date=date)

    def test_daily_flow_from_history(self):
        now = int(dt.datetime(2026, 12, 29, 12, tzinfo=dt.timezone.utc).timestamp())
        self.assertIsNone(status.snapshot(self.root, {}, now)["flow"])
        self.git("init", "-q")
        self.commit("2026-12-01T10:00:00Z")
        self.event("EXT-061")
        self.event("EXT-062")
        self.commit("2026-12-27T23:30:00Z")  # 28 December in Rome
        self.event("EXT-061", "ai_verified", "integrated")
        self.event("EXT-062", day="2026-12-16")  # a correction is neither an entry nor an exit
        self.commit("2026-12-29T07:00:00Z")
        self.event("EXT-057", day="2026-12-03")  # withdrawn: it waits again
        self.commit("2026-12-29T08:00:00Z")
        s = status.snapshot(self.root, {}, now)
        self.assertEqual(len(s["flow"]), status.FLOW_DAYS)
        self.assertEqual(s["flow"][-3:], [dict(day="2026-12-27", entered=0, published=0, returned=0, dropped=0),
                                          dict(day="2026-12-28", entered=2, published=0, returned=0, dropped=0),
                                          dict(day="2026-12-29", entered=0, published=1, returned=1, dropped=0)])
        text = status.markdown(s)
        self.assertIn("| 2026-12-28 | 2 | 0 | 0 | 0 | 2 |", text)

    def test_readiness_is_separate_from_the_structural_category(self):
        s = status.snapshot(self.root, {}, 0)
        self.assertEqual(s["events"]["publishable"], 1)
        self.assertEqual({k: v for k, v in s["readiness"]["states"].items() if v}, dict(unknown=1))
        self.assertFalse(s["readiness"]["open_prs_read"])
        text = status.markdown(s)
        self.assertIn("structural prefilter", text)
        self.assertIn("| unknown | 1 |", text)
        self.put("docs/runs/manifests/C-EXT-1.json", "{")
        s = status.snapshot(self.root, {}, 0)
        self.assertIsNone(s["readiness"])
        self.assertIn("Not measured", status.markdown(s))

    def test_shallow_history_is_not_measured(self):
        self.git("init", "-q")
        self.commit("2026-12-27T10:00:00Z")
        self.event("EXT-061")
        self.commit("2026-12-28T10:00:00Z")
        with tempfile.TemporaryDirectory() as tmp:
            clone = Path(tmp, "clone")
            self.git("clone", "-q", "--depth", "1", self.root.as_uri(), str(clone))
            s = status.snapshot(clone, {}, 1798459200)
        self.assertIsNone(s["flow"])
        self.assertIn("full history", status.markdown(s))

    def test_empty_repository(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIn("| Last source archived | none |", status.markdown(status.snapshot(Path(tmp), {}, 0)))


if __name__ == "__main__":
    unittest.main()
