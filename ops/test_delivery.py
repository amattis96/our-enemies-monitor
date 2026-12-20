import json
import tempfile
from urllib.error import HTTPError
import unittest
from pathlib import Path
from unittest.mock import patch

from proof import build, verify
from supervisor import Supervisor, reserve, staged, pending


class Delivery(unittest.TestCase):
    @patch("proof.time.sleep")
    def test_retry_only_bad_responses(self, sleep):
        from proof import digest
        files = {path: digest(b"ok") for path in ["data/v1/index.json", "data/v1/articles.json", "timeline/"]}
        calls = []
        def get(path):
            calls.append(path)
            if path == "timeline/" or calls.count(path) == 1 and path.endswith("index.json"):
                raise HTTPError(path, 503, "not ready", {}, None)
            return b"ok"
        result = verify({"sha": "abc", "files": files}, "abc", get)
        self.assertEqual(result["data/v1/index.json"], "verified")
        self.assertEqual(result["timeline/"], "HTTP_503")
        self.assertEqual(calls.count("timeline/"), 4)
        self.assertEqual(calls.count("data/v1/index.json"), 2)
        self.assertEqual(calls.count("data/v1/articles.json"), 1)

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

    @patch("supervisor.pages")
    @patch("supervisor.api")
    def test_refresh_and_replay(self, api, pages):
        job = self.job
        ref = "agent/ingest-fonte-25-" + "c"*40
        tip = "b"*40
        job.refs[ref] = tip
        pr = {"number": 88, "head": {"ref": ref, "sha": tip}, "labels": []}
        job.plan = unittest.mock.Mock()
        api.return_value = {"behind_by": 2, "ahead_by": 1}
        pages.return_value = [{"filename": "data/sources/S25.json", "status": "added"}]
        self.assertEqual(job.check_base(pr), "behind")
        self.assertFalse(job.errors)
        job.plan.assert_any_call("sync_head", tip)
        job.plan.reset_mock()
        job.updating = False
        job.old = job.rows.copy()
        self.assertEqual(job.check_base(pr), "behind")
        self.assertFalse(job.errors)
        job.plan.assert_not_called()
        api.return_value["behind_by"] = 0
        job.check_base(pr)
        job.plan.assert_not_called()
        api.return_value["behind_by"] = 1
        pages.return_value[0]["status"] = "modified"
        with self.assertRaisesRegex(ValueError, "unsafe"):
            job.check_base(pr)

    def test_source_and_article_pairs(self):
        from supervisor import source_pair, sync_allowed
        files = [{"filename": "sources/incremental/Fonte_26" + x, "status": "added"}
                 for x in (".proposals.json", "_EU.md")]
        self.assertTrue(source_pair(files))
        self.assertFalse(source_pair(files[:1]))
        pair = [{"filename": "content/articles/ART-0011." + x + ".md", "status": "added"}
                for x in ("it", "en")]
        self.assertTrue(sync_allowed("research/article-ART-0011", pair))
        self.assertFalse(sync_allowed("research/article-ART-0011", pair[:1]))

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
        self.job.prs = [{"number": 88, "head": {"ref": "agent/ingest-fonte-25-" + self.job.base, "sha": "b" * 40}}]
        self.job.refs[self.job.prs[0]["head"]["ref"]] = "b" * 40
        with patch("supervisor.api", return_value={"behind_by": 0, "ahead_by": 1}):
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
        result = verify(proof, "abc", get, delays=())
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

    @patch("supervisor.read")
    @patch("supervisor.artifact")
    @patch("supervisor.api")
    def test_exact_staging_and_tampered_manifest(self, api, artifact, read):
        base, head = self.job.base, "b" * 40
        branch = "agent/ingest-fonte-25-" + base
        message = ("Staging-Base: " + base + "\nStaging-Run: https://github.com/"
                   "amattis96/our-enemies-monitor/actions/runs/49967839089/attempts/1")
        facts = [{"parents": [{"sha": base}], "commit": {"message": message},
                  "files": [{"status": "added", "filename": "data/events/EXT-057.json"}]},
                 {"path": ".github/workflows/stage-ingest.yml", "head_branch": "main",
                  "conclusion": "success", "event": "workflow_run"},
                 {"jobs": [{"name": n, "conclusion": "success"} for n in ("prepare", "publish")]}]
        api.side_effect = facts * 3
        artifact.return_value = {"base": base, "head": head, "branch": branch}
        read.return_value = (b'{"review":{"status":"needs_review"},"provenance":[]}', "")
        self.assertEqual(staged(branch, base, head), "49967839089")
        read.return_value = (b'{"review":{"status":"reviewed"},"provenance":[]}', "")
        with self.assertRaisesRegex(ValueError, "invalid candidate"):
            staged(branch, base, head)
        artifact.return_value["head"] = "c" * 40
        with self.assertRaisesRegex(ValueError, "manifest mismatch"):
            staged(branch, base, head)

class Outcome(unittest.TestCase):
    def test_retry_alert_only_exhausted(self):
        job = Supervisor.__new__(Supervisor)
        job.old, job.rows, job.errors, job.now = {}, {}, [], 0
        job.retry("test", lambda: None)
        self.assertFalse(job.errors)
        job.old = job.rows.copy()
        job.retry("test", lambda: self.fail())
        self.assertFalse(job.errors)
        job.old["test"]["attempts"] = 3
        job.retry("test", lambda: self.fail())
        self.assertEqual(job.errors, ["test"])
