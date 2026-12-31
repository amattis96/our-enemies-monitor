import json
import unittest
from unittest.mock import patch
import acquisition as a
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
                "steps.read", return_value=(raw, "f")), patch("steps.recover"), patch(
                "steps.process_day", side_effect=[True, False, True]) as run:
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
        self.assertEqual(s.choose([one, other], corpus, window), [other])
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
        for bad in ("parola "*41, "Attacco (EXT-105)", "Testo `S. 6088`"):
            with self.assertRaisesRegex(ValueError, "sintesi"):
                s.manuscript(it.replace("Sintesi", bad), 2, "it")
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
        def run(kind, step, key, payload, validate, limit, replay_only=False, hints=None):
            self.assertEqual(step, "verify")
            self.assertNotIn("recent", payload)
            return validate(op)
        with patch("steps.TODAY", day), patch("steps.MAIN", "a"*40), patch("steps.ac.ref", return_value="b"*40), \
                patch("steps.read", return_value=(s.encode(order), "f")), patch("steps.catalogue", return_value=[]), \
                patch("steps.api", side_effect=lambda path: [] if path.startswith("contents") else dict(behind_by=0)), \
                patch("steps.ac.archive_baseline", return_value=(25, "2026-12-03", "2026-12-03")), \
                patch("steps.request", side_effect=run), patch("steps.idle"), patch("steps.put") as put:
            s.acquisition()
            result = json.loads(next(iter(put.call_args.args[2].values())))
            self.assertEqual(result["state"], "complete")
            self.assertNotIn("recent", result)
            self.assertEqual(result["delivery"]["operations"][0]["references"][0]["url"], "https://a.org")

    def scenario(self, today, starts, outputs=True):
        """Run the A step on orders built from S26, with the real shape of 22 December 2026.

        starts maps each day to the start of its window. Only the first day has stored outputs.
        """
        main, first = "a"*40, min(starts)
        sidecar = dict(source=dict(coverage=dict(start="2026-11-30", end="2026-12-20"),
                                   exhaustive_cutoff="2026-12-03"))
        files = {}
        for day, start in starts.items():
            files[s.orders.path(day)] = dict(day=day, base="c"*40, state="ready", baseline="S26",
                # Dates in the order are never trusted.
                cutoff="2026-12-19", previous_end="2099-01-01", window=dict(start=start, end=day),
                themes=["hybrid_sabotage"], progress=[])
        files[a.ROOT + "Fonte_26.proposals.json"] = sidecar
        candidate = dict(title="Annuncio", date="2026-12-17", primary="https://a.org/x", crosscheck="https://b.org/y")
        refs = [dict(publisher=n, date="2026-12-17", title="Title", locator="Page 1") for n in "AB"]
        op = dict(title="Annuncio", date="2026-12-17", type="NEW_EVENT", level="E2", related=[], fact="Test",
                  themes=["hybrid_sabotage"], geography="Romania", basis="Act", limits="Scope", dedup="Distinct",
                  references=refs)
        writes, seen = [], []
        def read(path, sha):
            if path in files:
                return s.encode(files[path]).encode(), "f"
            if path.endswith("A.in.json"):
                return s.encode(dict(step="verify", key="A-" + first)).encode(), "f"
            if outputs and path.startswith(s.WORK + "A-" + first) and path.endswith(".out.json"):
                seen.append(path)
                return s.encode(op if len(set(seen)) > 1 else dict(candidates=[candidate])).encode(), "f"
            return None, None
        def api(path):
            if path.startswith("compare/"):
                return dict(behind_by=0)
            if "sources/incremental" in path:
                self.assertTrue(path.endswith("c"*40), "baseline must come from the base of the packet")
                return [dict(name="Fonte_26.proposals.json")]
            return [dict(name=f"A-{first}-{'0'*16}.out.json")]
        with patch("steps.TODAY", today), patch("steps.MAIN", main), patch("steps.ac.ref", return_value="b"*40), \
                patch("steps.read", side_effect=read), patch("steps.ac.read", side_effect=read), \
                patch("steps.api", side_effect=api), patch("steps.ac.api", side_effect=api), \
                patch("steps.catalogue", return_value=[]), \
                patch("steps.put", side_effect=lambda *x: writes.append((x[0], json.loads(next(iter(x[2].values())))))):
            try:
                s.acquisition()
            except s.InvalidOrder as exc:
                writes.append(("raised", str(exc)))
        return writes

    def test_real_case_accepts_the_overlap_with_the_previous_search(self):
        day = "2026-12-22"
        writes = self.scenario(day, {day: "2026-12-17"})
        packet = next(p for branch, p in writes if branch == a.PREFIX + day)
        self.assertEqual((packet["state"], packet["cutoff"]), ("complete", "2026-12-03"))
        self.assertNotIn("previous_end", packet)

    def test_real_case_rejects_two_days_of_overlap_as_an_order_defect(self):
        day = "2026-12-22"
        writes = self.scenario(day, {day: "2026-12-18"})
        self.assertEqual(writes[-1], ("raised", "missing overlap"))
        # The worker gets no request it could never satisfy.
        self.assertEqual([p["step"] for branch, p in writes[:-1]], ["idle"])

    def test_defective_order_does_not_block_the_next_day(self):
        writes = self.scenario("2026-12-23", {"2026-12-22": "2026-12-18", "2026-12-23": "2026-12-17"})
        self.assertEqual([(b, p["step"], p["key"]) for b, p in writes],
                         [("automation/steps-A", "collect", "A-2026-12-23")])

    def test_past_day_is_recovered_only_from_stored_outputs(self):
        starts = {"2026-12-22": "2026-12-17", "2026-12-25": "2026-12-17"}
        writes = self.scenario("2026-12-25", starts)
        self.assertEqual([b for b, p in writes], ["automation/steps-A", a.PREFIX + "2026-12-22"])
        self.assertEqual(writes[0][1]["key"], "A-2026-12-25")
        self.assertEqual(writes[1][1]["state"], "complete")
        # Without outputs the past day stays a gap: no new work is assigned to it.
        writes = self.scenario("2026-12-25", starts, outputs=False)
        self.assertEqual([p["key"] for b, p in writes], ["A-2026-12-25"])

    def several(self, today, answers):
        """Run the A step for 25 December with three candidates; answers says how each was verified."""
        day, titles = "2026-12-25", ["Missile in Finland", "Sanctions on propaganda", "Cable cut in the Baltic"]
        items = [dict(title=t, date=f"2026-12-2{n}", primary=f"https://a{n}.org/x", crosscheck=f"https://b{n}.org/y")
                 for n, t in enumerate(titles, 1)]
        order = dict(day=day, base="c"*40, state="ready", baseline="S27", cutoff="2026-12-03",
                     window=dict(start="2026-12-17", end=day), themes=["cyber"], progress=[])
        def op(c):
            refs = [dict(publisher=n, date=c["date"], title="Title", locator="Page 1") for n in "AB"]
            return dict(title=c["title"], date=c["date"], type="NEW_EVENT", level="E2", related=[], fact=c["title"],
                        themes=["cyber"], geography="EU", basis="Act", limits="Scope", dedup="Distinct", references=refs)
        stored = {}
        def read(path, sha):
            if path == s.orders.path(day):
                return s.encode(order).encode(), "f"
            if path.endswith("A.in.json"):
                return s.encode(dict(step="verify", key="A-" + day)).encode(), "f"
            return (stored[path], "f") if path in stored else (None, None)
        real, writes = s.output, []
        def output(step, key, body):
            path = real(step, key, body)
            if step == "collect":
                stored[path] = s.encode(dict(candidates=items)).encode()
            elif step == "verify":
                n = [c["title"] for c in items].index(body["candidate"]["title"])
                if answers[n] == "ok":
                    stored[path] = s.encode(op(items[n])).encode()
                elif answers[n] == "bad":
                    stored[path] = s.encode(dict(op(items[n]), themes=["unknown"])).encode()
            return path
        with patch("steps.TODAY", today), patch("steps.MAIN", "a"*40), patch("steps.ac.ref", return_value="b"*40), \
                patch("steps.output", side_effect=output), patch("steps.read", side_effect=read), \
                patch("steps.api", side_effect=lambda path: [] if path.startswith("contents") else dict(behind_by=0)), \
                patch("steps.ac.archive_baseline", return_value=(27, "2026-12-21", "2026-12-03")), \
                patch("steps.catalogue", return_value=[]), \
                patch("steps.put", side_effect=lambda *x: writes.append((x[0], json.loads(next(iter(x[2].values())))))):
            s.process_day(day)
        return [(b, [o["title"] for o in p["delivery"]["operations"]] if "delivery" in p else
                 (p.get("candidate") or {}).get("title", p["step"])) for b, p in writes]

    def test_every_new_candidate_is_verified_before_delivery(self):
        first, second, third = "Missile in Finland", "Sanctions on propaganda", "Cable cut in the Baltic"
        steps, packet = "automation/steps-A", a.PREFIX + "2026-12-25"
        self.assertEqual(self.several("2026-12-25", ["", "", ""]), [(steps, first)])
        self.assertEqual(self.several("2026-12-25", ["ok", "", ""]), [(steps, second)])
        # A failing candidate does not hide the ones never tried, then gets its correction.
        self.assertEqual(self.several("2026-12-25", ["bad", "ok", ""]), [(steps, third)])
        self.assertEqual(self.several("2026-12-25", ["bad", "ok", "ok"]), [(steps, first)])
        self.assertEqual(self.several("2026-12-25", ["ok", "ok", "ok"]),
                         [(packet, [first, second, third]), (steps, "idle")])

    SULINA = dict(id="OEM-20261225-323", date="2026-12-18", urls=[],
                  title="Mar Nero: tre navi mercantili colpite da droni presso Sulina, morto un comandante",
                  text="Il 18 dicembre 2026 alcuni droni hanno colpito tre navi mercantili al largo di Sulina, in Romania.")
    REPEATED = dict(title="Tre mercantili colpiti presso Sulina: attribuzione istituzionale rumena", date="2026-12-18",
                    primary="https://english.mapn.ro/cpresa/6929", crosscheck="https://www.internazionale.it/x")

    def test_real_duplicate_of_26_december_is_found(self):
        """PR #187 repeated a proposal of Fonte_32 with other words and other URLs."""
        old, new = self.SULINA, self.REPEATED
        self.assertEqual(s.matches(s.entry(new), [old]), [])
        archive = [old] + [dict(id=f"EXT-{n}", date="2026-12-18", title=t, text=t, urls=[]) for n, t in enumerate(
            ["UE: nuove sanzioni", "Attacco informatico in Francia", "Accordo tra UE e India"], 100)]
        self.assertEqual([h["ids"] for h in s.near(dict(id=None, **{k: new[k] for k in ("date", "title")}), archive)],
                         [["OEM-20261225-323"]])
        op = dict(title=new["title"], date=new["date"], fact=old["text"], dedup="Contesto assente.", related=[])
        with self.assertRaisesRegex(ValueError, "in dedup confronta OEM-20261225-323 o usa duplicate_of"):
            s.compared(op, archive)
        s.compared(dict(op, dedup="Seguito di OEM-20261225-323, nuovo atto del 21 dicembre."), archive)
        with self.assertRaises(ValueError):
            s.compared(dict(op, dedup="OEM-20261225-3231"), archive)
        s.compared(dict(op, date="2026-12-25"), archive)

    def test_withdrawn_candidate_reopens_the_collection(self):
        day, key = "2026-12-26", "A-2026-12-26"
        order = dict(day=day, base="c"*40, state="ready", baseline="S27", cutoff="2026-12-03",
                     window=dict(start="2026-12-17", end=day), themes=["cyber"], progress=[])
        for answer, step, feedback in (
                (dict(duplicate_of="OEM-20261225-323", reason="Stesso episodio."), "collect", True),
                (dict(duplicate_of="OEM-INVENTED", reason="x"), "verify", True), (None, "verify", False)):
            collect, writes = [], []
            def read(path, sha):
                if path == s.orders.path(day):
                    return s.encode(order).encode(), "f"
                if path.endswith("A.in.json"):
                    return None, None
                if path == collect[0]:
                    return s.encode(dict(candidates=[self.REPEATED])).encode(), "f"
                return (s.encode(answer).encode(), "f") if answer else (None, None)
            real = s.output
            def output(name, k, job):
                path = real(name, k, job)
                if name == "collect":
                    collect.append(path)
                return path
            with patch("steps.TODAY", day), patch("steps.MAIN", "a"*40), patch("steps.ac.ref", return_value="b"*40), \
                    patch("steps.output", side_effect=output), patch("steps.read", side_effect=read), \
                    patch("steps.api", return_value=dict(behind_by=0)), \
                    patch("steps.ac.archive_baseline", return_value=(27, "2026-12-21", "2026-12-03")), \
                    patch("steps.catalogue", return_value=[self.SULINA]), \
                    patch("steps.put", side_effect=lambda *x: writes.append(json.loads(next(iter(x[2].values()))))):
                s.process_day(day)
            self.assertEqual((writes[-1]["step"], writes[-1]["key"], "feedback" in writes[-1]), (step, key, feedback))
            if step == "collect":
                self.assertIn("Cambia candidato", writes[-1]["feedback"])
                self.assertEqual(writes[-1]["archived"], ["12-18 " + self.SULINA["title"][:80]])
            else:
                self.assertEqual(writes[-1]["near"][0]["id"], "OEM-20261225-323")
                self.assertIn("alternative", writes[-1])

    def test_hints_do_not_change_the_output_path(self):
        jobs = []
        with patch("steps.ac.ref", return_value=None), patch(
                "steps.put", side_effect=lambda *x: jobs.append(json.loads(next(iter(x[2].values()))))):
            for hints in (None, dict(near=[dict(id="EXT-061")])):
                s.request("A", "verify", "A-x", dict(candidate={}), None, 2048, hints=hints)
        self.assertEqual(jobs[0]["output"], jobs[1]["output"])
        self.assertIn("near", jobs[1])

    def test_recent_titles_fit_the_budget(self):
        corpus = [dict(id=str(n), date="2026-12-20", title=f"{n} " + "è"*120, urls=[]) for n in range(80)]
        hints = s.recent(corpus, dict(start="2026-12-17", end="2026-12-26"))
        self.assertLessEqual(len(s.encode(hints["archived"]).encode()), 2500)
        self.assertEqual(len(hints["archived"]) + hints["archived_omitted"], 80)
        self.assertEqual(s.recent(corpus, dict(start="2026-12-21", end="2026-12-26")), {})

    def test_past_day_closes_with_the_verified_candidates(self):
        packet = a.PREFIX + "2026-12-25"
        self.assertEqual(self.several("2026-12-26", ["ok", "bad", ""]), [(packet, ["Missile in Finland"])])
        # With nothing verified the assigned step can still cross midnight.
        self.assertEqual(self.several("2026-12-26", ["bad", "", ""]),
                         [("automation/steps-A", "Sanctions on propaganda")])

    def test_candidates_are_distinct_and_malformed_ones_are_dropped(self):
        window = dict(start="2026-12-01", end="2026-12-25")
        one = dict(title="Same fact", date="2026-12-10", primary="https://a.org/1", crosscheck="https://b.org/1")
        self.assertEqual(s.choose([one, dict(one, title="Other words", primary="https://c.org/1")], [], window), [one])
        self.assertEqual(s.choose([dict(one, date="2026-11-01"), one, {}], [], window), [one])
        with self.assertRaisesRegex(ValueError, "hosts or date"):
            s.choose([dict(one, date="2026-11-01")], [], window)

    def test_order_is_checked_against_its_archive(self):
        good = dict(day="2026-12-22", base="c"*40, state="ready", baseline="S26",
                    window=dict(start="2026-12-17", end="2026-12-22"))
        dates = (26, "2026-12-20", "2026-12-03")
        def trusted(order, behind=0):
            with patch("steps.read", return_value=(s.encode(order), "f")), patch("steps.MAIN", "a"*40), \
                    patch("steps.api", return_value=dict(behind_by=behind)), \
                    patch("steps.ac.archive_baseline", return_value=dates):
                return s.trusted_order("2026-12-22", "b"*40)
        self.assertEqual(trusted(good)["previous_end"], "2026-12-20")
        for bad, reason in ((dict(good, baseline="S25"), "baseline"), (dict(good, window={}), "start"),
                            (dict(good, state="unknown"), "state"),
                            (dict(good, window=dict(start="2026-12-17", end="2026-12-23")), "window")):
            with self.assertRaisesRegex(s.InvalidOrder, reason):
                trusted(bad)
        with self.assertRaisesRegex(s.InvalidOrder, "outside main"):
            trusted(good, behind=1)

    def test_article_resume_and_receipt(self):
        key = "ART-0001"
        refs = [dict(url="https://" + x + ".org", title=x, publisher=x,
                     claim="Test", locator="Page 1") for x in "ab"]
        packet = dict(id=key, topic="Test", checked=s.TODAY, references=refs, limits=["scope"])
        def run(kind, step, key, payload, validate, limit, hints=None):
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
