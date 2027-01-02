import datetime as dt
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import readiness as r
from supervisor import Supervisor

OLD, TIP = "a" * 40, "b" * 40
DAY = 86400
T0 = int(dt.datetime(2026, 12, 31, 7, tzinfo=dt.timezone.utc).timestamp())


def iso(stamp):
    return dt.datetime.fromtimestamp(stamp, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def note(head, primary="WEB-EXT-191"):
    return f"AI-Event: Task C; reviewed_head={head}; date=2026-12-31; primary={primary}; crosscheck=WEB-EXT-192".encode()


class Readiness(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.event = dict(id="EXT-065", sources=["WEB-EXT-191"])
        self.git("init", "-q")
        self.put("data/events/EXT-065.json", self.event)
        self.put("data/sources/WEB-EXT-191.json", dict(id="WEB-EXT-191"))
        self.commit(T0 - DAY)
        self.files = {OLD: note("1" * 40), TIP: note("1" * 40)}

    def put(self, path, value):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(json.dumps(value))

    def git(self, *args, date=None):
        env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_SYSTEM=os.devnull)
        if date:
            env.update(GIT_AUTHOR_DATE=date, GIT_COMMITTER_DATE=date)
        return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.org", *args],
                              cwd=self.root, env=env, check=True, capture_output=True, text=True).stdout.strip()

    def commit(self, stamp):
        self.git("add", "-A")
        self.git("commit", "-qm", "x", date=iso(stamp))

    def comment(self, verdict, at, head=TIP, login=r.OWNER):
        return dict(user=dict(login=login), created_at=iso(at), id=at,
                    body=f"{r.PREFIX}\n\nVerdict: {verdict}\nHEAD: `{head}`\n\nText that says READY_FOR_D or BLOCKED_HUMAN.")

    def state(self, *comments, ref="agent/publish-EXT-065", now=T0 + 3 * DAY):
        pr = dict(number=318, head=dict(ref=ref, sha=TIP))
        row = r.release(pr, comments, lambda path, head: (self.files.get(head), None))
        return r.assess(self.root, [self.event], [row], now)["items"][0]

    def test_block_keeps_its_first_date_and_has_a_recheck(self):
        row = self.state(self.comment("READY_FOR_D", T0), self.comment("BLOCKED_EVIDENCE", T0 + DAY),
                         self.comment("BLOCKED_EVIDENCE", T0 + 2 * DAY))
        self.assertEqual((row["state"], row["blocked_hours"], row["recheck_from"]), ("blocked_evidence", 48, "2027-01-09"))

    def test_a_new_base_keeps_a_block_but_never_a_positive_verdict(self):
        self.files[TIP] = note("2" * 40)
        self.commit_other()
        self.assertEqual(self.state(self.comment("BLOCKED_EVIDENCE", T0, OLD))["state"], "blocked_evidence")
        for verdict in ("READY_FOR_D", "PENDING_CHECKS", "STALE"):
            self.assertEqual(self.state(self.comment(verdict, T0, OLD))["state"], "pending_review")
        self.assertEqual(self.state(self.comment("READY_FOR_D", T0))["state"], "ready_for_d")
        self.assertEqual(self.state(self.comment("PENDING_CHECKS", T0))["state"], "pending_checks")

    def commit_other(self):
        self.put("data/events/EXT-099.json", {})
        self.commit(T0 + DAY)

    def test_a_changed_proposal_or_an_unreadable_head_needs_a_review(self):
        self.files[TIP] = note("2" * 40, primary="WEB-EXT-300")
        self.assertEqual(self.state(self.comment("BLOCKED_EVIDENCE", T0, OLD))["state"], "pending_review")
        del self.files[OLD]
        self.assertEqual(self.state(self.comment("BLOCKED_EVIDENCE", T0, OLD))["state"], "pending_review")

    def test_changed_candidate_or_source_ends_the_block(self):
        for path in ("data/sources/WEB-EXT-191.json", "data/events/EXT-065.json"):
            self.put(path, dict(self.event, url=path))
            self.commit(T0 + DAY)
            self.assertEqual(self.state(self.comment("BLOCKED_EVIDENCE", T0))["state"], "pending_review")
            self.assertEqual(self.state(self.comment("BLOCKED_EVIDENCE", T0 + 2 * DAY))["state"], "blocked_evidence")

    def test_ambiguous_or_foreign_comments_are_not_verdicts(self):
        unclear = self.comment("BLOCKED_EVIDENCE", T0)
        unclear["body"] += "\nVerdict: READY_FOR_D"
        for comment in (unclear, self.comment("BLOCKED_EVIDENCE", T0, login="other"), self.comment("MAYBE", T0)):
            self.assertEqual(self.state(comment)["state"], "pending_review")
        self.assertEqual(self.state()["state"], "pending_review")

    def test_open_correction(self):
        self.assertEqual(self.state(ref="agent/ingest-correction-EXT-065")["state"], "correction_needed")
        self.assertIsNone(r.release(dict(number=1, head=dict(ref="agent/publish-ART-0001", sha=TIP)), [], None))

    def manifest(self, n, at, blob, outcome="blocked_evidence"):
        self.put(f"docs/runs/manifests/C-EXT-{n}.json", dict(finished_at=iso(at), notes="EXT-065 is blocked", assessments=[
            dict(event="EXT-065", outcome=outcome, candidate_blob=blob)]))

    def recorded(self):
        return r.assess(self.root, [self.event], [], T0 + 3 * DAY)

    def test_recorded_assessment_holds_only_for_the_same_record(self):
        self.assertEqual(self.recorded()["states"]["unknown"], 1)
        blob = self.git("hash-object", "data/events/EXT-065.json")
        self.manifest(1, T0, blob)
        self.manifest(2, T0 + DAY, blob)
        row = self.recorded()["items"][0]
        self.assertEqual((row["state"], row["pr"], row["blocked_hours"]), ("blocked_evidence", None, 72))
        self.manifest(3, T0 + 2 * DAY, "c" * 40)
        self.assertEqual(self.recorded()["states"]["unknown"], 1)

    def test_free_text_and_positive_outcomes_are_ignored(self):
        self.manifest(1, T0, self.git("hash-object", "data/events/EXT-065.json"), outcome="ready_for_d")
        self.assertEqual(self.recorded()["states"]["unknown"], 1)

    def test_without_history_nothing_is_claimed(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIsNone(r.unchanged_since(Path(tmp), self.event, T0))

    @patch("supervisor.pages", side_effect=RuntimeError("API"))
    def test_failed_read_never_stops_the_scan(self, pages):
        job = Supervisor.__new__(Supervisor)
        job.prs = [dict(number=318, head=dict(ref="agent/publish-EXT-065", sha=TIP))]
        job.read_releases()
        self.assertIsNone(job.releases)

    def scan(self, *comments, now, old=None, conclusion="success", base=None, readable=True):
        """One review scan of a release PR opened at T0, then the classification that decides the alarm."""
        job = Supervisor.__new__(Supervisor)
        pr = dict(number=318, created_at=iso(T0), head=dict(ref="agent/publish-EXT-065", sha=TIP))
        job.root, job.now, job.prs, job.old, job.rows, job.errors = self.root, now, [pr], old or {}, {}, []
        job.releases = [r.release(pr, comments, lambda path, head: (self.files.get(head), None))] if readable else None
        runs = [dict(id=i, name=name, app=dict(slug="github-actions"), status="completed" if conclusion else "in_progress",
                     conclusion=conclusion) for i, name in enumerate(("check", "evidence-diff"))]

        def behind(pr):
            job.record(f"sync:318:main:{TIP}", "behind", since=T0)
            if base:
                raise ValueError(base)
        with patch.object(job, "check_base", behind), patch("supervisor.api", return_value=dict(check_runs=runs)):
            job.review()
        job.classify()
        return job

    def status(self, *comments, **options):
        job = self.scan(*comments, **options)
        row = job.rows["pr:318"]
        return row["status"], row["severity"], "pr:318" in job.errors

    WAIT, LATE = ("evidence_wait", "pending", False), ("stuck", "failed", True)

    def test_an_unchanged_block_is_visible_but_never_late(self):
        block = self.comment("BLOCKED_EVIDENCE", T0 + DAY)
        job = self.scan(block, now=T0 + 7 * DAY)
        row = job.rows["pr:318"]
        self.assertEqual((row["status"], row["severity"], row["since"], row["recheck_from"]),
                         ("evidence_wait", "pending", T0 + DAY, "2027-01-08"))
        # The branch is behind main for as long as the block lasts: that is not a delay either.
        self.assertEqual((job.errors, list(job.rows)), ([], ["pr:318"]))
        # Checks still running are not a failure.
        self.assertEqual(self.status(block, now=T0 + 7 * DAY, conclusion=None), self.WAIT)

    def test_a_missed_reexamination_raises_the_alarm(self):
        block, due = self.comment("BLOCKED_EVIDENCE", T0 + DAY), T0 + 8 * DAY
        self.assertEqual(self.status(block, now=due - 1), self.WAIT)
        self.assertEqual(self.status(block, now=due), ("review_or_merge", "pending", False))
        self.assertEqual(self.status(block, now=due + 3 * DAY), self.LATE)
        # A new examination that confirms the block opens another term.
        again = self.comment("BLOCKED_EVIDENCE", due + 2 * DAY)
        self.assertEqual(self.status(block, again, now=due + 3 * DAY), self.WAIT)

    def test_a_changed_record_or_source_restarts_the_clock(self):
        for path in ("data/events/EXT-065.json", "data/sources/WEB-EXT-191.json"):
            with self.subTest(path):
                self.setUp()
                block = self.comment("BLOCKED_EVIDENCE", T0)
                old = self.scan(block, now=T0 + 4 * DAY).rows
                self.put(path, dict(self.event, note="changed"))
                self.commit(T0 + 4 * DAY + 60)
                ended = T0 + 4 * DAY + 3600
                job = self.scan(block, now=ended, old=old)
                self.assertEqual((job.rows["pr:318"]["status"], job.rows["pr:318"]["since"]), ("review_or_merge", ended))
                self.assertEqual(self.status(block, now=ended + 2 * DAY, old=job.rows)[0], "review_or_merge")
                self.assertEqual(self.status(block, now=ended + 3 * DAY, old=job.rows), self.LATE)

    def test_only_an_evidence_block_waits(self):
        late = T0 + 4 * DAY
        for verdict in ("BLOCKED_HUMAN", "BLOCKED_TECHNICAL", "PENDING_CHECKS", "STALE", "READY_FOR_D"):
            self.assertEqual(self.status(self.comment(verdict, T0 + 3 * DAY), now=late), self.LATE, verdict)
        self.assertEqual(self.status(now=late), self.LATE)

    def test_a_technical_failure_or_an_unknown_state_is_never_excused(self):
        block, late = self.comment("BLOCKED_EVIDENCE", T0 + DAY), T0 + 4 * DAY
        self.assertEqual(self.status(block, now=late, conclusion="failure"), self.LATE)
        self.assertEqual(self.status(block, now=late, readable=False), self.LATE)
        job = self.scan(block, now=late, base="event changed on main #318")
        self.assertEqual(sorted(job.errors), ["base:318", "pr:318", f"sync:318:main:{TIP}"])
        with patch("readiness.unchanged_since", return_value=None):
            self.assertEqual(self.status(block, now=late), self.LATE)
        with patch("readiness.evidence_wait", side_effect=OSError):
            self.assertEqual(self.status(block, now=late), self.LATE)


if __name__ == "__main__":
    unittest.main()
