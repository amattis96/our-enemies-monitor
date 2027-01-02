import datetime as dt
import json
import unittest
from unittest.mock import patch

import acquisition
import orders
import precheck
import supervisor


class OrderTests(unittest.TestCase):
    def setUp(self):
        self.day = "2026-12-22"
        self.order = orders.build(self.day, "a"*40, "S26", "2026-12-18", "2026-12-03", [], ["cyber"])

    def test_incomplete_cannot_create_pr(self):
        for state in ("ready", "partial"):
            self.order["state"] = state
            self.order["delivery"] = {"version": 1}
            with patch("acquisition.read", return_value=(json.dumps(self.order).encode(), "")), \
                    patch("acquisition.pages", return_value=[]), patch("acquisition.ref", return_value="b"*40), \
                    patch("acquisition.post") as post:
                self.assertEqual(acquisition.deliver(self.day, "b"*40, "a"*40), "PENDING " + state)
                post.assert_not_called()
            self.assertEqual(orders.phase(self.order, "2026-12-23"), "gap")
            self.assertEqual(self.order["window"]["start"], "2026-12-15")

    def test_complete_requires_evidence(self):
        self.order["state"] = "complete"
        with self.assertRaises(ValueError):
            orders.decode(json.dumps(self.order), self.day)
        self.order["negative"] = dict(sources=["https://a.org", "https://b.org"], reason="Checked", dedup="Prior")
        self.assertEqual(orders.phase(orders.decode(json.dumps(self.order), self.day), self.day),
                         "negative_pending_review")
        self.order["delivery"] = {"version": 1}
        with self.assertRaises(ValueError):
            orders.decode(json.dumps(self.order), self.day)

    def test_daily_gap(self):
        job = supervisor.Supervisor.__new__(supervisor.Supervisor)
        job.rows, job.errors, job.old, job.refs, job.prs = {}, [], {}, {}, []
        job.now = 1
        with patch("supervisor.NOW", dt.datetime(2026, 12, 22, 0, 0, tzinfo=supervisor.ROME)):
            job.acquisition()
        job.classify()
        self.assertEqual(job.rows["A:2026-12-21"]["severity"], "gap")
        self.assertEqual(job.rows["A:2026-12-22"]["status"], "pending")
        self.assertFalse(job.errors)

    def test_dedup(self):
        item = dict(date=self.day, title="Council adopts measures", urls=["https://a.org"], id="new")
        corpus = [dict(item, id="EXT-040"), dict(item, id="EXT-041", urls=[], title="Council adopts measure")]
        self.assertEqual(precheck.matches(item, corpus), [["EXT-040", "same URL"], ["EXT-041", "date + similar title"]])
        self.assertEqual(precheck.urls("https://a.org/1 https://a.org/1"), ["https://a.org/1"])

    def test_precheck_preserves_distinct_pr_base(self):
        tip, old, main = "a"*40, "b"*40, "c"*40
        pr = dict(number=104, head=dict(sha=tip), base=dict(sha=old))
        with patch("precheck.api", side_effect=[dict(truncated=False, tree=[]), dict(check_runs=[])]), \
                patch("precheck.pages", return_value=[]):
            row, _ = precheck.inspect(pr, main, [])
        self.assertEqual(row["pr_base"], old)
        report = json.loads(row["body"].split("~~~json\n")[1].split("\n~~~")[0])
        self.assertEqual((report["base"], report["pr_base"], report["head"]), (main, old, tip))

    def test_manifest_review_visibility(self):
        tip = "a"*40
        ref = "agent/runs-C-2026-W51"
        self.assertRegex(ref, "^" + precheck.ALLOWED + "$")
        self.assertNotRegex(ref + "-test", "^" + precheck.ALLOWED + "$")
        pr = dict(number=95, head=dict(sha=tip, ref=ref), base=dict(sha=tip),
                  created_at="2026-12-20T12:22:45Z")
        path = "docs/runs/manifests/C-20261220T122245Z.json"
        entry = dict(path=path, mode="100644", sha=tip)
        files = [dict(filename=path, status="added", sha=tip)]
        with patch("precheck.api", side_effect=[dict(truncated=False, tree=[entry]), dict(check_runs=[])]), \
                patch("precheck.pages", return_value=files), patch("precheck.read") as read:
            row, proposed = precheck.inspect(pr, tip, [])
            read.assert_not_called()
        self.assertIn(path, row["body"])
        self.assertEqual(proposed, [])
        scan = supervisor.Supervisor.__new__(supervisor.Supervisor)
        scan.now = int(supervisor.NOW.timestamp())
        scan.prs = [pr, dict(pr, draft=True), dict(pr, labels=[dict(name="automerge:hold")])]
        with patch.object(scan, "record") as record:
            scan.review()
            record.assert_called_once()
            self.assertEqual(record.call_args.args[0], "pr:95")

    def test_archive_comparison_covers_every_passage(self):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            def write(path, text):
                (root / path).parent.mkdir(parents=True, exist_ok=True)
                (root / path).write_text(text)
            def event(i, day, title):
                write(f"data/events/{i}.json", json.dumps(dict(id=i, date=dict(start=day), title={"it": title},
                                                               description={"it": "Testo"})))
            event("EXT-052", "2026-11-23", "Proposta del pacchetto di sanzioni")
            event("EXT-060", "2026-12-17", "Sabotaggio ferroviario")
            write("sources/original/Fonte_00.md", "Intro\n\n" + "Il pacchetto di sanzioni fu discusso a lungo dagli Stati membri. " * 2)
            write("data/sources/S01.json", '{"url": "https://a.org/x"}')
            archive = precheck.Archive(root)
            result = archive.compare("NEW", "2026-12-17", "Adozione del pacchetto di sanzioni", "", ["https://a.org/x"])
            self.assertEqual((len(archive.files), len(archive.rows)), (4, 3))
            self.assertEqual(result["closest"][0][0], "EXT-052 (data/events/EXT-052.json)")
            self.assertEqual(result["closest"][1][0], "sources/original/Fonte_00.md:3")
            self.assertEqual(result["same_date"], ["EXT-060 (data/events/EXT-060.json)"])
            self.assertEqual(result["same_url"], [["https://a.org/x", "data/sources/S01.json"]])
            own = archive.compare("EXT-052", "2026-11-23", "Proposta del pacchetto di sanzioni", "", [])
            self.assertNotIn("EXT-052", json.dumps(own["closest"] + own["same_date"]))

    def test_precheck_reports_archive_scope(self):
        from pathlib import Path
        tip, path = "a"*40, "sources/incremental/Fonte_27.proposals.json"
        entry = dict(path=path, mode="100644", sha=tip, size=10)
        pr = dict(number=120, head=dict(sha=tip, ref="research/fonte-27-2026-12-21"), base=dict(sha=tip))
        doc = dict(schema_version="1.1", source=dict(code="S27"), references=[], operations=[dict(
            op="create_event", item="NEW", date=dict(start="2026-12-17"), title={"it": "Adozione"},
            description={"it": "Testo"}, sources=[])])
        archive = precheck.Archive(Path(__file__).resolve().parents[1])
        with patch("precheck.api", side_effect=[dict(truncated=False, tree=[entry]), dict(check_runs=[])]), \
                patch("precheck.pages", return_value=[dict(filename=path, status="added", sha=tip)]), \
                patch("precheck.read", return_value=(json.dumps(doc).encode(), tip)):
            row, _ = precheck.inspect(pr, tip, [], archive)
        report = json.loads(row["body"].split("~~~json\n")[1].split("\n~~~")[0])["archive_comparison"]
        self.assertEqual(report["scope"], dict(base=tip, files=len(archive.files), passages=len(archive.rows)))
        self.assertEqual(len(report["items"][0]["closest"]), 10)
