import { beforeAll, describe, expect, it } from "vitest";
import { MCP_TOOLS } from "../packages/mcp/src/tools.ts";
import type { InferenceRegistry } from "../src/editorial/inferences.ts";
import { activePairKeys, validateInferenceRegistry } from "../src/editorial/inferences.ts";
import {
  type Dataset,
  Entity,
  Event,
  type Hypothesis,
  Relationship,
  releaseNote,
  Source,
} from "../src/model/index.ts";
import { readsAsPersonName } from "../src/persons/signals.ts";
import { pathViolation } from "../src/pipeline/auto-merge.ts";
import { relaxFlags } from "../src/pipeline/diff.ts";
import { GROUP_PROBLEMS } from "../src/pipeline/event-release.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import {
  relationshipReleaseCheck,
  relationshipReleaseFlags,
} from "../src/pipeline/relationship-release.ts";
import { serializeRecord } from "../src/pipeline/serialize.ts";
import { localizedTexts, sourceHash, targetHash } from "../src/pipeline/translations.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { createQueryEngine } from "../src/query/index.ts";
import { validatePublicationGateway } from "../src/security/gateway.ts";
import { collectionCsvs, pageRelationshipsCsv } from "../src/site/csv.ts";
import { exportFiles } from "../src/site/exports.ts";
import { REVIEW_STATUS_LABELS } from "../src/site/format.ts";
import { recordMarkdown } from "../src/site/markdown.ts";
import { publicationReport } from "../src/site/publication.ts";
import { buildReadModel, evidenceGraph } from "../src/site/read-model.ts";

const HEAD = "a".repeat(40);
const LABEL = REVIEW_STATUS_LABELS.ai_verified;
const review = (status: string, notes: string[] = []) => ({ status, notes });

type NoteParts = Partial<{
  lane: string;
  record: string;
  proposer: string;
  verifier: string;
  date: string;
  primary: string;
  crosscheck: string;
  authority: string | null;
  basis: string;
  limits: string;
}>;
const receipt = (parts: NoteParts = {}) => {
  const p = {
    lane: "A",
    record: "G-9001",
    proposer: "openai/gpt-5.2",
    verifier: "anthropic/claude-opus-5-6",
    date: "2026-12-20",
    primary: "WEB-EXT-901",
    crosscheck: "WEB-EXT-902",
    authority: null,
    basis: "The act published by the institution states the measure",
    limits: "No evidence of later implementation",
    ...parts,
  };
  const authority = p.authority ? `authority=${p.authority}; ` : "";
  return `AI-Release: lane=${p.lane}; record=${p.record}; proposer=${p.proposer}; verifier=${p.verifier}; reviewed_head=${HEAD}; date=${p.date}; primary=${p.primary}; crosscheck=${p.crosscheck}; ${authority}risk=ordinary; basis=${p.basis}; limits=${p.limits}`;
};

const URL_ = "https://institution.example/act";
const candidate = Relationship.parse({
  id: "G-9001",
  subject: "ZZORG",
  predicate: "HA_PROPOSTO_MISURE_SU",
  object: "ZZSTATE",
  relation_class: "policy",
  evidence_level: "E1",
  evidence_status: "documented",
  events: ["EXT-901"],
  valid_from: "2026-12-10",
  valid_to: null,
  primary_url: URL_,
  caveat: { it: "Proposta dell'istituzione, non ancora adottata." },
  sources: ["WEB-EXT-901", "WEB-EXT-902"],
  review: review("needs_review", ["Synthetic candidate."]),
  provenance: [],
});
const source = (id: string, publisher: string | null, url: string, extra: object = {}) =>
  Source.parse({
    id,
    type: "external_reference",
    title: { it: "Titolo sintetico" },
    publisher,
    files: [],
    urls: [url],
    cited_in: [],
    review: review("needs_review"),
    provenance: [],
    ...extra,
  });
const primary = source("WEB-EXT-901", "Example Institution", URL_);
const other = source("WEB-EXT-902", "Example Gazette", "https://gazette.example/news");
const entity = (id: string, kind: string, name: string, extra: object = {}) =>
  Entity.parse({
    id,
    kind,
    name: { it: name },
    domain: "institutional",
    country: null,
    review: review("reviewed"),
    provenance: [],
    ...extra,
  });
const event = Event.parse({
  id: "EXT-901",
  record_type: "event",
  timeline_status: "integrated",
  date: { start: "2026-12-10", end: null, precision: "day" },
  title: { it: "Proposta di misure" },
  description: { it: "L'istituzione ha proposto misure." },
  category: null,
  themes: ["finance_sanctions"],
  geography: { it: "Unione europea" },
  places: [],
  evidence_note: null,
  evidence_level: "E1",
  publisher: null,
  url: null,
  sources: ["WEB-EXT-901"],
  known_issues: [],
  review: review("reviewed"),
  provenance: [],
});
const institution = entity("ZZORG", "institution", "Istituzione di esempio");
const state = entity("ZZSTATE", "state", "Paese di esempio");

const release = (r: Relationship = candidate, parts: NoteParts = {}): Relationship => ({
  ...r,
  review: {
    ...r.review,
    status: "ai_verified",
    notes: [...r.review.notes, receipt({ record: r.id, ...parts })],
  },
});
const world = (over: Partial<Dataset> = {}): Dataset => ({
  events: [event],
  entities: [institution, state],
  relationships: [release()],
  hypotheses: [],
  sources: [primary, other],
  exposures: [],
  ...over,
});
/** Problems of the first relationship of a dataset. */
const problems = (dataset: Dataset) => {
  const [first] = dataset.relationships;
  if (!first) throw new Error("empty");
  return relationshipReleaseCheck(dataset)(first);
};
const reasons = (dataset: Dataset, suspended: string[] = []) =>
  publicationReport(dataset, new Map(), new Set(suspended)).withheld.find((w) => w.id === "G-9001")
    ?.reasons ?? [];
/** The change must stop the release, both as a problem and at the gate. */
const refused = (dataset: Dataset, problem: string) => {
  expect(problems(dataset)).toContain(problem);
  expect(reasons(dataset).length).toBeGreaterThan(0);
};
const withRelation = (over: Partial<Relationship>, parts: NoteParts = {}) =>
  world({ relationships: [release({ ...candidate, ...over }, parts)] });

describe("release note", () => {
  const parse = (...notes: string[]) =>
    releaseNote({ ...candidate, review: review("ai_verified", notes) as never });

  it("names provider and model of proposer and verifier", () => {
    expect(parse("Other note", receipt())).toEqual({
      lane: "A",
      proposer: { provider: "openai", model: "gpt-5.2" },
      verifier: { provider: "anthropic", model: "claude-opus-5-6" },
      head: HEAD,
      date: "2026-12-20",
      primary: "WEB-EXT-901",
      crosscheck: "WEB-EXT-902",
      authority: null,
    });
    expect(parse(receipt({ verifier: "google/gemini-3-pro" }))).not.toBeNull();
    expect(parse(receipt({ proposer: "openai/o3" }))).not.toBeNull();
  });
  it.each([
    [
      "one provider, two models",
      { proposer: "anthropic/claude-sonnet-5", verifier: "anthropic/claude-opus-5-6" },
    ],
    ["provider in another case", { proposer: "Anthropic/claude-sonnet-5" }],
    ["provider with a space", { proposer: "anthropic /claude-sonnet-5" }],
    ["alias of a provider", { proposer: "claude/claude-sonnet-5" }],
    ["unknown provider", { proposer: "acme/model-1" }],
    ["inherited object key as provider", { proposer: "constructor/model-1" }],
    ["model of the verifier's provider under another name", { proposer: "openai/claude-sonnet-5" }],
    ["model not named", { proposer: "openai/gpt" }],
    ["missing model", { proposer: "openai/" }],
    ["another record", { record: "G-9002" }],
    ["same source twice", { crosscheck: "WEB-EXT-901" }],
    ["impossible date", { date: "2026-02-30" }],
    ["future date", { date: "2999-01-01" }],
    ["thin basis", { basis: "Checked." }],
    ["basis of blanks", { basis: `x${" ".repeat(40)}` }],
    ["thin limits", { limits: "None" }],
    ["unknown lane", { lane: "C" }],
  ] as [string, NoteParts][])("refuses %s", (_name, parts) => {
    expect(parse(receipt(parts))).toBeNull();
  });
  it("refuses a missing, repeated or decorated note", () => {
    expect(parse()).toBeNull();
    expect(parse(receipt(), receipt())).toBeNull();
    expect(parse(receipt(), "ai relationship: second attempt")).toBeNull();
    expect(parse(` ${receipt()}`)).toBeNull();
    expect(parse(`${receipt()}\nextra`)).toBeNull();
    // The note of the protocol draft named no provider.
    expect(
      parse(
        `AI-Relationship: Task C; lane=A; reviewed_head=${HEAD}; date=2026-12-20; primary=WEB-EXT-901; crosscheck=WEB-EXT-902; basis=${"x".repeat(30)}; limits=${"x".repeat(20)}`,
      ),
    ).toBeNull();
  });
});

describe("lane A eligibility", () => {
  it("publishes a complete relationship", () => {
    expect(problems(world())).toEqual([]);
    expect(reasons(world())).toEqual([]);
    expect(validatePublicationGateway(world()).passed).toBe(true);
  });
  it("needs the status and the note together", () => {
    expect(reasons(world({ relationships: [candidate] }))).toEqual(["needs_review"]);
    refused(
      world({ relationships: [{ ...candidate, review: review("ai_verified") as never }] }),
      "note",
    );
  });
  it.each([
    ["E3", { evidence_level: "E3", evidence_status: "corroborated" }, "evidence"],
    ["E4", { evidence_level: "E4", evidence_status: "allegation" }, "evidence"],
    ["incoherent status", { evidence_status: "institutional_attribution" }, "evidence"],
    ["missing valid_from", { valid_from: null }, "valid_from"],
    ["valid_from after the verification", { valid_from: "2026-12-21" }, "valid_from"],
    ["missing caveat", { caveat: null }, "caveat"],
    ["blank caveat", { caveat: { it: "  " } }, "caveat"],
    ["missing primary URL", { primary_url: null }, "primary"],
    ["unregistered primary URL", { primary_url: "https://institution.example/other" }, "primary"],
    ["single source", { sources: ["WEB-EXT-901"] }, "crosscheck"],
    ["uncited primary", { sources: ["WEB-EXT-902"] }, "primary"],
  ] as [string, Partial<Relationship>, string][])("refuses %s", (_name, over, problem) => {
    refused(withRelation(over), problem);
  });
  it("requires an E2 to name its authority in the caveat", () => {
    const e2: Partial<Relationship> = {
      evidence_level: "E2",
      evidence_status: "institutional_attribution",
      caveat: { it: "Attribuzione del Ministero di esempio, non un accertamento." },
    };
    expect(problems(withRelation(e2, { authority: "Ministero di esempio" }))).toEqual([]);
    refused(withRelation(e2), "authority");
    refused(withRelation(e2, { authority: "Altra autorità" }), "authority");
    refused(withRelation({}, { authority: "istituzione" }), "authority");
  });
  it.each([
    ["the same publisher", other.id, "Example Institution", "https://gazette.example/news", {}],
    [
      "another spelling of the publisher",
      other.id,
      "ÉXAMPLE  institution",
      "https://gazette.example/news",
      {},
    ],
    [
      "a copy distributed by others",
      other.id,
      "Example Institution via Gazette",
      "https://gazette.example/news",
      {},
    ],
    ["no publisher", other.id, null, "https://gazette.example/news", {}],
    ["the same site", other.id, "Example Gazette", "https://www.institution.example/news", {}],
    [
      "a section of the same site",
      other.id,
      "Example Gazette",
      "https://news.institution.example/a",
      {},
    ],
    [
      "a copy of the primary",
      other.id,
      "Example Gazette",
      "https://gazette.example/news",
      { derived_from: ["WEB-EXT-901"] },
    ],
  ] as [string, string, string | null, string, object][])(
    "does not count %s as a second source",
    (_name, id, publisher, url, extra) => {
      refused(world({ sources: [primary, source(id, publisher, url, extra)] }), "crosscheck");
    },
  );
  it("counts two outlets of one editorial group once", () => {
    const group = (a: string, b: string) =>
      world({
        sources: [
          { ...primary, editorial_group: a },
          { ...other, editorial_group: b },
        ],
      });
    refused(group("example-group", "example-group"), "crosscheck");
    expect(problems(group("example-group", "other-group"))).toEqual([]);
  });
  it("accepts needs_review source metadata, never an invalid source", () => {
    const imported = { ...other, review: { ...other.review, status: "imported_unreviewed" } };
    expect(reasons(world({ sources: [primary, imported as Source] }))).toContain("invalid_source");
  });
  it("refuses an arc that joins two documented steps (lane C)", () => {
    const middle = entity("ZZMID", "organization", "Organizzazione di esempio");
    const step = (id: string, subject: string, object: string, sources: string[]) =>
      Relationship.parse({ ...candidate, id, subject, object, events: [], sources });
    const joined = (first: string[], second: string[]) =>
      world({
        entities: [institution, state, middle],
        relationships: [
          release(),
          step("G-9002", "ZZORG", "ZZMID", first),
          step("G-9003", "ZZSTATE", "ZZMID", second),
        ],
      });
    refused(joined(["WEB-EXT-901"], ["WEB-EXT-902"]), "deduced");
    refused(joined(["WEB-EXT-901", "WEB-EXT-902"], ["S03"]), "deduced");
    expect(problems(joined(["WEB-EXT-901"], ["S03"]))).toEqual([]);
  });
  it("excludes known issues, open hypotheses and baseline records", () => {
    const issue = { code: "conflicting_statement", note: { it: "Contestato." } };
    refused(world({ events: [{ ...event, known_issues: [issue] as never }] }), "known_issues");
    const hypothesis = {
      id: "H90",
      subject: "ZZSTATE",
      object: "ZZORG",
      sources: [],
      events: [],
      review: review("needs_review"),
      provenance: [],
    } as unknown as Hypothesis;
    refused(world({ hypotheses: [hypothesis] }), "hypothesis");
    refused(
      withRelation({ provenance: [{ file: "sources/original/x.csv" }] as never }),
      "provenance",
    );
  });
  it("needs public endpoints and events, and respects suspensions", () => {
    const pending = { ...institution, review: { ...institution.review, status: "needs_review" } };
    expect(reasons(world({ entities: [pending as Entity, state] }))).toEqual(["withheld_endpoint"]);
    const waiting = { ...event, timeline_status: "pending_integration" } as Event;
    expect(reasons(world({ events: [waiting] }))).toEqual(["withheld_event"]);
    for (const id of ["G-9001", "WEB-EXT-902", "ZZORG", "EXT-901"])
      expect(reasons(world(), [id]).length, id).toBeGreaterThan(0);
  });
  it("never publishes an entity by AI verification", () => {
    const verified = { ...institution, review: review("ai_verified", [receipt()]) } as Entity;
    const report = publicationReport(world({ entities: [verified, state] }), new Map(), new Set());
    expect(report.withheld.find((w) => w.id === "ZZORG")?.reasons).toEqual([
      "ai_release_unavailable",
    ]);
    expect(report.withheld.find((w) => w.id === "G-9001")?.reasons).toEqual(["withheld_endpoint"]);
  });
});

describe("lane B is closed", () => {
  const person = entity("ZZPERSON", "person", "Mario Rossi", { domain: "persons" });
  const closed = (dataset: Dataset) => {
    refused(dataset, "person");
    expect(reasons(dataset)).toContain("person_lane_closed");
  };
  it("refuses a person as subject or object, in either lane", () => {
    for (const lane of ["A", "B"])
      for (const over of [{ subject: "ZZPERSON" }, { object: "ZZPERSON" }])
        closed({ ...withRelation(over, { lane }), entities: [institution, state, person] });
  });
  it("refuses lane B even without a person", () => {
    closed(withRelation({}, { lane: "B" }));
  });
  it.each([
    "Mario Rossi",
    "ROSSI Mario",
    "MARIO ROSSI",
    "mario rossi",
    "Rossi, Mario",
    "Mario Rossi (direttore di banca)",
    "Dr. Mario Rossi",
    "Evgeny V. Example",
    "Ursula von der Example",
    "Jean-Luc O'Example",
    "Иван Петров",
  ])("stops %s mislabelled as an organization", (name) => {
    expect(readsAsPersonName(name)).toBe(true);
    const mislabelled = entity("ZZORG", "organization", name);
    closed(world({ entities: [mislabelled, state] }));
  });
  it("stops a personal name kept only in an alias, in English or in the domain", () => {
    const alias = { name: "Mario Rossi", type: "alias" };
    for (const extra of [
      { name: { it: "Istituzione di esempio", en: "Mario Rossi" } },
      { domain: "persons" },
      { aliases: [{ ...alias }] },
    ])
      closed(world({ entities: [{ ...institution, ...extra } as Entity, state] }));
  });
  it("does not take institutions for persons", () => {
    for (const name of [
      "Example Trading Company",
      "Banca Centrale",
      "Helsinki District Court",
      "Associated Press",
      "BBT SE",
      "Istituzione di esempio",
    ])
      expect(readsAsPersonName(name), name).toBe(false);
  });
  it("refuses a link through an event tied to a person, even by a withheld relationship", () => {
    const link = Relationship.parse({
      ...candidate,
      id: "G-9002",
      subject: "ZZPERSON",
      object: "EXT-901",
      events: [],
    });
    const entities = [institution, state, person];
    closed(world({ entities, relationships: [release(), link] }));
    const direct = release({ ...candidate, object: "EXT-901", events: [] });
    closed(world({ entities, relationships: [direct, link] }));
  });
  it("refuses a person named in the caveat or in the event title, or carried as a claim", () => {
    const entities = [institution, state, person];
    closed({ ...withRelation({ caveat: { it: "Riguarda anche Mario Rossi." } }), entities });
    closed({ ...withRelation({ caveat: { it: "Riguarda anche Rossi." } }), entities });
    closed(world({ entities, events: [{ ...event, title: { it: "Accuse a Mario Rossi" } }] }));
    closed(withRelation({ person_claims: [{ link_origin: "graph_inference" }] as never }));
  });
});

describe("transition", () => {
  const path = "relationships/G-9001.json";
  const branch = "agent/publish-G-9001";
  const file = (r: object, p = path, collection = "relationships") => ({
    path: p,
    collection: collection as "relationships",
    text: JSON.stringify(r),
  });
  const flags = (
    before: Relationship | null,
    after: Relationship | null,
    o: {
      branch?: string;
      touched?: string[];
      blob?: string | null;
      withheld?: string[];
      sources?: Source[];
    } = {},
  ) =>
    relationshipReleaseFlags(
      o.branch ?? branch,
      o.touched ?? [`data/${path}`],
      before ? [file(before)] : [],
      [
        ...(after ? [file(after)] : []),
        ...(o.sources ?? grouped).map((s) => file(s, `sources/${s.id}.json`, "sources")),
      ],
      () => (o.blob === undefined ? (before ? file(before).text : null) : o.blob),
      () => o.withheld ?? [],
    );
  const released = release();
  const grouped = [
    { ...primary, editorial_group: "example-institution" },
    { ...other, editorial_group: "example-gazette" },
  ];

  it("refuses a new release when a group is unknown or shared", () => {
    const message = (sources: Source[]) =>
      flags(candidate, released, { sources }).map((f) => [f.severity, f.waivable, f.message]);
    expect(message([primary, other])).toEqual([["error", false, GROUP_PROBLEMS.unknown]]);
    expect(message(grouped.map((s) => ({ ...s, editorial_group: "one-group" })))).toEqual([
      ["error", false, GROUP_PROBLEMS.same],
    ]);
    // Already public: an unknown group does not withdraw it.
    expect(problems(world())).toEqual([]);
  });
  it("accepts only status and note, on a dedicated branch, from the reviewed text", () => {
    expect(flags(candidate, released)).toEqual([]);
    for (const refusedFlags of [
      flags(candidate, released, { branch: "agent/ingest-fonte-40" }),
      flags(candidate, released, { branch: "agent/publish-G-9002" }),
      flags(candidate, released, { branch: "agent/publish-G-9001-again" }),
      flags(candidate, released, { touched: [`data/${path}`, "README.md"] }),
      flags(candidate, released, { blob: "another version" }),
      flags(candidate, released, { blob: null }),
      flags(null, released),
      flags(candidate, { ...released, valid_from: "2026-12-11" }),
      flags(candidate, { ...released, sources: [...released.sources, "S03"] }),
      flags(candidate, release({ ...candidate, review: { ...candidate.review, notes: [] } })),
      flags(candidate, released, { withheld: ["withheld_endpoint"] }),
    ]) {
      expect(refusedFlags).toHaveLength(1);
      expect(relaxFlags(refusedFlags)[0]?.severity).toBe("error");
    }
  });
  it("never withdraws a public record by moving it to ai_verified", () => {
    for (const status of ["imported_unreviewed", "reviewed"] as const) {
      const old = { ...candidate, review: { ...candidate.review, status } };
      expect(flags(old, release(old))[0]?.message).toContain("pending candidates");
    }
  });
  it("freezes a released relationship, except for a first machine translation", () => {
    const english = structuredClone(released);
    for (const text of localizedTexts(english)) text.en = `EN ${text.it}`;
    english.review.translations = {
      en: { status: "machine", source_hash: sourceHash(english), target_hash: targetHash(english) },
    };
    const o = { branch: "agent/x" };
    expect(flags(released, english, o)).toEqual([]);
    expect(flags(released, null, o)).toHaveLength(1);
    expect(flags(released, candidate, o)).toHaveLength(1);
    expect(flags(released, { ...english, valid_to: "2026-12-12" }, o)).toHaveLength(1);
    expect(flags(english, released, o)).toHaveLength(1);
  });
  it("refuses an ai_verified entity and an empty release branch", () => {
    const verified = { ...institution, review: review("ai_verified") };
    const entityFlags = relationshipReleaseFlags(
      "agent/x",
      [],
      [],
      [file(verified, "entities/ZZORG.json", "entities")],
      () => null,
      () => [],
    );
    expect(entityFlags).toHaveLength(1);
    expect(flags(null, null, { touched: ["README.md"] })).toHaveLength(1);
    expect(flags(null, null, { touched: ["README.md"], branch: "agent/x" })).toEqual([]);
  });
  it("lets auto-merge take one modified relationship file only", () => {
    const item = { path: `data/${path}`, status: "modified", blob: HEAD };
    expect(pathViolation(branch, [item])).toBeNull();
    for (const files of [
      [],
      [item, item],
      [{ ...item, status: "added" }],
      [{ ...item, status: "removed" }],
      [{ ...item, path: "data/relationships/G-9002.json" }],
      [{ ...item, path: "data/entities/G-9001.json" }],
    ])
      expect(pathViolation(branch, files)).not.toBeNull();
    expect(pathViolation(`${branch}-x`, [item])).not.toBeNull();
    expect(pathViolation("agent/publish-ART-0001", [item])).not.toBeNull();
  });
});

describe("in the real corpus", () => {
  let canonical: Dataset;
  let edited: Dataset;
  /** EU and Ukraine are public states or institutions of the baseline. */
  const real = release({ ...candidate, subject: "EU", object: "UA", events: [] });

  beforeAll(() => {
    canonical = validateDataFiles(readDataFiles()).dataset;
    edited = {
      ...canonical,
      relationships: [...canonical.relationships, real],
      sources: [...canonical.sources, primary, other],
    };
  });

  it("carries the same label on site data, exports and MCP", () => {
    const report = publicationReport(edited);
    const before = publicationReport(canonical);
    expect(report.dataset.relationships.length).toBe(before.dataset.relationships.length + 1);
    expect(report.dataset.entities.length).toBe(before.dataset.entities.length);
    const model = buildReadModel(report.dataset);
    expect(evidenceGraph(model).edges.find((e) => e.id === real.id)?.review_status).toBe(
      "ai_verified",
    );

    const files = new Map(exportFiles(report).map((f) => [f.path, f.text]));
    expect(files.get("relationships.json")).toContain(real.id);
    expect(files.get("vocabulary.json")).toContain(LABEL.it);
    const line = recordMarkdown("entities", "UA", model)
      ?.split("\n")
      .find((l) => l.includes(real.id));
    expect(line).toContain(LABEL.en);
    for (const csv of [
      collectionCsvs(report.dataset).find((f) => f.path.endsWith("relationships.csv"))?.text ?? "",
      pageRelationshipsCsv([real], "it", { name: String, url: String, restricted: () => false }),
    ])
      expect(csv.split("\n").find((l) => l.includes(real.id))).toContain("ai_verified");

    const engine = createQueryEngine({ dataset: edited, now: "2026-12-29T00:00:00Z" });
    const calls: [string, object][] = [
      ["search_records", { query: real.id }],
      ["get_entity", { id: "UA" }],
      ["get_relations", { node_id: "UA", limit: 50 }],
      ["get_evidence", { id: real.id }],
      ["get_evidence", { id: "UA", depth: "full" }],
      ["find_paths", { from: "EU", to: "UA", max_steps: 1, max_paths: 10 }],
    ];
    for (const [name, args] of calls) {
      const result = MCP_TOOLS.find((t) => t.name === name)?.execute(engine, args as never) as {
        data: unknown;
        caveats: { code: string; text: string; record_id?: string }[];
      };
      expect(JSON.stringify(result.data), name).toContain('"review_status":"ai_verified"');
      const notice = result.caveats.find(
        (c) => c.code === "ai_verified" && c.record_id === real.id,
      );
      expect(notice, name).toBeDefined();
      expect(notice?.text, name).toContain(LABEL.it);
      expect(notice?.text, name).toContain(LABEL.en);
    }
  });

  it("makes validation fail on an ineligible release", () => {
    const messages = (r: Relationship, severity = "error") =>
      validateDataFiles([
        ...readDataFiles(),
        {
          path: `relationships/${r.id}.json`,
          collection: "relationships",
          text: serializeRecord(r),
        },
        ...[primary, other].map((s) => ({
          path: `sources/${s.id}.json`,
          collection: "sources" as const,
          text: serializeRecord(s),
        })),
      ])
        .issues.filter((i) => i.severity === severity && i.file.includes(r.id))
        .map((i) => i.message);
    expect(messages(real)).toEqual([]);
    expect(messages({ ...real, valid_from: null }).join()).toContain("valid_from");
    // What another record may cause later withdraws the arc without blocking that record.
    const person = { ...real, subject: "HAYI" };
    expect(messages(person)).toEqual([]);
    expect(messages(person, "warning").join()).toContain("lane B is closed");
  });

  it("does not turn a path of the graph into a relationship (lane C)", () => {
    // Two documented steps through a common node, joined into a direct arc that
    // reuses the sources of the steps and an otherwise perfect note.
    const engine = createQueryEngine({ dataset: canonical, now: "2026-12-29T00:00:00Z" });
    const pairs = [
      ["EU", "RU"],
      ["RU", "NATO"],
      ["CN", "EU"],
      ["IR", "GB"],
    ] as const;
    let tried = 0;
    for (const [from, to] of pairs) {
      const { paths } = engine.findPaths({ from, to, max_steps: 2, max_paths: 10 }).data;
      for (const { steps } of paths.filter((p) => p.steps.length === 2)) {
        const sources = [...new Set(steps.flatMap((s) => s.sources.map((x) => x.id)))];
        for (const { primary_url } of steps) {
          const cited = canonical.sources.find(
            (s) => primary_url !== null && sources.includes(s.id) && s.urls.includes(primary_url),
          );
          for (const crosscheck of sources) {
            const joined = release(
              { ...candidate, subject: from, object: to, events: [], sources, primary_url },
              { primary: cited?.id ?? "S01", crosscheck },
            );
            const dataset = { ...canonical, relationships: [...canonical.relationships, joined] };
            expect(relationshipReleaseCheck(dataset)(joined), `${from} ${to}`).not.toEqual([]);
            tried++;
          }
        }
      }
    }
    expect(tried).toBeGreaterThan(0);
  });

  it("blocks a release on a pair with a proposed forbidden inference", () => {
    const registry = {
      forbidden_inferences: [
        {
          id: "FI-900",
          pairs: [["EU", "UA"]],
          hypotheses: [],
          declared_by: { kind: "source", source: "WEB-EXT-901", record: null },
          state: "proposta",
          lifted: null,
          reviewer: null,
        },
      ],
      caveat_classifications: [],
    } as unknown as InferenceRegistry;
    expect(activePairKeys(registry).size).toBe(1);
    const errors = (r: Relationship) =>
      validateInferenceRegistry(registry, { ...edited, relationships: [r] }).filter(
        (i) => i.severity === "error" && i.message.includes(r.id),
      );
    expect(errors(real)).toHaveLength(1);
    expect(errors({ ...real, review: candidate.review })).toHaveLength(0);
  });

  it("publishes nothing with the data of today", () => {
    expect(canonical.entities.filter((e) => e.review.status === "ai_verified")).toEqual([]);
    for (const r of canonical.relationships.filter((x) => x.review.status === "ai_verified"))
      expect(relationshipReleaseCheck(canonical)(r), r.id).toEqual([]);
  });
});
