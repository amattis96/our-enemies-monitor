import json
import unittest
from unittest.mock import patch
import steps as s
import supervisor


class Steps(unittest.TestCase):
    def test_verify_expiry(self):
        raw = s.encode(dict(step="verify", key="A-2026-12-21"))
        for day in ("2026-12-22", "2026-12-23"):
            self.assertEqual(s.orders.carry_day(raw, day), "2026-12-21")
        for day in ("2026-12-20", "2026-12-21", "2026-12-24"):
            self.assertIsNone(s.orders.carry_day(raw, day))
        self.assertIsNone(s.orders.carry_day(raw.replace("verify", "collect"), "2026-12-22"))

    def test_verify_priority_and_resume(self):
        raw = s.encode(dict(step="verify", key="A-2026-12-21"))
        with patch("steps.TODAY", "2026-12-22"), patch("steps.ac.ref", return_value="b"*40), patch(
                "steps.read", return_value=(raw, "f")), patch("steps.process_day", side_effect=[True, False, True]) as run:
            s.acquisition()
            s.acquisition()
            self.assertEqual([x.args[0] for x in run.call_args_list], ["2026-12-21", "2026-12-21", "2026-12-22"])

    def test_replay_never_reissues_collect(self):
        with patch("steps.ac.ref", return_value="b"*40), patch("steps.read", return_value=(None, None)), patch("steps.put") as put:
            self.assertIsNone(s.request("A", "collect", "A-2026-12-21", {}, None, 2048, replay_only=True))
            put.assert_not_called()

    def test_incident_edges(self):
        failed = {"x": dict(status="missing", severity="failed")}
        self.assertEqual(supervisor.incident_delta({}, failed)[1], 1)
        self.assertEqual(supervisor.incident_delta(failed, failed)[1], 0)
        self.assertEqual(supervisor.incident_delta(failed, {})[1], 0)
        self.assertEqual(supervisor.incident_delta(failed, {"x": dict(status="stuck", severity="failed")})[1], 1)
        self.assertEqual(supervisor.incident_delta(failed, dict(failed, y=failed["x"]))[1], 1)

    def test_dedup(self):
        window = dict(start="2026-12-01", end="2026-12-21")
        one = dict(title="Title", date=window["start"], primary="https://www.a.org/t/?utm_term=1",
                   crosscheck="https://b.org")
        corpus = [dict(title="Other", date=window["end"], id="EXT-041", urls=[s.url("https://a.org/t")])]
        with self.assertRaisesRegex(ValueError, "EXT-041"):
            s.choose([one], corpus, window)
        other = dict(one, primary="https://c.org")
        self.assertEqual(s.choose([one, other], corpus, window), other)
        with self.assertRaisesRegex(ValueError, "Duplicati"):
            s.choose([dict(other, date=window["end"], title="Other")], corpus, window)

    def test_budget_and_invalid_feedback(self):
        with patch("steps.ac.ref", return_value="b"*40), patch("steps.put") as put, \
                patch("steps.read", return_value=(b"{", "c"*40)):
            s.request("B", "it", "ART-0001", {}, lambda v: s.manuscript(v, 2, "it"), 3300)
            job = json.loads(next(iter(put.call_args.args[2].values())))
            self.assertEqual(job["replace_sha"], "c"*40)
            self.assertTrue(job["output"].endswith(".body.md"))
            with self.assertRaisesRegex(ValueError, "oversized"):
                s.request("A", "collect", "x", dict(label="à"*2200), None, 2048)

    def test_translation(self):
        it = "# Titolo\n\nSintesi\n\n## A\n" + "Fatto "*160 + "[R1]\n\n## B\n[R2]\n\n## Limiti\nCaso"
        orig = s.manuscript(it, 2, "it")
        en = it.replace("Limiti", "Limits")
        with self.assertRaises(ValueError):
            s.manuscript(en.replace("[R1]", "[R3]"), 2, "en", orig)
        with self.assertRaisesRegex(ValueError, "order"):
            s.manuscript(en.replace("[R1]", "[R2][R1]"), 2, "en", orig)
        target = s.manuscript(en, 2, "en", orig)
        pair = s.pair(dict(id="ART-0001", checked=s.TODAY, references=[]), orig, target)
        self.assertIn('review:\n  status: "needs_review"', pair["content/articles/ART-0001.it.md"])
        self.assertIn('machine', pair["content/articles/ART-0001.en.md"])

    def test_existing_partial_skips_collect_and_completes(self):
        day = "2026-12-21"
        order = dict(day=day, base="a"*40, state="partial", baseline="S25", themes=["cyber"],
                     cutoff="2026-12-03", window=dict(start="2026-11-30", end=day),
                     progress=[dict(url="https://a.org", date=day, fact="New regulation"),
                               dict(url="https://b.org")], recent=["z"*12000])
        refs = [dict(publisher=name, date=day, title="Title", locator="Page 1") for name in "AB"]
        op = dict(title="New regulation", date=day, type="NEW_POLICY", level="E1", related=[],
                  fact="Test", themes=["cyber"], geography="EU", basis="Order", limits="Scope",
                  dedup="Distinct", references=refs)
        def run(kind, step, key, payload, validate, limit):
            self.assertEqual(step, "verify")
            self.assertNotIn("recent", payload)
            return validate(op)
        with patch("steps.TODAY", day), patch("steps.ac.ref", return_value="b"*40), \
                patch("steps.read", return_value=(s.encode(order), "f")), patch("steps.catalogue", return_value=[]), \
                patch("steps.request", side_effect=run), patch("steps.idle"), patch("steps.put") as put:
            s.acquisition()
            result = json.loads(next(iter(put.call_args.args[2].values())))
            self.assertEqual(result["state"], "complete")
            self.assertNotIn("recent", result)
            self.assertEqual(result["delivery"]["operations"][0]["references"][0]["url"], "https://a.org")

    def test_article_resume_and_receipt(self):
        key = "ART-0001"
        refs = [dict(url="https://" + x + ".org", title=x, publisher=x,
                     claim="Test", locator="Page 1") for x in "ab"]
        packet = dict(id=key, topic="Test", checked=s.TODAY, references=refs, limits=["scope"])
        def run(kind, step, key, payload, validate, limit):
            title = "Limiti" if step == "it" else "Limits"
            return validate("# Title\n\nAbstract\n\n## One\n" + "Evidence "*105 +
                            "[R1]\n\n## Two\n[R2]\n\n## " + title + "\nScope")
        sha, tip = "a"*40, "b"*40
        pr = dict(head=dict(sha=tip, repo=dict(full_name=s.REPO)), base=dict(ref="main"),
                  state="open", draft=False, html_url="https://example.org")
        diff = [dict(filename="content/articles/ART-0001."+x+".md", status="added") for x in ("it","en")]
        with patch("steps.MAIN", sha), patch("steps.request", side_effect=run), patch("steps.idle"), \
                patch("steps.ac.history", side_effect=[[], [], [pr]]), patch("steps.ac.verify_pair"), \
                patch("steps.ac.ref", side_effect=[sha, tip, sha, tip, sha]), patch("steps.put") as put, \
                patch("steps.api", return_value=dict(files=diff)), patch("steps.ac.post") as post:
            s.article(key, sha, packet)
            put.assert_not_called()
            self.assertEqual(post.call_count, 1)

    def test_merged_draft_is_not_a_publication_receipt(self):
        import tempfile
        from pathlib import Path
        key = "ART-0001"
        packet = dict(id=key, references=[dict(url="https://example.org", title="Example",
                        publisher="Example")], limits=["scope"], checked=s.TODAY)
        with tempfile.TemporaryDirectory() as root, patch("supervisor.read", return_value=(s.encode(packet), "a")):
            job = supervisor.Supervisor.__new__(supervisor.Supervisor)
            job.root = Path(root)
            job.old, job.rows, job.errors = {}, {}, []
            job.refs = {"automation/evidence-" + key: "a"*40}
            for path, body in s.pair(packet, ["Titolo", "Sintesi", "Corpo"], ["Title", "Summary", "Body"]).items():
                (job.root/path).parent.mkdir(parents=True, exist_ok=True)
                (job.root/path).write_text(body)
            job.editorial()
            self.assertEqual(job.rows[key]["status"], "C_release_required")
