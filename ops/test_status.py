import json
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
            self.put(f"data/events/{key}.json", dict(id=key, date=dict(start=day), timeline_status=timeline,
                                                     review=dict(status=review)))
        for n, value in ((12, "ai_verified"), (13, '"needs_review"')):
            self.put(f"content/articles/ART-00{n}.it.md",
                     f'---\ndate: "2026-12-25"\nlinks:\n  status: x\nreview:\n  status: {value}\n---\n\nreview:\n  status: reviewed\n')

    def put(self, path, value):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(value if isinstance(value, str) else json.dumps(value))

    def test_each_stage_is_distinct(self):
        rows = {"ingest": dict(status="failed", severity="failed", since=0, reason="a | b"),
                "deploy": dict(status="public_verified", severity="ok", sha="a"*40)}
        s = status.snapshot(self.root, rows, 7200)
        self.assertEqual((s["last_source_archived"], s["last_source_imported"], s["sources_waiting"]),
                         ("S100", "S09", ["S44", "S100"]))
        self.assertEqual((s["last_candidate"], s["candidates_waiting"], s["protected_candidates"]),
                         ("EXT-060 (2026-12-17)", 1, 1))
        self.assertEqual((s["last_published_event"], s["published_events"]), ("EXT-057 (2026-12-03)", 2))
        self.assertEqual((s["last_published_article"], s["drafts_waiting"]), ("ART-0012", ["ART-0013"]))
        self.assertEqual((s["exhaustive_cutoff"], s["targeted_until"]), ("2026-12-03", "2026-12-25"))
        self.assertEqual(s["blocks"], [dict(item="ingest", status="failed", hours=2, reason="a | b")])
        text = status.markdown(s)
        self.assertIn("| Sources waiting for import | 2 (S44 to S100) |", text)
        self.assertIn("| ingest | failed | 2 | a / b |", text)

    def test_empty_repository(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIn("| Last source archived | none |", status.markdown(status.snapshot(Path(tmp), {}, 0)))


if __name__ == "__main__":
    unittest.main()
