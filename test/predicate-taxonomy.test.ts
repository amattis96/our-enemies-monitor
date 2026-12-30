import { describe, expect, it } from "vitest";
import {
  assertNonForcing,
  canonicalDirection,
  classifyRelationship,
  recordedMappingProblems,
} from "../src/claims/canonical-predicates.ts";
import {
  attributedHostileEvents,
  createMissingLinksGenerator,
} from "../src/discovery/generators/missing-links.ts";
import { type Dataset, Relationship } from "../src/model/index.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { startDateCoverage } from "../src/site/laboratory.ts";
import { loadTaxonomyManifest, techniqueProblems } from "../src/taxonomies/index.ts";

const { dataset } = validateDataFiles(readDataFiles());
const relationship = (id: string) => {
  const found = dataset.relationships.find((r) => r.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
};
const kinds = new Map<string, "event" | Dataset["entities"][number]["kind"]>([
  ...dataset.entities.map((e) => [e.id, e.kind] as const),
  ...dataset.events.map((e) => [e.id, "event"] as const),
]);
const kindOf = (id: string) => kinds.get(id);
type Canonical = NonNullable<NonNullable<Relationship["predicate_mapping"]>["canonical_predicate"]>;
const read = (id: string, canonical_predicate: Canonical, inverted: boolean) => ({
  ...relationship(id),
  predicate_mapping: {
    canonical_predicate,
    inverted,
    mapping_version: "1.1.0",
    unmapped_reason: null,
  },
});

describe("canonical predicates 1.1.0", () => {
  it("reads the recorded mapping, keeps the original text and orients the endpoints", () => {
    const sanction = read("G-0136", "SANCTIONED_BY", true);
    const { mapping } = classifyRelationship(sanction);
    expect(mapping.canonical_predicate).toBe("SANCTIONED_BY");
    expect(mapping.original_predicate).toBe("SANCTIONING_AUTHORITY");
    expect(canonicalDirection(sanction)).toMatchObject({ subject: "TL-0014", object: "OFAC" });
    expect(sanction.subject).toBe("OFAC");
    expect(recordedMappingProblems(sanction, kindOf)).toEqual([]);
    expect(recordedMappingProblems(read("G-0130", "LOCATED_IN", true), kindOf)).toEqual([]);
    expect(recordedMappingProblems(read("G-0130", "LOCATED_IN", false), kindOf)).not.toEqual([]);
  });

  it("puts the accused in the subject and an act in the object", () => {
    const accusation = { ...read("G-0068", "ACCUSED_OF", false), predicate: "INCRIMINA" };
    expect(kindOf(accusation.object)).not.toBe("event");
    expect(recordedMappingProblems(accusation, kindOf)).toEqual([
      expect.stringContaining("is not allowed for ACCUSED_OF"),
    ]);
  });

  it("never turns a charge, an attribution, a sanction or a place into something stronger", () => {
    expect(() => assertNonForcing("INDICTED", "CONVICTED_OF")).toThrow(/charge_not_conviction/);
    expect(() => assertNonForcing("ATTRIBUITO_A", "CHARGED_WITH")).toThrow(
      /attribution_not_judgment/,
    );
    expect(() => assertNonForcing("SANCTIONED", "CONVICTED_OF")).toThrow(/sanction_not_conviction/);
    expect(() => assertNonForcing("LOCATION", "PARTICIPATED_IN")).toThrow(
      /place_or_target_not_role/,
    );
    const conviction = { ...read("G-0166", "CONVICTED_OF", false), evidence_level: "E3" as const };
    expect(recordedMappingProblems(conviction, kindOf)).toContain(
      `${conviction.predicate}: CONVICTED_OF requires evidence level E1`,
    );
  });
});

describe("missing_links scope", () => {
  it("asks only about attributed sabotage, intrusion or manipulation", async () => {
    // TL-0139 symposium, TL-0031 acquisition, TL-0110 summit: misleading in the 25 December run.
    const scope = attributedHostileEvents(dataset);
    for (const id of ["TL-0139", "TL-0031", "TL-0110", "EXT-024"]) expect(scope).not.toContain(id);
    const mapped: Dataset = {
      ...dataset,
      relationships: dataset.relationships.map((r) =>
        r.relation_class === "event_participation" ? { ...r, predicate: "PARTICIPATED_IN" } : r,
      ),
    };
    const candidates = await createMissingLinksGenerator({ dataset: mapped }).generate({
      snapshot_id: "test",
      dataset_hash: "test",
      engine_version: "test",
      generated_at: "2026-12-30T00:00:00Z",
      run_id: "test",
    });
    expect(candidates.length).toBeGreaterThan(0);
    for (const candidate of candidates)
      expect(candidate.refs.some((ref) => scope.has(ref))).toBe(true);
  });
});

describe("start dates and technique codes", () => {
  it("counts dated, explained and unexamined relationships", () => {
    const coverage = startDateCoverage([
      { valid_from: "2024" },
      { valid_from: null, valid_from_absence: "not_stated_by_source" },
      { valid_from: null },
    ]);
    expect(coverage).toMatchObject({ dated: 1, not_examined: 1 });
    expect(coverage.explained.not_stated_by_source).toBe(1);
  });

  it("accepts dated_by_event only with a linked event", () => {
    const direct = dataset.relationships.find(
      (r) => r.valid_from === null && r.events.length === 0 && !/^(TL|EXT)-/.test(r.object),
    );
    const parse = (events: string[]) =>
      Relationship.safeParse({ ...direct, events, valid_from_absence: "dated_by_event" }).success;
    expect(parse([])).toBe(false);
    expect(parse(["TL-0001"])).toBe(true);
  });

  it("rejects unknown, deprecated, repeated and wrongly versioned codes", () => {
    const manifest = loadTaxonomyManifest();
    const code = (value: string, framework_version = "1.5") => ({
      framework: "disarm" as const,
      framework_version,
      code: value,
    });
    expect(techniqueProblems(manifest, [code("T0049")])).toEqual([]);
    expect(techniqueProblems(manifest, [code("T9999")])).toEqual([
      "disarm T9999 is not in the manifest",
    ]);
    expect(techniqueProblems(manifest, [code("T0010-OLD")])).toEqual([
      "disarm T0010-OLD is deprecated: use T0084",
    ]);
    expect(techniqueProblems(manifest, [code("T0049"), code("T0049")])).toHaveLength(1);
    expect(techniqueProblems(manifest, [code("T0049", "9.9")])).toHaveLength(1);
  });
});
