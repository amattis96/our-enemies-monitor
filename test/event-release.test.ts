import { describe, expect, it } from "vitest";
import { Event, Source } from "../src/model/index.ts";
import { pathViolation } from "../src/pipeline/auto-merge.ts";
import {
  aiEventEligible,
  GROUP_PROBLEMS,
  releaseFlags,
  translationFlags,
} from "../src/pipeline/event-release.ts";
import { localizedTexts, sourceHash, targetHash } from "../src/pipeline/translations.ts";
import { publicationReport } from "../src/site/publication.ts";

const head = "a".repeat(40);
const note =
  "AI-Event: Task C; reviewed_head=" +
  head +
  "; date=2026-12-19; primary=WEB-EXT-114; crosscheck=WEB-EXT-115; risk=ordinary; basis=Verified the limited scope of the published act; limits=No evidence of actual implementation";
const original = Event.parse({
  id: "EXT-057",
  record_type: "event",
  timeline_status: "pending_integration",
  date: { start: "2026-12-03", end: null, precision: "day" },
  title: {
    it: "UE: orientamento comune dei ministri dell'interno sulla politica dei visti verso la Russia",
  },
  description: {
    it: "Il 3 dicembre 2026 i ministri dell'interno dell'UE hanno concordato un orientamento più restrittivo per i viaggi non essenziali dalla Russia e un maggiore scrutinio delle domande di visto, chiedendo la rapida attivazione del divieto per combattenti ed ex combattenti russi.",
  },
  category: null,
  themes: ["finance_sanctions"],
  geography: { it: "Unione europea; Russia" },
  places: [],
  evidence_note: {
    it: "E1 limitato all'accordo ministeriale documentato da R01; R02 e R03 descrivono il successivo stato negoziale.",
  },
  evidence_level: "E1",
  publisher: "Council of the EU",
  url: "https://www.consilium.europa.eu/en/meetings/jha/2026/12/03/",
  sources: ["S25", "WEB-EXT-114", "WEB-EXT-115", "WEB-EXT-116"],
  known_issues: [],
  review: {
    status: "needs_review",
    notes: [
      "[ingest S25 OEM-20261214-001] OEM-20261214-001 (S25). Update type NEW_POLICY; candidate event, not yet merged into the timeline.",
      "New evidence published 2026-12-03; the date is that of the conduct.",
      "Contrary evidence and uncertainty: L'accordo politico non equivale all'entrata in vigore del ventiduesimo pacchetto. Reuters ed Euronews l'11 dicembre riportano un successivo accordo preliminare degli ambasciatori, ancora soggetto ad adozione ministeriale. Nessun effetto operativo o responsabilità individuale accertati.",
      "Sidecar note: Candidate only; targeted research, not exhaustive. Coverage ends on the documented event date.",
    ],
  },
  provenance: [],
});
const sources = [
  {
    id: "S25",
    type: "corpus_document",
    title: { it: "Fonte_25 | Aggiornamento OSINT mirato | 14 dicembre 2026" },
    publisher: null,
    files: ["sources/incremental/Fonte_25_Aggiornamento_OSINT_2026-12-14.md"],
    urls: [],
    cited_in: [],
    review: {
      status: "needs_review",
      notes: [
        "[ingest S25] Incremental source (coverage 2026-11-29–2026-12-03, created 2026-12-14, baseline S24, commit d6a21dac66feb9c83e5cac428b6383a609066456), registered by pnpm ingest from its proposals sidecar.",
        "Ingest outcome: 1 new, 0 enrichment, 0 duplicate, 0 already_applied, 0 conflict, 0 rejected.",
      ],
    },
    provenance: [],
  },
  {
    id: "WEB-EXT-114",
    type: "external_reference",
    title: { it: "Justice and Home Affairs Council (Home Affairs), 3 December 2026" },
    publisher: "Council of the EU",
    files: [],
    urls: ["https://www.consilium.europa.eu/en/meetings/jha/2026/12/03/"],
    cited_in: ["S25"],
    review: {
      status: "needs_review",
      notes: ["[ingest S25 R01] S25 reference R01, published 2026-12-03."],
    },
    provenance: [],
  },
  {
    id: "WEB-EXT-115",
    type: "external_reference",
    title: { it: "EU envoys agree new Russia sanctions, banning Russian combatants and athletes" },
    publisher: "Reuters via Internazionale",
    files: [],
    urls: [
      "https://www.internazionale.it/ultime-notizie-reuters/2026/12/11/eu-envoys-agree-new-russia-sanctions-banning-russian-combatants-and-athletes",
    ],
    cited_in: ["S25"],
    review: {
      status: "needs_review",
      notes: ["[ingest S25 R02] S25 reference R02, published 2026-12-11."],
    },
    provenance: [],
  },
  {
    id: "WEB-EXT-116",
    type: "external_reference",
    title: { it: "EU sanctions Russia's banks, soldiers and athletes as Bulgaria lifts veto" },
    publisher: "Euronews",
    files: [],
    urls: [
      "https://www.euronews.com/2026/12/11/eu-sanctions-russias-banks-soldiers-and-athletes-as-bulgaria-lifts-veto",
    ],
    cited_in: ["S25"],
    review: {
      status: "needs_review",
      notes: ["[ingest S25 R03] S25 reference R03, published 2026-12-11."],
    },
    provenance: [],
  },
].map((s) => Source.parse(s));
const next = Event.parse({
  ...original,
  timeline_status: "integrated",
  review: { ...original.review, status: "ai_verified", notes: [...original.review.notes, note] },
});
const path = "data/events/EXT-057.json",
  branch = "agent/publish-EXT-057";
const file = (e: Event) => ({
  path: path.slice(5),
  collection: "events" as const,
  text: JSON.stringify(e),
});
describe("event-only release", () => {
  it("requires a bound single-record transition", () => {
    const check = (e: Event, ref = branch, blob = file(original).text, cited = sources) =>
      releaseFlags(ref, [path], [file(original)], [file(e)], cited, () => blob);
    expect(check(next)).toEqual([]);
    const flag = (id: string, publisher: string) =>
      check(
        next,
        branch,
        undefined,
        sources.map((s) => (s.id === id ? { ...s, publisher } : s)),
      ).map((f) => [f.severity, f.message]);
    expect(flag("WEB-EXT-114", "Unregistered Institution")).toEqual([
      ["attention", GROUP_PROBLEMS.unknown],
    ]);
    expect(flag("WEB-EXT-115", "European Commission")).toEqual([["error", GROUP_PROBLEMS.same]]);
    expect(check(next, "agent/ingest-25")).toHaveLength(1);
    expect(check(next, branch, "other")).toHaveLength(1);
    expect(check({ ...next, evidence_level: "E2" })).toHaveLength(1);
    const item = { path, status: "modified", blob: head };
    expect(pathViolation(branch, [item])).toBeNull();
    expect(pathViolation(branch, [item, item])).not.toBeNull();
  });
  it("lets a published event gain only a first machine English translation", () => {
    const translate = (e: Event, status: "machine" | "reviewed" = "machine") => {
      const copy = structuredClone(e);
      for (const text of localizedTexts(copy)) text.en = `EN ${text.it}`;
      copy.review.translations = {
        en: { status, source_hash: sourceHash(copy), target_hash: targetHash(copy) },
      };
      return copy;
    };
    const check = (from: Event, to: Event | null) =>
      releaseFlags("agent/x", [path], [file(from)], to ? [file(to)] : [], [], () => null);
    const english = translate(next);
    expect(check(next, english)).toEqual([]);
    expect(check(next, null)).toHaveLength(1);
    expect(check(next, translate(next, "reviewed"))).toHaveLength(1);
    expect(check(next, { ...english, evidence_level: "E2" })).toHaveLength(1);
    expect(check(next, translate({ ...next, title: { it: "Altro titolo" } }))).toHaveLength(1);
    expect(
      check(next, { ...english, review: { ...english.review, status: "needs_review" } }),
    ).toHaveLength(1);
    expect(
      check(next, {
        ...english,
        review: { ...english.review, notes: [...next.review.notes, "x"] },
      }),
    ).toHaveLength(1);
    expect(check(next, { ...english, title: { ...english.title, en: "Changed" } })).toHaveLength(1);
    expect(check(english, { ...translate(next), title: { it: next.title.it } })).toHaveLength(1);
    const again = structuredClone(english);
    again.title.en = "Second version";
    if (again.review.translations?.en) again.review.translations.en.target_hash = targetHash(again);
    expect(check(english, again)).toHaveLength(1);
    // A translation branch is confined to that edit, whatever the status of the record.
    const only = (from: Event | null, to: Event, name = "agent/translate-x") =>
      translationFlags(name, from ? [file(from)] : [], [file(to)]);
    expect(only(next, english)).toEqual([]);
    expect(only(original, translate(original))).toEqual([]);
    expect(only(original, next)).toHaveLength(1);
    expect(only(original, english)).toHaveLength(1);
    expect(only(null, english)).toHaveLength(1);
    expect(only(original, next, "agent/ingest-x")).toEqual([]);
    // Promoting a pending event with a translation is still not a release.
    expect(check(original, english)).toHaveLength(1);
  });
  it("fails closed on absent, elevated or uncorroborated claims", () => {
    expect(aiEventEligible(next, sources)).toBe(true);
    expect(aiEventEligible({ ...next, id: "EXT-005" }, sources)).toBe(false);
    expect(aiEventEligible(next, sources.slice(0, 2))).toBe(false);
    expect(aiEventEligible({ ...next, evidence_level: "E4" }, sources)).toBe(false);
    expect(aiEventEligible({ ...next, url: "https://example.org/" }, sources)).toBe(false);
    expect(aiEventEligible({ ...next, review: { ...next.review, notes: [] } }, sources)).toBe(
      false,
    );
  });
  it("respects suspensions and preserves the candidate quarantine", () => {
    const visible = (event: Event, ids: string[] = []) =>
      publicationReport(
        {
          events: [event],
          sources,
          relationships: [],
          exposures: [],
          entities: [],
          hypotheses: [],
        },
        new Map(),
        new Set(ids),
      ).withheld.map((x) => x.id);
    expect(visible(original)).toContain(next.id);
    expect(visible(next)).not.toContain(next.id);
    expect(visible(next, [next.id])).toContain(next.id);
    expect(visible(next, ["WEB-EXT-114"])).toContain(next.id);
  });
});
