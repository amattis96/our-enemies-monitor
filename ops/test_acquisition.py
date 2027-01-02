import json
import unittest
from unittest.mock import patch

import acquisition as a


class Acquisition(unittest.TestCase):
    def setUp(self):
        self.day = "2026-12-20"
        self.main = "a"*40
        self.sha = "b"*40
        self.packet = dict(day=self.day, base=self.main, window={"start": "2026-11-30"},
                           cutoff="2026-12-03", delivery=dict(version=1, baseline="S25",
                           title="Example", fact="A documented decision", date="2026-12-14",
                           type="NEW_POLICY", level="E1", themes=["finance_sanctions"], geography="EU",
                           basis="Official act", limits="No inference", dedup="Different date", related=[],
                           references=[dict(url=f"https://{host}.example.org/", date="2026-12-14",
                                            title="Report", publisher=host, locator="p1") for host in ("a", "b")]))
        self.files = a.render(self.packet, self.day)

    def test_exact_pair(self):
        self.assertEqual(len(self.files), 2)
        doc = json.loads(self.files["sources/incremental/Fonte_26.proposals.json"])
        self.assertIn(doc["source"]["file"], self.files)
        self.assertEqual(doc["source"]["coverage"]["end"], self.day)
        self.assertTrue(all(k.startswith(a.ROOT) for k in self.files))

    def test_incomplete(self):
        self.packet["delivery"]["references"].pop()
        with self.assertRaises(ValueError):
            a.render(self.packet, self.day)

    @patch("acquisition.post")
    @patch("acquisition.pages")
    @patch("acquisition.api")
    @patch("acquisition.ref")
    @patch("acquisition.read")
    def test_lost_response_and_replay(self, read, ref, api, pages, post):
        branch = "research/fonte-26-" + self.day
        pr = dict(number=96, state="open", base={"ref": "main"}, draft=False, html_url="https://example.org",
                  head={"ref": branch, "repo": {"full_name": a.REPO}, "sha": "c"*40})
        changes = [dict(filename=k, status="added") for k in self.files]
        history = []
        def lookup(path):
            if path.startswith("compare/"):
                return dict(behind_by=0, files=changes)
            if path.startswith("contents/"):
                return [{"name": "Fonte_25.proposals.json"}]
            if path.startswith("git/matching"):
                return []
            if path == "pulls/96":
                return pr
            raise AssertionError(path)
        def content(path, sha):
            if path.startswith("docs/"):
                return json.dumps(self.packet).encode(), ""
            if "Fonte_25." in path:
                return b'{"source":{"coverage":{"end":"2026-12-03"}}}', ""
            return self.files[path].encode(), ""
        def create(path, **body):
            self.assertEqual(path, "pulls")
            history.append(pr)
            raise a.subprocess.TimeoutExpired("gh", 60)
        ref.side_effect = lambda name: {branch: "c"*40, "main": self.main}.get(name, self.sha)
        api.side_effect = lookup
        pages.side_effect = lambda path: changes if path.endswith("/files") else history if "state=all" in path else []
        read.side_effect = content
        post.side_effect = create
        for _ in range(2):
            self.assertEqual(a.deliver(self.day, self.sha, self.main), pr["html_url"])
        self.files[next(k for k in self.files if k.endswith(".md"))] += "C revision"
        self.assertEqual(a.deliver(self.day, self.sha, self.main), pr["html_url"])
        pr.update(state="closed", merged_at=None)
        self.assertIn("REJECTED", a.deliver(self.day, self.sha, self.main))
        self.assertEqual(post.call_count, 1)

    def test_many(self):
        item = self.packet["delivery"]
        self.packet["delivery"] = dict(version=1, baseline="S25",
                                       operations=[item, dict(item, fact="A second fact")])
        doc = json.loads(a.render(self.packet, self.day)[a.ROOT + "Fonte_26.proposals.json"])
        self.assertEqual(len(doc["references"]), 2)
        self.assertEqual(len(set(x["ref"] for x in doc["operations"])), 2)

    @patch("acquisition.ref")
    @patch("acquisition.api")
    @patch("acquisition.pages")
    @patch("acquisition.read")
    def test_wait_rejection_and_renumbering(self, read, pages, api, ref):
        prior = dict(number=97, state="open", labels=[], base=dict(ref="main"), head={"repo": {"full_name": a.REPO},
                     "ref": "research/fonte-26-2026-12-19", "sha": "f"*40}, merged_at=None)
        pages.side_effect = lambda path: ([{"filename": a.ROOT + "Fonte_26.proposals.json"}]
                                            if path.endswith("files") else [] if path.startswith("issues/") else [prior])
        latest = 25
        api.side_effect = lambda path: ([{"name": f"Fonte_{latest}.proposals.json"}]
                                        if path.startswith("contents") else {"behind_by": 0})
        read.side_effect = lambda path, sha: ((json.dumps(self.packet).encode() if path.startswith("docs/")
                                              else b'{"source":{"coverage":{"end":"2026-12-03"}}}'), "")
        ref.side_effect = lambda name: self.sha if name.startswith(a.PREFIX) else None
        self.assertEqual(a.deliver(self.day, self.sha, self.main), "WAIT #97")
        prior["state"] = "closed"
        for latest in [25, 26]:
            with patch("acquisition.verify_pair", side_effect=ValueError("captured")) as check:
                ref.side_effect = lambda name: self.sha
                with self.assertRaisesRegex(ValueError, "captured"):
                    a.deliver(self.day, self.sha, self.main)
                self.assertIn(a.ROOT + f"Fonte_{latest+1}.proposals.json", check.call_args.args[1])

    def test_blocked_source_keeps_its_number_and_frees_the_queue(self):
        tip = "e"*40
        def pr(n, number):
            return dict(number=number, state="open", labels=[], base=dict(ref="main"), merged_at=None,
                        head=dict(ref=f"research/fonte-{n}-2026-12-26", sha=tip, repo=dict(full_name=a.REPO)))
        def verdict(value):
            return dict(id=1, user=dict(login="amattis96"), created_at="2026-12-27T16:03:51Z",
                        body=f"OEM Task C | Review & Fix\nHEAD: {tip}\nVerdict: {value}")
        prs, notes = [pr(45, 187)], {187: []}
        def pages(path):
            n = int(path.split("/")[1])
            if path.startswith("issues/"):
                return notes[n]
            return [dict(filename=a.ROOT + f"Fonte_{next(p for p in prs if p['number'] == n)['head']['ref'][15:17]}.proposals.json")]
        with patch("acquisition.pages", side_effect=pages):
            self.assertEqual(a.free_number(prs, 44), (45, prs[0]))
            for value in ("BLOCKED_TECHNICAL", "READY_FOR_D", "PENDING_CHECKS"):
                notes[187] = [verdict(value)]
                self.assertEqual(a.free_number(prs, 44), (45, prs[0]))
            for value in ("BLOCKED_EVIDENCE", "BLOCKED_HUMAN"):
                notes[187] = [verdict(value)]
                self.assertEqual(a.free_number(prs, 44), (46, None))
            # One review at a time: the next open source still reserves the queue.
            prs.append(pr(46, 195))
            notes[195] = []
            self.assertEqual(a.free_number(prs, 44), (46, prs[1]))
            self.assertEqual(a.free_number(prs, 46), (47, None))
        self.packet.update(number=46)
        self.packet["delivery"]["baseline"] = "S44"
        source = json.loads(a.render(self.packet, self.day)[a.ROOT + "Fonte_46.proposals.json"])["source"]
        self.assertEqual((source["code"], source["baseline_source"]), ("S46", "S44"))
        self.packet.update(number=44)
        with self.assertRaisesRegex(ValueError, "source range"):
            a.render(self.packet, self.day)


    def test_overlap_uses_previous_targeted_window(self):
        self.packet.update(previous_end="2026-12-17", window={"start": "2026-12-14", "end": self.day})
        source = json.loads(a.render(self.packet, self.day)[a.ROOT + "Fonte_26.proposals.json"])["source"]
        self.assertEqual(source["exhaustive_cutoff"], "2026-12-03")
        self.packet["window"]["start"] = "2026-12-15"
        with self.assertRaisesRegex(ValueError, "overlap"):
            a.render(self.packet, self.day)

    def test_historical_packet_without_previous_end(self):
        self.assertNotIn("previous_end", self.packet)
        self.packet["window"] = {"start": "2026-11-30", "end": self.day}
        a.render(self.packet, self.day)
        self.packet["window"]["start"] = "2026-12-01"
        with self.assertRaisesRegex(ValueError, "overlap"):
            a.render(self.packet, self.day)

    def test_archive_baseline_keeps_search_end_and_cutoff_apart(self):
        source = dict(coverage=dict(start="2026-11-30", end="2026-12-20"), exhaustive_cutoff="2026-12-03")
        names = [dict(name=f"Fonte_{n}.proposals.json") for n in (9, 25, 26)]
        with patch("acquisition.api", return_value=names) as api, patch(
                "acquisition.read", return_value=(json.dumps(dict(source=source)).encode(), "f")) as read:
            self.assertEqual(a.archive_baseline(self.sha), (26, "2026-12-20", "2026-12-03"))
            self.assertTrue(api.call_args.args[0].endswith("?ref=" + self.sha))
            read.assert_called_once_with(a.ROOT + "Fonte_26.proposals.json", self.sha)

    def test_a_historical_recovery_never_moves_the_dates_back(self):
        """Fonte_54 covers 2007 to 2025 and stopped every precheck and packet on 2 January 2027."""
        recovery = dict(coverage=dict(start="2007-01-01", end="2025-12-31"), exhaustive_cutoff="2026-12-29")
        archive = {53: dict(coverage=dict(start="2026-12-23", end="2027-01-01"), exhaustive_cutoff="2026-12-29"),
                   54: recovery, 55: recovery}
        with patch("acquisition.api", return_value=[dict(name=f"Fonte_{n}.proposals.json") for n in archive]), patch(
                "acquisition.read", side_effect=lambda path, sha: (json.dumps(dict(
                    source=archive[int(path.split("_")[1].split(".")[0])])).encode(), "f")):
            self.assertEqual(a.archive_baseline(self.sha), (55, "2027-01-01", "2026-12-29"))
            archive[53] = recovery
            with self.assertRaisesRegex(ValueError, "no current source"):
                a.archive_baseline(self.sha)

    def writer(self, start, end, previous_end):
        """Run the writer up to the branch check, against the baseline of current main."""
        packet = dict(self.packet, window=dict(start=start, end=end), cutoff="1999-01-01", previous_end="2099-01-01")
        source = dict(coverage=dict(end=previous_end), exhaustive_cutoff="2026-12-03")
        with patch("acquisition.ref", return_value=self.sha), patch("acquisition.pages", return_value=[]), \
                patch("acquisition.api", side_effect=lambda path: [{"name": "Fonte_27.proposals.json"}]
                      if path.startswith("contents") else {"behind_by": 0}), \
                patch("acquisition.read", side_effect=lambda path, sha: (json.dumps(
                    packet if path.startswith("docs/") else dict(source=source)).encode(), "")), \
                patch("acquisition.verify_pair", side_effect=RuntimeError("reached")) as pair:
            with self.assertRaisesRegex(RuntimeError, "reached"):
                a.deliver(self.day, self.sha, self.main)
            return json.loads(pair.call_args.args[1][a.ROOT + "Fonte_28.proposals.json"])["source"]

    def test_writer_ignores_dates_in_packet(self):
        source = self.writer("2026-12-11", self.day, "2026-12-14")
        self.assertEqual((source["exhaustive_cutoff"], source["baseline_source"]), ("2026-12-03", "S27"))
        with self.assertRaisesRegex(a.InvalidPacket, "missing overlap"):
            self.writer("2026-12-12", self.day, "2026-12-14")

    def test_cutoff_independent_of_report(self):
        source = {"coverage": {"end": self.day}, "file": "edited.md"}
        self.assertEqual(a.baseline_dates(source, 26)[1], "2026-12-03")
        with self.assertRaisesRegex(ValueError, "structured"):
            a.baseline_dates(source, 27)
        source["exhaustive_cutoff"] = "2026-12-04"
        self.assertEqual(a.baseline_dates(source, 27)[1], "2026-12-04")

    def test_invalid_budget_bound_to_sha(self):
        import supervisor
        for count in range(3):
            msg = a.failure_status(count, "bad format")
            with patch("supervisor.pages", return_value=[dict(context="oem/acquisition/" + self.day,
                       creator={"login": "github-actions[bot]"}, description=msg)]):
                self.assertEqual(supervisor.packet_status(self.day, self.sha)[0], count + 1)
        self.assertTrue(msg.startswith("INVALID"))
        with patch("supervisor.pages", return_value=[]):
            self.assertEqual(supervisor.packet_status(self.day, "d"*40)[0], 0)

    def test_invalid_not_replayed(self):
        import tempfile
        from unittest.mock import patch
        with tempfile.NamedTemporaryFile() as f, patch.dict(a.os.environ, GITHUB_REPOSITORY=a.REPO,
                GITHUB_REF="refs/heads/main", GITHUB_SHA=self.main, GH_TOKEN="test", GITHUB_STEP_SUMMARY=f.name), \
                patch("acquisition.ref", return_value=self.main), patch("acquisition.pages", return_value=[]), \
                patch("acquisition.api", return_value=[{"ref": "refs/heads/" + a.PREFIX + "2020-01-01",
                                                        "object": {"sha": self.sha}}]), \
                patch("acquisition.packet_status", return_value=(3, "INVALID")), patch("acquisition.deliver") as deliver:
            a.run()
            deliver.assert_not_called()
