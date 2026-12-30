import { beforeAll, describe, expect, it } from "vitest";
import type { Dataset, Entity, Hypothesis } from "../src/model/index.ts";
import { type DataFile, readDataFiles } from "../src/pipeline/load.ts";
import { recordReleaseCheck, recordReleaseFlags } from "../src/pipeline/record-release.ts";
import { serializeRecord } from "../src/pipeline/serialize.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { validatePublicationGateway } from "../src/security/gateway.ts";
import { publicationReport, publishedDataset } from "../src/site/publication.ts";

// Entities and hypotheses released by two AI providers, without a person.
const HEAD = "a".repeat(40);
const receipt = (id: string, primary: string, crosscheck: string, verifier: string) =>
  `AI-Release: record=${id}; proposer=anthropic/claude-opus-5-6; verifier=${verifier}; reviewed_head=${HEAD}; date=2026-12-30; primary=${primary}; crosscheck=${crosscheck}; risk=ordinary; basis=Both sources were reopened and support the record; limits=The question stays open and proves nothing`;
const GOOGLE = "google/gemini-4-neon-medium";

let data: Dataset;
let pair: [string, string];
beforeAll(() => {
  data = validateDataFiles(readDataFiles()).dataset;
  const known = data.sources.filter((s) =>
    ["Citizen Lab", "ProPublica"].includes(s.publisher ?? ""),
  );
  pair = [known[0]?.id ?? "", known.at(-1)?.id ?? ""];
});

const pendingEntity = (extra: Partial<Entity> = {}): Entity => ({
  id: "ZZBODY",
  kind: "institution",
  name: { it: "Agenzia di prova", en: "Test agency" },
  domain: "institutional",
  country: null,
  review: { status: "needs_review", notes: ["Created for a test."] },
  provenance: [],
  ...extra,
});
const pendingQuestion = (extra: Partial<Hypothesis> = {}): Hypothesis => ({
  id: "H98",
  subject: "HAL9001",
  object: "SPACEX",
  hypothesis_type: "PROVA",
  question: { it: "Da dove viene il denaro?" },
  current_limit: { it: "Nessuna fonte lo dice." },
  priority: "high",
  evidence_needed: { it: "Documenti bancari" },
  events: [],
  external_url: null,
  status: "open_unproven",
  sources: pair,
  review: { status: "needs_review", notes: [] },
  provenance: [],
  ...extra,
});
const release = <T extends Entity | Hypothesis>(r: T, verifier = GOOGLE): T => ({
  ...r,
  review: {
    ...r.review,
    status: "ai_verified",
    notes: [...r.review.notes, receipt(r.id, pair[0], pair[1], verifier)],
  },
});
const world = (entities: Entity[], hypotheses: Hypothesis[] = []): Dataset => ({
  ...data,
  entities: [...data.entities, ...entities],
  hypotheses: [...data.hypotheses, ...hypotheses],
});

describe("release of entities and hypotheses", () => {
  it("publishes a released entity together with the sources of its note", () => {
    const two: [string, string] = ["WEB-EXT-080", "WEB-EXT-480"];
    const entity = release(pendingEntity());
    entity.review.notes = [receipt(entity.id, ...two, GOOGLE)];
    const none = { events: [], relationships: [], hypotheses: [], exposures: [] };
    const { dataset } = publicationReport({ ...data, ...none, entities: [entity] });
    expect(dataset.entities.map((e) => e.id)).toEqual([entity.id]);
    expect(dataset.sources.map((s) => s.id)).toEqual(expect.arrayContaining(two));
    expect(publishedDataset(dataset)).toEqual(dataset);
  });

  it("publishes a question verified by two providers, and passes the gateway", () => {
    const question = release(pendingQuestion());
    const set = world([], [question]);
    expect(recordReleaseCheck(set)(question)).toEqual([]);
    const report = publicationReport(set);
    expect(report.dataset.hypotheses.map((h) => h.id)).toContain("H98");
    expect(validatePublicationGateway(set).checks.visibility_enforced).toBe(true);
  });
  it("needs two known editorial groups for an entity", () => {
    const entity = release(pendingEntity());
    const check = recordReleaseCheck(world([entity]));
    const known = data.sources.filter((s) => s.publisher !== null);
    const primary = known[0];
    if (!primary) throw new Error("no source");
    expect(check({ ...entity, review: { ...entity.review, notes: [] } }).join()).toContain("note");
    const same = receipt(entity.id, primary.id, primary.id, GOOGLE);
    expect(check({ ...entity, review: { ...entity.review, notes: [same] } }).join()).toContain(
      "note",
    );
  });
  it("refuses one provider, natural persons and an unsupported promotion", () => {
    const check = recordReleaseCheck(data);
    const refused = [
      release(pendingQuestion(), "anthropic/claude-sonnet-5-6"),
      release(pendingQuestion({ subject: "MED" })),
      release(pendingQuestion({ question: { it: "Che cosa ha pagato Nathan Gill?" } })),
      release(pendingQuestion({ sources: [pair[0]] })),
      release(pendingQuestion({ status: "promoted" })),
      release(pendingEntity({ kind: "person" })),
      release(pendingEntity({ name: { it: "Nathan Gill" } })),
      pendingQuestion(),
    ];
    const people = refused.filter((r): r is Entity => "kind" in r);
    for (const r of refused)
      expect(
        ("kind" in r ? recordReleaseCheck(world(people)) : check)(r).length,
        JSON.stringify(r).slice(0, 200),
      ).toBeGreaterThan(0);
  });
});

describe("transition", () => {
  const file = (r: Hypothesis): DataFile => ({
    collection: "hypotheses",
    path: `hypotheses/${r.id}.json`,
    text: serializeRecord(r),
  });
  const flags = (was: Hypothesis | null, is: Hypothesis, branch = "agent/prog-e8", held = []) =>
    recordReleaseFlags(
      branch,
      was ? [file(was)] : [],
      [file(is)],
      data.sources,
      () => (was ? file(was).text : null),
      () => held,
    );

  it("accepts the note alone, on the branch that lists the record", () => {
    const old = pendingQuestion();
    expect(flags(old, release(old))).toEqual([]);
    expect(flags(old, release(old), "agent/x")).toHaveLength(1);
    expect(flags(null, release(old))).toHaveLength(1);
    expect(flags(old, { ...release(old), priority: "low" })).toHaveLength(1);
    expect(flags(old, release(old), undefined, ["withheld_endpoint"] as never)).toHaveLength(1);
  });
  it("freezes a released record until it is withdrawn", () => {
    const old = release(pendingQuestion());
    expect(flags(old, { ...old, priority: "low" })).toHaveLength(1);
    expect(flags(old, pendingQuestion({ priority: "low" }))).toEqual([]);
  });
});
