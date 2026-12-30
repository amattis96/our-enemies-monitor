import { describe, expect, it } from "vitest";
import { Event, Relationship, Source } from "../src/model/index.ts";
import { personIndex } from "../src/persons/signals.ts";
import { diffArticles } from "../src/pipeline/article-diff.ts";
import { articleReleaseFlags, releasedArticles } from "../src/pipeline/article-release.ts";
import { aiArticleVerified } from "../src/pipeline/article-verification.ts";
import type { ArticleFile } from "../src/pipeline/articles.ts";
import { pathViolation } from "../src/pipeline/auto-merge.ts";
import { BATCH_LIMITS, batchFlags, releaseBatch } from "../src/pipeline/batch-release.ts";
import { relaxFlags } from "../src/pipeline/diff.ts";
import { aiEventEligible, GROUP_PROBLEMS, releaseFlags } from "../src/pipeline/event-release.ts";
import { relationshipReleaseFlags } from "../src/pipeline/relationship-release.ts";
import { releaseActors } from "../src/site/format.ts";

const HEAD = "b".repeat(40);
const AT = "2026-12-20";
type Parts = Record<string, string | null>;
const note = (record: string, parts: Parts = {}) => {
  const p: Parts = {
    lane: record.startsWith("G-") ? "A" : null,
    record,
    proposer: "google/gemini-3-pro",
    verifier: "anthropic/claude-opus-5-6",
    reviewed_head: HEAD,
    date: AT,
    primary: "WEB-EXT-901",
    crosscheck: "WEB-EXT-902",
    risk: "ordinary",
    basis: "The act published by the institution states the measure",
    limits: "No evidence of later implementation",
    ...parts,
  };
  const fields = Object.entries(p).flatMap(([key, value]) => (value ? [`${key}=${value}`] : []));
  return `AI-Release: ${fields.join("; ")}`;
};
const messages = (flags: { message: string }[]) => flags.map((f) => f.message).join("\n");

describe("batch as a whole", () => {
  const check = (branch: string, paths: string[], released: string[]) =>
    batchFlags(branch, paths, new Set(released));
  const events = (n: number) => Array.from({ length: n }, (_, i) => `EXT-${100 + i}`);
  const eventPaths = (ids: string[]) => ids.map((id) => `data/events/${id}.json`);
  const relations = (n: number) => Array.from({ length: n }, (_, i) => `G-${1000 + i}`);
  const relationPaths = (ids: string[]) => ids.map((id) => `data/relationships/${id}.json`);

  it("accepts each type up to its limit and refuses one more", () => {
    expect(BATCH_LIMITS).toEqual({
      events: 10,
      relationships: 25,
      articles: 1,
      entities: 25,
      hypotheses: 10,
    });
    expect(check("agent/prog-e1", eventPaths(events(10)), events(10))).toEqual([]);
    expect(messages(check("agent/prog-e1", eventPaths(events(11)), events(11)))).toContain(
      "at most 10",
    );
    expect(check("agent/prog-l1", relationPaths(relations(25)), relations(25))).toEqual([]);
    expect(messages(check("agent/prog-l1", relationPaths(relations(26)), relations(26)))).toContain(
      "at most 25",
    );
    const article = ["it", "en"].map((lang) => `content/articles/ART-0101.${lang}.md`);
    expect(check("agent/prog-i1", article, ["ART-0101"])).toEqual([]);
  });
  it("refuses any other file and a mix of types", () => {
    const extra = [...eventPaths(["EXT-100"]), "data/events/EXT-101.json"];
    expect(messages(check("agent/prog-e1", extra, ["EXT-100"]))).toContain("only the records");
    const mixed = [...eventPaths(["EXT-100"]), ...relationPaths(["G-1000"])];
    expect(messages(check("agent/prog-n5", mixed, ["EXT-100", "G-1000"]))).toContain("one record");
  });
  it("leaves a branch that releases nothing alone", () => {
    expect(check("agent/prog-e1", ["data/events/EXT-100.json"], [])).toEqual([]);
  });
  it("lists the records of each job", () => {
    const accepts = (branch: string, id: string) => releaseBatch(branch)?.accepts(id) ?? false;
    expect(accepts("agent/prog-e1", "EXT-035")).toBe(true);
    expect(accepts("agent/prog-e1", "EXT-034")).toBe(false);
    expect(accepts("agent/prog-e7", "EXT-034")).toBe(true);
    expect(accepts("agent/prog-e7", "EXT-035")).toBe(false);
    for (const id of ["EXT-034", "H06", "G7"]) expect(accepts("agent/prog-e8", id)).toBe(true);
    for (const id of ["EXT-035", "G-0466"]) expect(accepts("agent/prog-e8", id)).toBe(false);
    expect(accepts("agent/prog-e7", "G7")).toBe(false);
    expect(accepts("agent/prog-e1", "TL-0001")).toBe(false);
    expect(accepts("agent/prog-a4", "G-0466")).toBe(true);
    expect(accepts("agent/prog-a4", "G-0470")).toBe(false);
    expect(accepts("agent/prog-l4", "G-0470")).toBe(true);
    expect(accepts("agent/prog-i2", "ART-0102")).toBe(true);
    expect(accepts("agent/prog-i2", "ART-0101")).toBe(false);
    for (const branch of [
      "agent/prog-e0",
      "agent/prog-e9",
      "agent/prog-e1-fix",
      "agent/prog-a5",
      "agent/publish-EXT-100",
      "research/prog-e1",
      "x/agent/prog-e1",
    ])
      expect(releaseBatch(branch), branch).toBeNull();
  });
  it("is not merged by the Task C workflow", () => {
    const file = { path: "data/events/EXT-100.json", status: "modified", blob: HEAD };
    expect(pathViolation("agent/prog-e1", [file])).not.toBeNull();
  });
});

const source = (id: string, publisher: string, url: string, extra: object = {}) =>
  Source.parse({
    id,
    type: "external_reference",
    title: { it: "Titolo sintetico" },
    publisher,
    files: [],
    urls: [url],
    cited_in: ["S90"],
    review: { status: "needs_review", notes: [] },
    provenance: [],
    ...extra,
  });
const URL_ = "https://institution.example/act";
const archive = source("S90", "OEM", "https://oem.example/", {
  type: "corpus_document",
  publisher: null,
  files: ["sources/incremental/Fonte_90.md"],
  urls: [],
  cited_in: [],
});
const primary = source("WEB-EXT-901", "Example Institution", URL_, {
  editorial_group: "example-institution",
});
const other = source("WEB-EXT-902", "Example Gazette", "https://gazette.example/news", {
  editorial_group: "example-gazette",
});
const sources = [archive, primary, other];

const pending = (id: string, extra: object = {}) =>
  Event.parse({
    id,
    record_type: "event",
    timeline_status: "pending_integration",
    date: { start: "2026-12-10", end: null, precision: "day" },
    title: { it: "Proposta di misure" },
    description: { it: "L'istituzione ha proposto misure." },
    category: null,
    themes: ["finance_sanctions"],
    geography: { it: "Unione europea" },
    places: [],
    evidence_note: { it: "E1 limitato alla proposta." },
    evidence_level: "E1",
    publisher: "Example Institution",
    url: URL_,
    sources: ["S90", "WEB-EXT-901", "WEB-EXT-902"],
    known_issues: [],
    review: { status: "needs_review", notes: ["Synthetic candidate."] },
    provenance: [],
    ...extra,
  });
const release = (e: Event, parts: Parts = {}): Event => ({
  ...e,
  timeline_status: "integrated",
  review: { ...e.review, status: "ai_verified", notes: [...e.review.notes, note(e.id, parts)] },
});
const eventFile = (e: Event) => ({
  path: `events/${e.id}.json`,
  collection: "events" as const,
  text: JSON.stringify(e),
});
const person = {
  id: "ZZPERSON",
  kind: "person",
  domain: "persons",
  name: { it: "Nome Cognomevero" },
  aliases: [],
  provenance: [],
};

describe("events", () => {
  const noPersons = personIndex({ entities: [], events: [], relationships: [] });
  const check = (
    before: Event[],
    after: Event[],
    {
      branch = "agent/prog-e1",
      examined = before,
      persons = noPersons,
      withheld = (_id: string): string[] => [],
      cited = sources,
    } = {},
  ) =>
    releaseFlags(
      branch,
      after.map((e) => `data/events/${e.id}.json`),
      before.map(eventFile),
      after.map(eventFile),
      cited,
      (sha, path) => {
        const found = examined.find((e) => path === `data/events/${e.id}.json`);
        return sha === HEAD && found ? JSON.stringify(found) : null;
      },
      { persons, withheld },
    );
  const [a, b] = [pending("EXT-100"), pending("EXT-101")];

  it("releases several events in one PR", () => {
    expect(check([a, b], [release(a), release(b)])).toEqual([]);
    expect(aiEventEligible(release(a), sources)).toBe(true);
  });
  it("counts one group once and does not count an unknown group", () => {
    const { editorial_group: _, ...unregistered } = other;
    const unknown = [archive, primary, unregistered as Source];
    const same = [archive, primary, { ...other, editorial_group: "example-institution" }];
    const messages = (cited: Source[]) =>
      check([a], [release(a)], { cited }).map((f) => [f.severity, f.message]);
    expect(messages(unknown)).toEqual([["error", GROUP_PROBLEMS.unknown]]);
    expect(messages(same)).toEqual([["error", GROUP_PROBLEMS.same]]);
    // An event already public stays public when a group is unknown.
    expect(aiEventEligible(release(a), unknown)).toBe(true);
    expect(aiEventEligible(release(a), same)).toBe(false);
  });
  it("reports every wrong record, and no waiver lowers it", () => {
    const flags = check([a, b], [{ ...release(a), evidence_level: "E2" }, release(b)]);
    expect(flags.map((f) => f.id)).toEqual(["EXT-100"]);
    expect(relaxFlags(flags)).toEqual(flags);
  });
  it.each([
    ["one provider", { proposer: "anthropic/claude-sonnet-5" }],
    ["a missing model", { proposer: "google/gemini" }],
    ["another record", { record: "EXT-101" }],
    ["a commit never examined", { reviewed_head: "c".repeat(40) }],
    ["a relationship lane", { lane: "A" }],
    ["a verification before the event", { date: "2026-12-09" }],
    ["contested risk", { risk: "contested" }],
  ] as [string, Parts][])("refuses %s", (_name, parts) => {
    expect(check([a], [release(a, parts)])).toHaveLength(1);
  });
  it("refuses a Task C note in a batch and a batch note on another branch", () => {
    const taskC = `AI-Event: Task C; reviewed_head=${HEAD}; date=${AT}; primary=WEB-EXT-901; crosscheck=WEB-EXT-902; risk=ordinary; basis=${"x".repeat(30)}; limits=${"x".repeat(20)}`;
    const old = {
      ...release(a),
      review: { ...release(a).review, notes: ["Synthetic candidate.", taskC] },
    };
    expect(check([a], [old])).toHaveLength(1);
    expect(check([a], [old], { branch: "agent/publish-EXT-100" })).toEqual([]);
    for (const branch of ["agent/publish-EXT-100", "agent/ingest-1", "agent/prog-e0"])
      expect(check([a], [release(a)], { branch }), branch).toHaveLength(1);
  });
  it("refuses a record off the list, a new one and one changed since the examination", () => {
    const early = pending("EXT-020");
    expect(check([early], [release(early)])).toHaveLength(1);
    expect(check([], [release(a)], { examined: [a] })).toHaveLength(1);
    expect(check([{ ...a, category: { it: "x" } }], [release(a)], { examined: [a] })).toHaveLength(
      1,
    );
  });
  it("refuses every other change and a record that is not a pending candidate", () => {
    const next = release(a);
    for (const over of [
      { title: { it: "Altro" } },
      { sources: ["S90"] },
      { date: { ...next.date, start: "2026-12-11" } },
      { review: { ...next.review, notes: next.review.notes.slice(1) } },
    ])
      expect(check([a], [{ ...next, ...over }]), JSON.stringify(over)).toHaveLength(1);
    const legacy = {
      ...a,
      review: { ...a.review, status: "imported_unreviewed" as const },
    };
    expect(check([legacy], [release(legacy)])).toHaveLength(1);
  });
  it("excludes natural persons, linked or named", () => {
    const link = { subject: "EXT-100", object: "ZZPERSON", events: [], id: "G-9000" };
    const linked = personIndex({
      entities: [person] as never,
      events: [a],
      relationships: [link] as never,
    });
    expect(messages(check([a], [release(a)], { persons: linked }))).toContain("natural person");
    const known = personIndex({ entities: [person] as never, events: [], relationships: [] });
    const named = pending("EXT-100", { description: { it: "Lo afferma Cognomevero." } });
    expect(messages(check([named], [release(named)], { persons: known }))).toContain(
      "natural person",
    );
    expect(check([a], [release(a)], { persons: known })).toEqual([]);
  });
  it("shows the reviewer the possible names of persons the graph does not know", () => {
    const named = pending("EXT-100", { description: { it: "Condannato Mostafa Esempio." } });
    const flags = check([named], [release(named)]);
    expect(flags.map((f) => f.severity)).toEqual(["attention"]);
    expect(messages(flags)).toContain("Mostafa Esempio");
  });
  it("refuses an event that would stay withheld", () => {
    const flags = check([a], [release(a)], { withheld: () => ["invalid_source"] });
    expect(messages(flags)).toContain("invalid_source");
  });
  it("keeps every requirement of the single-event route, and stricter sources", () => {
    const eligible = (over: object, list = sources) =>
      aiEventEligible(release(pending("EXT-100", over)), list);
    expect(eligible({})).toBe(true);
    expect(eligible({ evidence_level: "E3" })).toBe(false);
    expect(eligible({ date: { start: "2026-12", end: null, precision: "month" } })).toBe(false);
    expect(eligible({ evidence_note: null })).toBe(false);
    expect(eligible({ url: "https://institution.example/other" })).toBe(false);
    expect(eligible({ sources: ["S90", "WEB-EXT-901"] })).toBe(false);
    const issue = {
      code: "date_reflects_publication",
      note: { it: "Data." },
      reported_in: ["S90"],
    };
    expect(eligible({ known_issues: [issue] })).toBe(false);
    for (const second of [
      source("WEB-EXT-902", "Example Institution via Gazette", "https://gazette.example/news"),
      source("WEB-EXT-902", "Example Gazette", "https://news.institution.example/a"),
      { ...other, derived_from: ["WEB-EXT-901"] },
    ])
      expect(eligible({}, [archive, primary, second])).toBe(false);
  });
  it("opens EXT-001 to EXT-034 to batch notes only", () => {
    expect(aiEventEligible(release(pending("EXT-020")), sources)).toBe(true);
  });
  it("names both providers on the site, and none for a Task C note", () => {
    expect(releaseActors(release(a))).toEqual({
      it: "Proposta: Google (gemini-3-pro). Verifica: Anthropic (claude-opus-5-6).",
      en: "Proposed by Google (gemini-3-pro). Verified by Anthropic (claude-opus-5-6).",
    });
    expect(releaseActors(a)).toBeNull();
  });
});

describe("relationships", () => {
  const candidate = (id: string) =>
    Relationship.parse({
      id,
      subject: "ZZORG",
      predicate: "HA_PROPOSTO_MISURE_SU",
      object: "ZZSTATE",
      relation_class: "policy",
      evidence_level: "E1",
      evidence_status: "documented",
      events: [],
      valid_from: "2026-12-10",
      valid_to: null,
      primary_url: URL_,
      caveat: { it: "Proposta non ancora adottata." },
      sources: ["WEB-EXT-901", "WEB-EXT-902"],
      review: { status: "needs_review", notes: [] },
      provenance: [],
    });
  const file = (r: Relationship) => ({
    path: `relationships/${r.id}.json`,
    collection: "relationships" as const,
    text: JSON.stringify(r),
  });
  const verified = (r: Relationship, parts: Parts = {}): Relationship => ({
    ...r,
    review: { ...r.review, status: "ai_verified", notes: [note(r.id, parts)] },
  });
  const check = (branch: string, rs: Relationship[], edit = (r: Relationship) => verified(r)) =>
    relationshipReleaseFlags(
      branch,
      rs.map((r) => `data/relationships/${r.id}.json`),
      rs.map(file),
      rs.map((r) => file(edit(r))),
      sources,
      (_sha, path) => rs.map(file).find((f) => `data/${f.path}` === path)?.text ?? null,
      () => [],
    );
  const pilot = [candidate("G-0466"), candidate("G-0467")];

  it("releases a batch on its branch only", () => {
    expect(check("agent/prog-a4", pilot)).toEqual([]);
    expect(check("agent/prog-l1", pilot)).toEqual([]);
    expect(check("agent/prog-e1", pilot)).toHaveLength(2);
    expect(check("agent/publish-G-0466", pilot)).toHaveLength(2);
    expect(check("agent/publish-G-0466", pilot.slice(0, 1))).toEqual([]);
  });
  it("refuses a record off the list, one provider and a substantive change", () => {
    expect(check("agent/prog-a4", [candidate("G-0470")])).toHaveLength(1);
    const one = (r: Relationship) => verified(r, { proposer: "anthropic/claude-sonnet-5" });
    expect(check("agent/prog-a4", pilot, one)).toHaveLength(2);
    const edited = (r: Relationship) => ({ ...verified(r), valid_from: "2026-12-11" });
    expect(messages(check("agent/prog-a4", pilot, edited))).toContain("Substantive change");
  });
});

describe("articles", () => {
  const front = (id: string, status: string, notes: string[], body: string) => `---
id: ${id}
lang: it
fixture: false
title: Titolo
summary: Sommario
date: 2026-12-20
updated: null
generated_by:
  kind: ai
  tool: gemini-3-pro
  run_date: 2026-12-20
links:
  events: []
  entities: []
  relationships: []
  hypotheses: []
references:
  - source: WEB-EXT-901
    note: null
  - url: https://gazette.example/news
    title: News
    publisher: Example Gazette
    published: null
    accessed: 2026-12-20
  - url: https://www.institution.example/copy
    title: Copy
    publisher: Example Institution
    published: null
    accessed: 2026-12-20
review:
  status: ${status}
  notes: ${JSON.stringify(notes)}
---
${body}
`;
  const files = (
    status = "needs_review",
    notes: string[] = [],
    { id = "ART-0101", body = "## Corpo\n\nTesto.", en = "Text." } = {},
  ): ArticleFile[] => [
    { path: `content/articles/${id}.it.md`, text: front(id, status, notes, body) },
    {
      path: `content/articles/${id}.en.md`,
      text: `---
id: ${id}
lang: en
title: Title
summary: Summary
translation:
  status: machine
  source_hash: 0123456789abcdef
  target_hash: 0123456789abcdef
---
## Body

${en}
`,
    },
  ];
  const R = { primary: "R1", crosscheck: "R2" };
  const done = (parts: Parts = {}, options = {}) =>
    files("ai_verified", [note("ART-0101", { ...R, ...parts })], options);
  const check = (
    after: ArticleFile[],
    {
      branch = "agent/prog-i1",
      before = [] as ArticleFile[],
      examined = files(),
      withheld = [] as string[],
    } = {},
  ) =>
    articleReleaseFlags(
      branch,
      before,
      after,
      (sha, path) => (sha === HEAD ? (examined.find((f) => f.path === path)?.text ?? null) : null),
      () => withheld,
    );

  it("releases a new article identical to the examined draft", () => {
    expect(check(done())).toEqual([]);
    expect(check(done(), { before: files() })).toEqual([]);
    expect(diffArticles([], done()).filter((f) => f.severity === "error")).toEqual([]);
    expect(releasedArticles([], done())).toEqual(["ART-0101"]);
    expect(releasedArticles(done(), done())).toEqual([]);
    expect(releasedArticles([], files())).toEqual([]);
  });
  it.each([
    ["one provider", { proposer: "anthropic/claude-sonnet-5" }],
    ["a commit outside the branch", { reviewed_head: "c".repeat(40) }],
    ["an authority field", { authority: "Ministero" }],
  ] as [string, Parts][])("refuses %s", (_name, parts) => {
    expect(check(done(parts))).toHaveLength(1);
  });
  it("refuses a changed text, translation or earlier note", () => {
    expect(messages(check(done({}, { body: "## Corpo\n\nAltro." })))).toContain("differs");
    expect(messages(check(done({}, { en: "Other." })))).toContain("differs");
    expect(messages(check(done(), { examined: files("needs_review", ["Limit."]) }))).toContain(
      "differs",
    );
    expect(messages(check(done(), { examined: done() }))).toContain("needs_review draft");
    expect(messages(check(done(), { examined: files().slice(0, 1) }))).toContain("English");
  });
  it("refuses another article, another branch and a withheld link", () => {
    expect(check(done(), { branch: "agent/prog-i2" })).toHaveLength(1);
    expect(check(done(), { branch: "research/article-x" })).toHaveLength(1);
    expect(messages(check(done(), { withheld: ["links.events: EXT-100"] }))).toContain("EXT-100");
  });
  it("leaves the Task C route to its own branches", () => {
    const taskC = `AI-Verification: Task C; reviewed_head=${HEAD}; date=${AT}; basis=${"x".repeat(20)}`;
    expect(check(files("ai_verified", [taskC]), { branch: "research/article-x" })).toEqual([]);
    expect(check(files("ai_verified", [taskC]))).toHaveLength(1);
    const swapped = { branch: "research/article-x", before: files("ai_verified", [taskC]) };
    expect(check(done(), swapped)).toHaveLength(1);
  });
  it("needs two independent references", () => {
    const article = (parts: Parts) => ({
      id: "ART-0101",
      references: [
        { source: "WEB-EXT-901", note: null },
        ...[
          ["https://gazette.example/news", "Example Gazette"],
          ["https://www.institution.example/copy", "Example Institution"],
        ].map(([url = "", publisher = ""]) => ({
          url,
          publisher,
          title: "T",
          published: null,
          accessed: AT,
        })),
      ],
      review: { notes: [note("ART-0101", { ...R, ...parts })] },
    });
    const ok = (parts: Parts = {}) => aiArticleVerified(article(parts), sources);
    expect(ok()).toBe(true);
    expect(ok({ crosscheck: "R3" })).toBe(false);
    expect(ok({ crosscheck: "R4" })).toBe(false);
    expect(ok({ crosscheck: "R0" })).toBe(false);
    expect(ok({ crosscheck: "WEB-EXT-902" })).toBe(false);
  });
});
