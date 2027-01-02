import io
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
                # A real response has a body to close: without one, Python 3.9 fails on close().
                raise HTTPError(path, 503, "not ready", {}, io.BytesIO())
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
        # One refresh per scan: with another one under way this branch only waits.
        job.rows = {}
        self.assertEqual(job.check_base(pr), "behind")
        self.assertEqual([r["status"] for r in job.rows.values()], ["behind"])
        job.plan.assert_not_called()
        job.updating, job.rows = False, {}
        job.check_base(pr)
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

    @patch("supervisor.read")
    @patch("supervisor.pages")
    @patch("supervisor.api")
    def test_event_refresh(self, api, pages, read):
        from supervisor import sync_allowed
        job = self.job
        ref, tip = "agent/publish-EXT-042", "b"*40
        job.refs[ref] = tip
        pr = dict(number=113, head=dict(ref=ref, sha=tip), labels=[])
        job.plan = unittest.mock.Mock()
        api.return_value = dict(behind_by=2, ahead_by=1, merge_base_commit=dict(sha="c"*40))
        change = dict(filename="data/events/EXT-042.json", status="modified")
        pages.return_value = [change]
        self.assertFalse(sync_allowed(ref, [change, change]))
        self.assertFalse(sync_allowed(ref, [dict(change, status="added")]))
        self.assertFalse(sync_allowed("agent/publish-EXT-048", [change]))
        self.assertFalse(sync_allowed("agent/publish-EXT-034", [dict(change, filename="data/events/EXT-034.json")]))
        read.side_effect = [(b"", "old"), (b"", "new")]
        with self.assertRaisesRegex(ValueError, "event changed"):
            job.check_base(pr)
        job.plan.assert_not_called()
        # The refresh of another branch in the same scan never hides the alarm.
        job.updating = True
        read.side_effect = [(b"", "old"), (b"", "new")]
        with self.assertRaisesRegex(ValueError, "event changed"):
            job.check_base(pr)
        read.side_effect = [(b"", "same"), (b"", "same")]
        self.assertEqual(job.check_base(pr), "behind")
        job.plan.assert_not_called()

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

    def test_correction_does_not_block_ingest(self):
        self.put("sources/incremental/Fonte_25.proposals.json", {"source": {"code": "S25", "file": "x"}})
        self.job.prs = [{"number": 90, "head": {"ref": "agent/ingest-correction-EXT-051", "sha": "b" * 40}}]
        self.job.plan = unittest.mock.Mock()
        with patch("supervisor.pages", return_value=[]), patch("supervisor.api", return_value={"workflow_runs": []}):
            self.job.ingest()
        self.job.plan.assert_called_once_with("stage", "yes")
        for name in ("stage-ingest", "delivery"):
            text = (Path(__file__).resolve().parents[1] / f".github/workflows/{name}.yml").read_text()
            self.assertNotIn('startswith("agent/ingest-")', text)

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
        # A policy dossier is a public article too; any other ID still stops the build.
        for key, accepted in [("POL-0001", True), ("XYZ-0001", False)]:
            self.put("data/v1/articles.json", {"articles": [{"id": key,
                     "title": {"it": "Porti", "en": "Ports"}, "markdown": {"it": "a", "en": "b"}}]})
            self.put(f"articles/{key}/index.html", '<html lang="it">Porti</html>')
            self.put(f"en/articles/{key}/index.html", '<html lang="en">Ports</html>')
            if accepted:
                self.assertIn(f"en/articles/{key}/", build(self.root, "abc", [event])["files"])
            else:
                with self.assertRaises(ValueError):
                    build(self.root, "abc", [event])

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
                  "files": [{"status": "added", "filename": "data/events/EXT-057.json"},
                            {"status": "added", "filename": "data/sources/S25.json"}]},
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
    setUp = Delivery.setUp
    put = Delivery.put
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


    def test_quarantine_guards(self):
        import quarantine as q
        tip = "a"*40
        comment = dict(user={"login": q.OWNER}, body=q.PREFIX + " BLOCKED_EVIDENCE " + tip,
                       id=1, created_at="2026-12-01T00:00:00Z", updated_at="2026-12-01T00:00:00Z")
        for branch in ["research/fonte-26-2026-12-20", "agent/ingest-fonte-26-" + "c"*40]:
            pr = dict(number=97, head=dict(ref=branch, repo={"full_name": q.OWNER + "/our-enemies-monitor"},
                      sha=tip), base=dict(ref="main"), labels=[])
            v = q.verdict(pr, [comment])
            self.assertFalse(q.expired(v, v["since"] + 172799))
            self.assertTrue(q.expired(v, v["since"] + 172800))
            for status in ("BLOCKED_TECHNICAL", "READY_FOR_D", "PENDING_CHECKS", "BLOCKED_HUMAN READY_FOR_D"):
                self.assertIsNone(q.verdict(pr, [comment, dict(comment, id=2, body=q.PREFIX + " " + status + " " + tip)]))
            self.assertIsNone(q.verdict(pr, [dict(comment, user={"login": "other"})]))
            self.assertIsNone(q.verdict(pr, [dict(comment, body=q.PREFIX + " BLOCKED_HUMAN " + "b"*40)]))
            self.assertIsNone(q.verdict(dict(pr, labels=[{"name":"automerge:hold"}]), [comment]))
            self.assertIsNone(q.verdict(dict(pr, number=64), [comment]))
        pr.update(state="closed", closed_at="2026-12-03T00:00:01Z")
        self.assertFalse(q.confirmed(pr, [comment]))
        bot = dict(user={"login": q.BOT}, body=q.notice(v), created_at="2026-12-03T00:00:00Z")
        self.assertTrue(q.confirmed(pr, [comment, bot]))
        for n in (26, 27):
            self.put(f"sources/incremental/Fonte_{n}.proposals.json", {"source": {"code": f"S{n}", "file": "x"}})
        self.assertEqual(pending(self.root, q.exclusions(self.root, [pr], lambda n: [comment, bot])), "S27")

    def test_stuck_and_recovery(self):
        job = self.job
        job.record("B1:2026-12-21", "missing", True)
        job.classify()
        for hour in (24, 72, 96):
            job.old, job.rows, job.errors = job.rows, {}, []
            job.now = hour * 3600
            job.record("B1:2026-12-21", "backlog")
            job.classify()
            row = job.rows["B1:2026-12-21"]
            self.assertEqual(row["status"], "stuck" if hour >= 72 else "backlog")
            self.assertEqual(row["since"], 0)
        job.old, job.rows, job.errors = job.rows, {}, []
        job.record("B1:2026-12-21", "saved")
        job.classify()
        self.assertEqual(job.rows["B1:2026-12-21"]["severity"], "ok")

    def test_blocked_source_does_not_hold_the_next_packet(self):
        import supervisor as s
        day = s.NOW.astimezone(s.ROME).date()
        older = (day - s.dt.timedelta(days=1)).isoformat()
        ref = "research/fonte-45-" + older
        self.job.refs["automation/acquisition-" + day.isoformat()] = "c"*40
        self.job.prs = [dict(state="open", draft=False, number=187, head=dict(ref=ref, sha="b"*40))]
        order = dict(day=day.isoformat(), base="d"*40, state="complete", delivery={"x": 1},
                     window=dict(start=older, end=day.isoformat()))
        for blocked, status in ({}, "waiting_for_source"), ({187: dict(reason="BLOCKED_EVIDENCE")}, "pending"):
            self.job.rows, self.job.blocked = {}, blocked
            with patch("supervisor.read", return_value=(json.dumps(order).encode(), "")), \
                    patch("supervisor.packet_status", return_value=(0, "")), \
                    patch("supervisor.api", return_value=dict(ahead_by=1)):
                self.job.acquisition()
            self.assertEqual(self.job.rows["A:" + day.isoformat()]["status"], status)

    def test_rejected_receipt(self):
        import supervisor as s
        day = s.NOW.astimezone(s.ROME).date().isoformat()
        self.job.refs["automation/acquisition-" + day] = "a"*40
        self.job.closed = [dict(state="closed", head=dict(ref="research/fonte-26-" + day, sha="b"*40), number=123)]
        self.job.acquisition()
        self.assertEqual(self.job.rows["A:" + day]["status"], "rejected")
        self.assertFalse(self.job.errors)

    def test_issue_tracking_shell(self):
        import os
        import subprocess
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/delivery.yml").read_text()
        script = workflow.split("      - name: Maintain one incident issue")[1].split("        run: |")[1]
        stub = """gh() {
          case "$*" in
            *--paginate*) echo 101 ;;
            *PATCH*) echo "$*" ;;
            *) echo "$OLD" ;;
          esac
        }
        """
        for health, failed, old, target in [("unknown", "0", "closed", "open"), ("ok", "0", "open", "closed"),
                                             ("ok", "1", "closed", "open")]:
            result = subprocess.run(["bash", "-c", stub + script], check=True, text=True, capture_output=True,
                                    env=dict(os.environ, GITHUB_REPOSITORY="test/repo", HEALTH=health,
                                             OLD=old, FAILED=failed, ALERTS=failed, FINGERPRINT="test", PENDING="0", OVERDUE="0", JOB_ERROR="false"))
            self.assertIn("state=" + target, result.stdout)

    def test_isolated_retirement(self):
        import json
        import os
        import quarantine as q
        import textwrap
        import supervisor as s
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/delivery.yml").read_text().split("  quarantine:\n")[1]
        script = textwrap.dedent(workflow.split("python3 - <<'PY'\n")[1].split("\n          PY")[0])
        for race in (True, False):
            tip = 'f'*40
            pr = dict(state='open', head=dict(ref="agent/ingest-fonte-28-" + 'a'*40,
                      repo=dict(full_name=s.REPO), sha=tip), base=dict(ref="main"), number=125,
                      labels=[], merged_at=None)
            comments = [dict(user=dict(login=q.OWNER), body=q.PREFIX+" BLOCKED_HUMAN "+tip,
                        created_at='2024-12-01T00:00:00Z', updated_at='2024-12-01T00:00:00Z', id=1)]
            def write(args, **kw):
                if "POST" in args:
                    comments.append(dict(user=dict(login=q.BOT), body=json.loads(kw['input'])["body"]))
                    if race:
                        pr['head']['sha'] = 'b'*40
                else:
                    pr['state'] = 'closed'
            def read(args, **kw):
                path = args[-1]
                if "issues/" in path:
                    return json.dumps(comments)
                if "files?" in path:
                    return json.dumps([{"filename": "data/sources/S28.json", "status": "added"},
                                       {"filename": "data/sources/WEB-EXT-172.json", "status": "modified"}])
                return json.dumps(pr if "pulls/" in path else {"sha": "d"*40})
            with patch.dict(os.environ, GITHUB_SHA="d"*40, GITHUB_REF="refs/heads/main",
                            GITHUB_REPOSITORY=s.REPO, RETIRE_PR="125", RETIRE_HEAD=tip), \
                    patch("subprocess.check_output", side_effect=read), patch("subprocess.run", side_effect=write):
                expected = q.notice(q.verdict(pr, comments))
                exec(script, {})
                self.assertEqual(pr["state"], "open" if race else "closed")
                self.assertEqual(comments[-1]["body"], expected)


    def test_consecutive_verdict_age(self):
        import quarantine as q
        tip = "a"*40
        pr = dict(number=120, head=dict(ref="research/fonte-30-2026-12-25",
                  repo={"full_name": q.OWNER + "/our-enemies-monitor"}, sha=tip),
                  base=dict(ref="main"), labels=[])
        def note(i, value, head=tip):
            return dict(id=i, user=dict(login=q.OWNER), created_at=f"2026-12-0{i}T00:00:00Z",
                        updated_at="2026-12-04T00:00:00Z",
                        body=f"{q.PREFIX}\nVerdict: {value}\nHEAD: {head}\nPrevious PENDING_CHECKS, not READY_FOR_D")
        a, b = note(1, "BLOCKED_HUMAN"), note(3, "BLOCKED_EVIDENCE")
        v = q.verdict(pr, [b, a])
        self.assertTrue(q.expired(v, q.verdict(pr, [b])["since"]))
        self.assertEqual(v["comment"], 3)
        for reset in [note(2, "PENDING_CHECKS"), note(2, "BLOCKED_TECHNICAL"),
                      note(2, "BLOCKED_HUMAN", "b"*40), note(2, "READY_FOR_D")]:
            self.assertEqual(q.verdict(pr, [a, reset, b]), q.verdict(pr, [b]))
        self.assertIsNone(q.verdict(pr, [dict(a, body=a["body"]+"\nVerdict: READY_FOR_D")]))

    def test_stage_quarantine_does_not_create_bytecode(self):
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/stage-ingest.yml").read_text()
        self.assertIn("EXCLUDED=$(python3 -B ops/quarantine.py)", workflow)
        self.assertIn("git add -- data", workflow)
        self.assertIn("pnpm data:diff --base origin/main", workflow)

    def test_delivery_handles_stage_completion_without_self_dispatch(self):
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/delivery.yml").read_text()
        self.assertIn('workflows: ["CI", "Stage deterministic OSINT ingest"]', workflow)
        self.assertIn("workflow_run.head_sha == github.sha", workflow)
        self.assertIn("workflow_run.path != '.github/workflows/stage-ingest.yml' && needs.scan.outputs.stage", workflow)
        self.assertIn("workflow_run.path == '.github/workflows/stage-ingest.yml' &&", workflow)
