import { beforeAll, describe, expect, it } from "vitest";
import { MCP_TOOLS } from "../packages/mcp/src/tools.ts";
import { mapM5ToEvidentiaryVerification } from "../src/claims/migration.ts";
import {
  COLLECTION_NAMES,
  type Dataset,
  Entity,
  Hypothesis,
  Relationship,
  Source,
} from "../src/model/index.ts";
import { diffData } from "../src/pipeline/diff.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { createQueryEngine } from "../src/query/index.ts";
import { checkBoundary, classifyRecord } from "../src/security/boundary.ts";
import { validatePublicationGateway } from "../src/security/gateway.ts";
import { canonicalCounts } from "../src/site/counts.ts";
import { exportFiles } from "../src/site/exports.ts";
import type { DataCommit } from "../src/site/history.ts";
import { projectLaboratory } from "../src/site/laboratory.ts";
import { type MarkdownCollection, recordMarkdown } from "../src/site/markdown.ts";
import { relatedIndex } from "../src/site/packages.ts";
import { type PublicationReport, publicationReport } from "../src/site/publication.ts";
import {
  atlasRows,
  buildReadModel,
  evidenceGraph,
  isParticipation,
  type ReadModel,
} from "../src/site/read-model.ts";
import { recordLastmods } from "../src/site/sitemap.ts";
import { buildCyberStixBundle, buildSituationRoom } from "../src/site/stix.ts";
import { leakedIds, leakedInCsv, withheldIdSet } from "../src/site/surface.ts";

/**
 * `ai_verified` is a valid status of entities and relationships, but entities
 * have no release protocol and a relationship is public only under its own
 * (relationship-release.test.ts), which excludes baseline records and this
 * note without providers. Every surface must behave as if these records were
 * still pending. The targets are public today, complete and with original
 * provenance, so that nothing but the status can explain why they disappear.
 */
const NOTE =
  "AI-Relationship: Task C; lane=A; reviewed_head=0123456789abcdef0123456789abcdef01234567; date=2026-12-29; primary=WEB-EXT-005; crosscheck=WEB-EXT-006; basis=Synthetic note of a complete and correctly formed receipt; limits=Synthetic limits for the test";
const COMMIT = {
  commit: "0123456789abcdef0123456789abcdef01234567",
  commit_date: "2026-12-29T00:00:00Z",
};

let before: PublicationReport;
let canonical: Dataset;
let edited: Dataset;
let report: PublicationReport;
let model: ReadModel;
let relationshipId: string;
let entityId: string;
let hidden: Set<string>;

const verified = <T extends { review: { notes: string[] } }>(record: T): T => ({
  ...record,
  review: { ...record.review, status: "ai_verified", notes: [...record.review.notes, NOTE] },
});

/** A commit that touches both records: a feed or a sitemap must not repeat their IDs. */
const history = (): DataCommit[] => [
  {
    sha: COMMIT.commit,
    date: COMMIT.commit_date,
    subject: "synthetic",
    records: [
      { collection: "relationships", id: relationshipId, status: "modified" },
      { collection: "entities", id: entityId, status: "modified" },
    ],
  },
];

beforeAll(() => {
  canonical = validateDataFiles(readDataFiles()).dataset;
  before = publicationReport(canonical);
  const pub = before.dataset;
  const degree = new Map<string, number>();
  for (const r of pub.relationships)
    for (const id of [r.subject, r.object]) degree.set(id, (degree.get(id) ?? 0) + 1);
  const byDegree = pub.entities
    .filter((e) => e.kind !== "person" && e.kind !== "state")
    .sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0));
  entityId = byDegree[0]?.id ?? "";
  const kind = new Map(pub.entities.map((e) => [e.id, e.kind]));
  relationshipId =
    pub.relationships.find(
      (r) =>
        !isParticipation(r) &&
        r.evidence_level === "E1" &&
        r.primary_url !== null &&
        ![r.subject, r.object].some((id) => id === entityId || kind.get(id) === "person"),
    )?.id ?? "";
  expect(entityId).not.toBe("");
  expect(relationshipId).not.toBe("");

  edited = {
    ...canonical,
    entities: canonical.entities.map((e) => (e.id === entityId ? verified(e) : e)),
    relationships: canonical.relationships.map((r) => (r.id === relationshipId ? verified(r) : r)),
  };
  report = publicationReport(edited);
  model = buildReadModel(report.dataset);
  hidden = withheldIdSet(report.withheld, report.dataset);
});

describe("an ai_verified relationship or entity stays withheld", () => {
  it("is valid in the schema only for entities and relationships", () => {
    const relationship = edited.relationships.find((r) => r.id === relationshipId);
    const entity = edited.entities.find((e) => e.id === entityId);
    expect(Relationship.safeParse(relationship).success).toBe(true);
    expect(Entity.safeParse(entity).success).toBe(true);
    for (const [schema, record] of [
      [Hypothesis, canonical.hypotheses[0]],
      [Source, canonical.sources[0]],
    ] as const)
      expect(schema.safeParse(verified(record as never)).success).toBe(false);
  });

  it("leaves the public projection, with everything that depends on it", () => {
    const withheld = new Map(report.withheld.map((w) => [w.id, w]));
    expect(withheld.get(relationshipId)?.collection).toBe("relationships");
    expect(withheld.get(relationshipId)?.reasons).toContain("ai_release_ineligible");
    expect(withheld.get(entityId)?.collection).toBe("entities");
    expect(withheld.get(entityId)?.reasons).toEqual(["ai_release_unavailable"]);
    const dependent = before.dataset.relationships.filter((r) =>
      [r.subject, r.object].includes(entityId),
    );
    expect(dependent.length).toBeGreaterThan(0);
    for (const r of dependent)
      expect(withheld.get(r.id)?.reasons, r.id).toContain("withheld_endpoint");

    // Nothing else moves: the counts drop by exactly those records.
    const was = canonicalCounts(before, COMMIT);
    const is = canonicalCounts(report, COMMIT);
    expect(is.published.entities).toBe(was.published.entities - 1);
    expect(is.published.relationships).toBe(was.published.relationships - 1 - dependent.length);
    expect(is.published.events).toBe(was.published.events);
  });

  it("is withheld as a pending candidate too, whatever its evidence", () => {
    const pending = before.withheld.filter((w) => w.reasons.includes("needs_review"));
    const ids = new Set(
      pending
        .filter((w) => w.collection === "relationships" || w.collection === "entities")
        .map((w) => w.id),
    );
    expect(ids.size).toBeGreaterThan(0);
    const all = publicationReport({
      ...canonical,
      entities: canonical.entities.map((e) => (ids.has(e.id) ? verified(e) : e)),
      relationships: canonical.relationships.map((r) => (ids.has(r.id) ? verified(r) : r)),
    });
    for (const name of COLLECTION_NAMES)
      expect(
        all.dataset[name].map((r) => r.id),
        name,
      ).toEqual(before.dataset[name].map((r) => r.id));
  });

  it("does not reach any export, package, feed, graph or CSV", () => {
    const files = exportFiles(report, COMMIT, [], undefined, history(), []);
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      // The registry of withheld records is the only place that may name them.
      if (file.path === "withheld.json" || file.path.startsWith("schemas/")) continue;
      const leaks = file.path.endsWith(".csv")
        ? leakedInCsv(file.text, hidden)
        : leakedIds(JSON.parse(file.text), hidden);
      expect(leaks, file.path).toEqual([]);
    }
    const paths = new Set(files.map((f) => f.path));
    expect(paths.has(`records/${relationshipId}.json`)).toBe(false);
    expect(paths.has(`records/${entityId}.json`)).toBe(false);
    expect(evidenceGraph(model).edges.some((e) => e.id === relationshipId)).toBe(false);
    expect(evidenceGraph(model).nodes.some((n) => n.id === entityId)).toBe(false);
  });

  it("does not reach pages, sitemap, Markdown copies or related links", () => {
    expect(model.entity(entityId)).toBeUndefined();
    expect(model.relationshipsOf(entityId)).toEqual([]);
    expect(recordMarkdown("entities" as MarkdownCollection, entityId, model)).toBeNull();
    expect(relatedIndex(report.dataset).has(entityId)).toBe(false);
    expect([...recordLastmods(history(), report.dataset).keys()]).not.toContain(entityId);
    const markdown = [
      ...report.dataset.events.map((r) => recordMarkdown("events", r.id, model)),
      ...report.dataset.entities.map((r) => recordMarkdown("entities", r.id, model)),
    ].join("\n");
    expect(markdown).not.toContain(relationshipId);
    expect(markdown).not.toContain(`\`${entityId}\``);
  });

  it("does not reach the situation room, laboratory, atlas or STIX bundle", () => {
    const lab = projectLaboratory(model);
    for (const [name, value] of Object.entries({
      lab,
      room: buildSituationRoom(model, lab, { limit: 10_000 }),
      stix: buildCyberStixBundle(report),
      atlas: atlasRows(model).map((row) => ({ roles: row.roles, state: row.state?.id })),
    })) {
      expect(leakedIds(value, hidden), name).toEqual([]);
      expect(JSON.stringify(value), name).not.toContain(`"${relationshipId}"`);
    }
    expect(lab.coverage.relationships_total).toBe(report.dataset.relationships.length);
  });

  it("is unknown to every MCP tool", () => {
    const engine = createQueryEngine({ dataset: edited, now: COMMIT.commit_date });
    const byId: Record<string, unknown[]> = {
      search_records: [
        { query: relationshipId, limit: 50 },
        { query: entityId, limit: 50 },
      ],
      get_entity: [{ id: entityId }],
      get_event: [{ id: before.dataset.events[0]?.id }],
      get_case: [{ id: "CASE-0001" }],
      get_relations: [{ node_id: entityId }, { limit: 50 }],
      get_evidence: [{ id: relationshipId }, { id: entityId }],
      find_paths: [{ from: entityId, to: "RU" }],
      get_counterevidence: [{ id: relationshipId }, { id: entityId }, { id: "RU" }],
      compare_dates: [{ from: "2026-01-01", to: "2026-12-31", limit: 100 }],
    };
    for (const tool of MCP_TOOLS) {
      for (const args of byId[tool.name] ?? [{}]) {
        let result: unknown;
        try {
          result = tool.execute(engine, args);
        } catch (error) {
          // A refusal may repeat the ID the caller gave, nothing else about it.
          expect((error as Error).message, tool.name).not.toContain("ai_verified");
          continue;
        }
        const { query: _query, ...answer } = (result ?? {}) as Record<string, unknown>;
        expect(leakedIds(answer.data ?? null, hidden), tool.name).toEqual([]);
      }
    }
    expect(engine.getEntity(entityId)).toBeNull();
    expect(engine.getEvidence(relationshipId)).toBeNull();
    expect(engine.getRelations({ node_id: entityId }).data).toEqual([]);
  });

  it("is refused by the gateway and by the material classes", () => {
    const verdict = validatePublicationGateway(edited);
    expect(verdict.checks.visibility_enforced).toBe(true);
    expect(leakedIds(verdict.public_dataset, hidden)).toEqual([]);
    for (const collection of ["entities", undefined] as const)
      expect(
        checkBoundary(classifyRecord({ status: "ai_verified" }, collection), "public_site").allowed,
        collection,
      ).toBe(false);
    // The class is only a first filter for the two collections with a release protocol:
    // the gateway above still refuses this relationship.
    for (const collection of ["events", "relationships"] as const)
      expect(classifyRecord({ status: "ai_verified" }, collection)).toBe("public_publishable");
  });

  it("never counts as an established or human-approved statement", () => {
    expect(
      mapM5ToEvidentiaryVerification({ reviewStatus: "ai_verified", humanApproved: true }),
    ).toBe("pending");
  });

  it("cannot be created directly by a data change", () => {
    const source = readDataFiles().find((f) => f.path === `relationships/${relationshipId}.json`);
    const record = edited.relationships.find((r) => r.id === relationshipId);
    if (!source || !record) throw new Error("missing target");
    const { flags } = diffData(
      [],
      [{ ...source, text: `${JSON.stringify({ ...record, provenance: [] }, null, 2)}\n` }],
    );
    expect(flags.some((f) => f.severity === "error" && f.message.includes("ai_verified"))).toBe(
      true,
    );
  });
});
