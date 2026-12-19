import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from proof import build, verify
from supervisor import Supervisor, reserve, staged, pending


class Delivery(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.job = Supervisor.__new__(Supervisor)
        self.job.root = self.root
        self.job.base = "a" * 40
        self.job.old, self.job.rows, self.job.errors = {}, {}, []
        self.job.refs, self.job.prs = {}, []
        self.job.now = 0

    def put(self, path, value):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(value if isinstance(value, str) else json.dumps(value))

    def test_interruption_after_reservation(self):
        job = self.job
        job.save = lambda: setattr(job, "old", json.loads(json.dumps(job.rows)))
        with self.assertRaises(TimeoutError):
            job.retry("retry", lambda: (_ for _ in ()).throw(TimeoutError()))
        job.save()
        data = job.old["retry"]
        self.assertEqual(reserve(data, 10), "backoff")
        self.assertEqual(reserve(data, 1800), "reserved")
        self.assertEqual(reserve(data, 5400), "reserved")
        self.assertEqual(reserve(data, 99999), "exhausted")

    def test_first_pending_and_replayed_pr(self):
        for n in (100, 25):
            self.put(f"sources/incremental/Fonte_{n}.proposals.json",
                     {"source": {"code": f"S{n}", "file": "x"}})
        self.assertEqual(pending(self.root), "S25")
        self.job.prs = [{"number": 88, "head": {"ref": "agent/ingest-fonte-25-" + self.job.base, "sha": "b"}}]
        self.job.ingest()
        self.assertEqual(self.job.rows["ingest"]["pr"], 88)
        self.job.prs *= 2
        with self.assertRaises(ValueError):
            self.job.ingest()

    @patch("supervisor.api")
    def test_wrong_parent(self, api):
        api.return_value = {"commit": {"message": "fake"}, "parents": [{"sha": "old"}]}
        with self.assertRaises(ValueError):
            staged("branch", "main", "head")

    @patch("supervisor.read")
    def test_partial_pair_then_missing_pr(self, read):
        self.job.refs = {"automation/evidence-ART-0011": "a", "research/article-ART-0011": "b"}
        packet = b'{"id":"ART-0011","references":[1],"limits":"test"}'
        read.side_effect = [(packet, ""), (b"it", ""), (None, None)]
        self.job.editorial()
        self.assertEqual(self.job.rows["ART-0011"]["missing"], ["content/articles/ART-0011.en.md"])
        read.side_effect = [(packet, ""), (b"it", ""), (b"en", "")]
        self.job.editorial()
        self.assertEqual(self.job.rows["ART-0011"]["status"], "B2_missing_PR")

    @patch("supervisor.api")
    def test_retry_deploy_only(self, api):
        job = self.job
        job.plan = unittest.mock.Mock()
        run = {"event": "push", "status": "completed", "conclusion": "failure",
               "run_attempt": 1, "head_sha": job.base, "id": 12}
        api.side_effect = [{"workflow_runs": [run]}, {"jobs": [{"name": "deploy", "conclusion": "failure"}]},
                           {"sha": job.base}, {}]
        job.deployment()
        job.plan.assert_called_once_with("rerun", 12)
        run["run_attempt"] = 4
        api.side_effect = [{"workflow_runs": [run]}, {"jobs": []}]
        with self.assertRaises(ValueError):
            job.deployment()

    def test_live_mismatch_and_withholding(self):
        event = {"id": "EXT-057", "title": {"it": "Visti"}, "date": {"start": "2026-12-03"}}
        self.put("data/v1/index.json", {"commit": "abc"})
        self.put("data/v1/manifest.json", {})
        self.put("data/v1/withheld.json", [{"id": event["id"]}])
        self.put("data/v1/events.csv", "id,date")
        self.put("timeline/index.html", "empty")
        self.put("data/v1/articles.json", {"articles": [{"id": "ART-0011",
                 "title": {"it": "Porti", "en": "Ports"}, "markdown": {"it": "a", "en": "b"}}]})
        self.put("articles/ART-0011/index.html", '<html lang="it">Porti</html>')
        self.put("en/articles/ART-0011/index.html", '<html lang="en">Ports</html>')
        proof = build(self.root, "abc", [event])
        self.assertEqual(proof["events"]["EXT-057"], "withheld")
        def get(path):
            if path.startswith("en/"):
                return b"200 stale"
            return (self.root / (path + "index.html" if path.endswith("/") else path)).read_bytes()
        result = verify(proof, "abc", get)
        self.assertEqual(result["articles/ART-0011/"], "verified")
        self.assertEqual(result["en/articles/ART-0011/"], "mismatch")
        with self.assertRaises(ValueError):
            verify(proof, "different", get)
        self.put("timeline/index.html", '<a href="/events/EXT-057/">Visti</a>')
        with self.assertRaises(ValueError):
            build(self.root, "abc", [event])
        self.put("data/v1/withheld.json", [])
        self.put("data/v1/events.csv", "id,date\nEXT-057,2026-12-03")
        self.put("data/v1/records/EXT-057.json", {"record": event})
        self.assertEqual(build(self.root, "abc", [event])["events"]["EXT-057"], "integrated")

    @patch("supervisor.api")
    def test_missing_ci_and_missing_proof(self, api):
        job = self.job
        job.plan = unittest.mock.Mock()
        api.return_value = {"workflow_runs": []}
        job.deployment()
        job.plan.assert_called_once_with("rebuild", "yes")
        job.plan.reset_mock()
        run = {"event": "push", "status": "completed", "conclusion": "success",
               "run_attempt": 1, "head_sha": job.base, "id": 12}
        api.side_effect = [{"workflow_runs": [run]}, {"artifacts": []}]
        job.deployment()
        job.plan.assert_called_once_with("rebuild", "yes")

    @patch("supervisor.verify")
    @patch("supervisor.artifact")
    @patch("supervisor.api")
    def test_green_ci_cannot_hide_missing_language(self, api, artifact, verify):
        job = self.job
        job.record("ART-0011", "merged")
        api.return_value = {"workflow_runs": [{"event": "push", "head_sha": job.base,
                             "status": "completed", "conclusion": "success", "id": 12}]}
        artifact.return_value = {"events": {}}
        verify.return_value = {"articles/ART-0011/": "verified"}
        job.deployment()
        self.assertIn("deploy", job.errors)
        self.assertEqual(job.rows["deploy"]["paths"]["en/articles/ART-0011/"], "missing_from_build")
