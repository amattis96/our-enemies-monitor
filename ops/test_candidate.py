"""Only the exact deterministic update of an existing record may pass staging."""
import copy
import json
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from candidate import canonical, check_files, cited_urls, inventory, normalize
from supervisor import Supervisor, staged

ROOT = Path(__file__).resolve().parents[1]
BASE, HEAD = "a" * 40, "b" * 40
SIDECAR = "sources/incremental/Fonte_29.proposals.json"
EDITED = "data/sources/WEB-EXT-172.json"
OWN = "data/sources/S29.json"

# WEB-EXT-172 on main when run 52134112845 staged Fonte_29 (27 December 2026).
SOURCE = {
    "id": "WEB-EXT-172",
    "type": "external_reference",
    "title": {"it": "Estonia: chiusi dal 1 dicembre 2026 i valichi stradali con la Russia",
              "en": "Estonia: road border crossing points with Russia closed from 1 December 2026"},
    "publisher": "Estonian Tax and Customs Board",
    "files": [],
    "urls": ["https://www.emta.ee/en/news/estonian-russian-road-border-crossing-points-will-be-closed-1-december-2026"],
    "cited_in": [],
    "review": {"status": "needs_review",
               "notes": ["Opened 2026-12-25 to support a candidate relationship. Supports EXT-042."],
               "translations": {"en": {"status": "machine", "source_hash": "26c76ac19c3a84fc",
                                       "target_hash": "ff0923395149ac7d"}}},
    "provenance": [],
}
NEW = {"review": {"status": "needs_review", "notes": []}, "provenance": [], "cited_in": ["S29"]}
EVENT = {"id": "EXT-900", "timeline_status": "pending_integration", "title": {"it": "Prova"},
         "evidence_level": "E1", "sources": ["S28", "WEB-EXT-100"],
         "review": {"status": "needs_review", "notes": ["[ingest S28 X] X (S28)."]}, "provenance": []}


class Candidate(unittest.TestCase):
    def setUp(self):
        self.tree = {(SIDECAR, BASE): (ROOT / SIDECAR).read_bytes(), (EDITED, BASE): canonical(SOURCE),
                     (OWN, HEAD): canonical(NEW)}
        self.files = [dict(filename=OWN, status="added"), dict(filename=EDITED, status="modified")]
        self.edit(cited_in=["S29"])

    def edit(self, **fields):
        self.tree[EDITED, HEAD] = canonical({**copy.deepcopy(SOURCE), **fields})

    def read(self, path, ref):
        data = self.tree.get((path, ref))
        return data, data and "blob"

    def run_check(self, code="S29"):
        check_files(code, self.files, BASE, HEAD, self.read)

    def refused(self, reason="", code="S29"):
        with self.assertRaisesRegex((ValueError, TypeError), reason):
            self.run_check(code)

    def test_real_source_29(self):
        self.run_check()
        branch = "agent/ingest-fonte-29-" + BASE
        message = f"Staging-Base: {BASE}\nStaging-Run: https://github.com/amattis96/our-enemies-monitor/actions/runs/52134112845/attempts/1"
        with patch("supervisor.api", side_effect=[
                    {"parents": [{"sha": BASE}], "commit": {"message": message}, "files": self.files},
                    {"path": ".github/workflows/stage-ingest.yml", "head_branch": "main",
                     "conclusion": "success", "event": "workflow_run"},
                    {"jobs": [{"name": n, "conclusion": "success"} for n in ("prepare", "publish")]}]), \
                patch("supervisor.artifact", return_value={"base": BASE, "head": HEAD, "branch": branch}), \
                patch("supervisor.read", side_effect=self.read):
            self.assertEqual(staged(branch, BASE, HEAD), "52134112845")

    def test_only_the_exact_citation(self):
        for cited in ([], ["S30"], ["S29", "S30"], ["S30", "S29"], ["S29", "S29"]):
            self.edit(cited_in=cited)
            self.refused("beyond the deterministic update")

    def test_every_other_field_is_protected(self):
        for change in (dict(publisher="Altro"), dict(title={"it": "Altro"}), dict(urls=["https://example.org/"]),
                       dict(id="WEB-EXT-173"), dict(type="corpus_document"), dict(files=["x.md"]),
                       dict(provenance=[{"file": "x"}]), dict(review={**SOURCE["review"], "status": "reviewed"}),
                       dict(review={**SOURCE["review"], "notes": []}), dict(extra=True)):
            self.edit(cited_in=["S29"], **change)
            self.refused("beyond the deterministic update")
        self.tree[EDITED, HEAD] = json.dumps({**SOURCE, "cited_in": ["S29"]}).encode()
        self.refused("beyond the deterministic update")

    def test_reference_must_belong_to_the_source(self):
        unrelated = {**SOURCE, "urls": ["https://example.org/altro"]}
        self.tree[EDITED, BASE] = canonical(unrelated)
        self.tree[EDITED, HEAD] = canonical({**unrelated, "cited_in": ["S29"]})
        self.refused("S29 does not cite")
        self.tree[EDITED, BASE] = canonical({**SOURCE, "cited_in": ["S29"]})
        self.refused("already present")

    def test_uncited_reference_does_not_count(self):
        sidecar = {"references": [{"key": "R01", "url": "https://A.example/x/#top"}, {"key": "R02", "url": "https://b.example/"}],
                   "operations": [{"sources": ["R01"], "claims": {"motive": None}}]}
        self.assertEqual(cited_urls(sidecar), {"https://a.example/x"})
        self.assertEqual(normalize("https://b.example/p/?q=1#z"), "https://b.example/p?q=1")

    def test_inventory(self):
        self.assertTrue(inventory("S29", self.files))
        self.assertFalse(inventory("S30", self.files))
        self.assertFalse(inventory("S29", self.files[1:]))
        for extra in (dict(filename="data/sources/WEB.json", status="removed"),
                      dict(filename="data/sources/WEB.json", status="renamed"),
                      dict(filename="data/entities/n_eu.json", status="modified"),
                      dict(filename="data/relationships/G-0001.json", status="modified"),
                      dict(filename="sources/incremental/Fonte_29.md", status="added"),
                      dict(filename="ops/x.py", status="added")):
            self.assertFalse(inventory("S29", [*self.files, extra]))
            self.files.append(extra)
            self.refused("unexpected staging path or edit")
            self.files.pop()

    def test_added_record_must_stay_a_candidate(self):
        self.tree[OWN, HEAD] = canonical({**NEW, "review": {"status": "ai_verified", "notes": []}})
        self.refused("invalid candidate")

    def enrich(self, before=None, sources=("WEB-EXT-901", "S29"), notes=None, **fields):
        path = "data/events/EXT-900.json"
        old = {**copy.deepcopy(EVENT), **(before or {})}
        ref = json.loads(self.tree[SIDECAR, BASE])["operations"][0]["ref"]
        notes = [f"[ingest S29 {ref}] {ref} (S29). Duplicate."] if notes is None else notes
        self.tree[path, BASE] = canonical(old)
        self.tree[path, HEAD] = canonical({**old, "sources": [*old["sources"], *sources], "review": {
            **old["review"], "notes": [*old["review"]["notes"], *notes]}, **fields})
        self.tree["data/sources/WEB-EXT-901.json", HEAD] = canonical(NEW)
        self.files = [self.files[0], dict(filename=path, status="modified")]

    def test_enrichment_of_a_pending_candidate(self):
        self.enrich()
        self.run_check()
        self.enrich(sources=("S29",))
        self.run_check()

    def test_enrichment_refusals(self):
        for before in (dict(review={"status": "ai_verified", "notes": []}), dict(timeline_status="integrated"),
                       dict(review={"status": "reviewed", "notes": []}), dict(provenance=[{"file": "x"}])):
            self.enrich(before)
            self.refused("not a pending candidate")
        self.enrich(title={"it": "Altro"})
        self.refused("beyond the deterministic update")
        self.enrich(evidence_level="E2")
        self.refused("beyond the deterministic update")
        self.enrich(sources=("S29", "WEB-EXT-901"))
        self.refused("without its source")
        self.enrich(sources=())
        self.refused("append-only")
        self.enrich(notes=["Nota libera"])
        self.refused("without its ingest marker")
        self.enrich(notes=["[ingest S29 INVENTED] x"])
        self.refused("without its ingest marker")
        ref = json.loads(self.tree[SIDECAR, BASE])["operations"][0]["ref"]
        self.enrich(notes=[f"[ingest S29 {ref}] x", "AI-Event: Task C; reviewed_head=x"])
        self.refused("release note")
        self.enrich()
        self.tree["data/sources/WEB-EXT-901.json", HEAD] = canonical({**NEW, "cited_in": []})
        self.refused("is not cited by S29")

    @patch("supervisor.read")
    @patch("supervisor.pages")
    @patch("supervisor.api")
    def test_refresh_only_while_the_record_is_unchanged(self, api, pages, read):
        job = Supervisor.__new__(Supervisor)
        job.base, job.old, job.rows, job.errors, job.now = BASE, {}, {}, [], 0
        ref = "agent/ingest-fonte-29-" + "c" * 40
        job.refs, job.plan = {ref: HEAD}, Mock()
        api.return_value = dict(behind_by=1, ahead_by=1, merge_base_commit=dict(sha="c" * 40))
        pages.return_value = self.files
        pr = dict(number=190, head=dict(ref=ref, sha=HEAD), labels=[])
        read.side_effect = [(b"", "old"), (b"", "new")]
        with self.assertRaisesRegex(ValueError, "record changed on main"):
            job.check_base(pr)
        job.plan.assert_not_called()
        read.side_effect = [(b"", "same"), (b"", "same")]
        self.assertEqual(job.check_base(pr), "behind")
        job.plan.assert_any_call("sync_pr", 190)


if __name__ == "__main__":
    unittest.main()
