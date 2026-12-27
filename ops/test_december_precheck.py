"""Check both trusted precheck filters without reading PR payloads."""
import ast
import json
from pathlib import Path
import re
import subprocess
import unittest


class DecemberPrecheck(unittest.TestCase):
    def test_planner_and_writer(self):
        root = Path(__file__).resolve().parents[1]
        planner = (root / "ops/precheck.py").read_text()
        allowed = ast.literal_eval(re.search(r"^ALLOWED = (.+)$", planner, re.M)[1])
        writer = (root / ".github/workflows/work.yml").read_text()
        predicate = re.search(r'\.head\.ref \| (test\("[^"]+"\))', writer)[1]
        sources = [
            "research/fonte-29-chiusura-valichi-estonia",
            "research/fonte-30-recupero-arresti-indagini",
            "research/fonte-31-recupero-sanzioni-disinformazione",
            "research/fonte-32-recupero-esplosioni-droni-minaccia",
            "research/fonte-33-miami",
            "research/fonte-34-dec26-recovery",
            "research/fonte-35-dec26-recovery",
            "research/fonte-36-dec26-recovery",
            "research/fonte-37-dec26-recovery",
            "research/fonte-38-dec26-recovery",
            "research/fonte-39-dec26-recovery",
            "research/fonte-40-dec26-recovery",
            "research/fonte-41-dec26-recovery",
            "research/fonte-42-dec26-recovery",
            "research/fonte-43-dec26-recovery"
        ]
        valid = sources + ["research/fonte-44-2026-12-27", "research/article-ART-0014",
                           "agent/ingest-fonte-28-" + "a" * 40, "agent/publish-EXT-059"]
        invalid = ["research/fonte-28-chiusura-valichi-estonia", "research/fonte-29-miami",
                   "research/fonte-33-dec26-recovery", "research/fonte-44-dec26-recovery",
                   "research/fonte-30-other", "research/fonte-41-dec26-recovery/extra",
                   "other/fonte-33-miami", "research/fonte-42-dec26-recovery-test"]
        refs = valid + invalid
        expected = [True] * len(valid) + [False] * len(invalid)
        self.assertEqual([bool(re.fullmatch(allowed, ref)) for ref in refs], expected)
        result = subprocess.check_output(["jq", "map(" + predicate + ")"], input=json.dumps(refs), text=True)
        self.assertEqual(json.loads(result), expected)
