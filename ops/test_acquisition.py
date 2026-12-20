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
        self.assertEqual(doc["source"]["coverage"]["end"], self.packet["cutoff"])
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
        pr.update(state="closed", merged_at=None)
        with self.assertRaisesRegex(ValueError, "closed"):
            a.deliver(self.day, self.sha, self.main)
        self.assertEqual(post.call_count, 1)
