import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { CANONICAL_PREDICATES } from "../src/claims/canonical-predicates.ts";
import {
  AI_REVIEW_STATUSES,
  type Dataset,
  DENIAL_STATES,
  DENOMINATOR_UNITS,
  EPISODE_PHASES,
  Event,
  Exposure,
  IDENTITY_STATES,
  LEGAL_STATUSES,
  LINK_ORIGINS,
  OBJECTION_STATES,
  PERSON_CLAIM_BASES,
  PERSON_ROLES,
  type PersonClaim,
  PersonClaimSchema,
  PREDICATE_UNMAPPED_REASONS,
  Relationship,
  Source,
  TECHNIQUE_BASES,
  TECHNIQUE_FRAMEWORKS,
  VALID_FROM_ABSENCE_REASONS,
} from "../src/model/index.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { repoPath } from "../src/pipeline/paths.ts";
import { sourceHash } from "../src/pipeline/translations.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { buildVocabulary } from "../src/site/vocabulary.ts";
import { TAXONOMY_FRAMEWORKS } from "../src/taxonomies/index.ts";

let data: Dataset;
beforeAll(() => {
  data = validateDataFiles(readDataFiles()).dataset;
});

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? [] : (result.error?.issues ?? []).map((i) => i.message);
const first = <T>(items: readonly T[]): T => {
  const item = items[0];
  if (item === undefined) throw new Error("no record");
  return item;
};

const claim: PersonClaim = {
  id: "PERSON",
  role: "judicial_subject",
  legal_status: "charged",
  asserted_by: "Court",
  link_origin: "source_stated",
  basis: "official_act",
  independent_origins: 1,
  act_date: "2026-01-10",
  act_wording: "offence as in the act",
  jurisdiction: "FI",
  identity: "confirmed",
  name_as_published: true,
  denial: "none_found",
  minor_or_relative: false,
  checked_at: "2026-12-20",
  proposer: "provider-a",
  verifier: "provider-b",
  objection: "none",
};

describe("schema contract C0: optional fields", () => {
  it("adds only optional fields, so an existing record stays valid and untouched", () => {
    const required = (name: string): string[] =>
      JSON.parse(readFileSync(repoPath(`schemas/${name}.schema.json`), "utf8")).required;
    for (const [name, fields] of Object.entries({
      events: ["episode", "techniques"],
      relationships: ["predicate_mapping", "valid_from_absence", "person_claims"],
      sources: ["receipts", "editorial_group", "genealogy_basis"],
      exposures: ["supplier_shares"],
    }))
      for (const field of fields) expect(required(name), `${name}.${field}`).not.toContain(field);
  });

  it("describes every controlled value in the public vocabulary, in both languages", () => {
    const vocabulary = buildVocabulary() as unknown as Record<
      string,
      Record<string, { label: { it: string; en: string } }>
    >;
    for (const [section, values] of Object.entries({
      review_statuses: AI_REVIEW_STATUSES,
      person_roles: PERSON_ROLES,
      legal_statuses: LEGAL_STATUSES,
      link_origins: LINK_ORIGINS,
      person_claim_bases: PERSON_CLAIM_BASES,
      identity_states: IDENTITY_STATES,
      denial_states: DENIAL_STATES,
      objection_states: OBJECTION_STATES,
      episode_phases: EPISODE_PHASES,
      technique_frameworks: TECHNIQUE_FRAMEWORKS,
      technique_bases: TECHNIQUE_BASES,
      valid_from_absence_reasons: VALID_FROM_ABSENCE_REASONS,
      canonical_predicates: CANONICAL_PREDICATES,
      predicate_unmapped_reasons: PREDICATE_UNMAPPED_REASONS,
      denominator_units: DENOMINATOR_UNITS,
    })) {
      const entries = vocabulary[section] ?? {};
      expect(Object.keys(entries).sort(), section).toEqual([...values].sort());
      for (const entry of Object.values(entries)) {
        expect(entry.label.it, section).toBeTruthy();
        expect(entry.label.en, section).toBeTruthy();
      }
    }
  });

  it("points only to vocabulary sections that exist", () => {
    const vocabulary = buildVocabulary();
    for (const name of ["events", "entities", "relationships", "sources", "exposures"]) {
      const schema = readFileSync(repoPath(`schemas/${name}.schema.json`), "utf8");
      for (const [, section] of schema.matchAll(/vocabulary\.json#\/([a-z_]+)/g))
        expect(vocabulary, `${name}: ${section}`).toHaveProperty(section ?? "");
    }
  });
});

describe("relationships", () => {
  const base = () => first(data.relationships.filter((r) => r.valid_from === null));

  it("keeps a reason for a missing start date apart from the date", () => {
    const r = { ...base(), valid_from_absence: "not_stated_by_source" };
    expect(messages(Relationship.safeParse(r))).toEqual([]);
    expect(messages(Relationship.safeParse({ ...r, valid_from: "2024" }))).toEqual([
      "valid_from is set: remove the reason of its absence",
    ]);
  });

  it("records a canonical reading or why there is none, never both or neither", () => {
    const parse = (predicate: string, mapping: Record<string, unknown>) =>
      messages(
        Relationship.safeParse({
          ...base(),
          predicate,
          predicate_mapping: {
            canonical_predicate: null,
            inverted: false,
            mapping_version: "1.0.0",
            unmapped_reason: null,
            ...mapping,
          },
        }),
      );
    expect(parse("SANZIONATA_DSA_DA", { unmapped_reason: "no_faithful_predicate" })).toEqual([]);
    expect(parse("OWNED_BY", { canonical_predicate: "OWNED", inverted: true })).toEqual([]);
    expect(parse("OWNED_BY", {})).toHaveLength(1);
    expect(
      parse("OWNED_BY", { canonical_predicate: "OWNED", unmapped_reason: "insufficient_source" }),
    ).toHaveLength(1);
    expect(
      parse("OWNED_BY", { inverted: true, unmapped_reason: "ambiguous_direction" }),
    ).toHaveLength(1);
    // The non-forcing rules hold in the record too: funding is not control.
    expect(parse("FUNDED", { canonical_predicate: "FUNDED" })).toEqual([]);
    expect(parse("FUNDED", { canonical_predicate: "CONTROLLED" })).toHaveLength(1);
  });

  it("holds one status per person touched, also between two persons", () => {
    const persons = new Set(data.entities.filter((e) => e.kind === "person").map((e) => e.id));
    const pair = first(
      data.relationships.filter((r) => persons.has(r.subject) && persons.has(r.object)),
    );
    const parse = (ids: string[]) =>
      messages(
        Relationship.safeParse({ ...pair, person_claims: ids.map((id) => ({ ...claim, id })) }),
      );
    expect(parse([pair.subject, pair.object])).toEqual([]);
    expect(parse([pair.subject, pair.subject])).toEqual(["one person claim per person"]);
    expect(parse(["SOMEONE_ELSE"])).toEqual([
      "a person claim must concern the subject or the object",
    ]);
  });
});

describe("person claims", () => {
  it("requires every field: unknown is null, never omitted", () => {
    for (const key of Object.keys(claim)) {
      const { [key as keyof PersonClaim]: _omitted, ...partial } = claim;
      expect(PersonClaimSchema.safeParse(partial).success, key).toBe(false);
    }
    expect(PersonClaimSchema.safeParse({ ...claim, act_date: null, verifier: null }).success).toBe(
      true,
    );
  });

  it("rejects vague statuses, partial days and unexpected personal data", () => {
    for (const edit of [
      { legal_status: "convicted" },
      { act_date: "2026-01" },
      { checked_at: "2026-02-30" },
      { home_address: "x" },
    ])
      expect(PersonClaimSchema.safeParse({ ...claim, ...edit }).success).toBe(false);
  });
});

describe("events", () => {
  it("links phases by a shared episode, without naming other records", () => {
    const event = first(data.events);
    const parse = (episode: unknown) => Event.safeParse({ ...event, episode }).success;
    for (const phase of EPISODE_PHASES) expect(parse({ id: "EP-0001", phase })).toBe(true);
    expect(parse({ id: event.id, phase: "announcement" })).toBe(false);
    expect(parse({ id: "EP-0001", phase: "outcome", events: ["EXT-061"] })).toBe(false);
  });

  it("codes a technique with its taxonomy, version and basis", () => {
    const technique = {
      framework: "disarm",
      framework_version: "1.5",
      code: "T0049",
      basis: "editorial",
    };
    const parse = (techniques: unknown) =>
      Event.safeParse({ ...first(data.events), techniques }).success;
    expect(parse([technique])).toBe(true);
    expect(parse([])).toBe(false);
    for (const key of Object.keys(technique))
      expect(parse([{ ...technique, [key]: undefined }]), key).toBe(false);
    expect([...TECHNIQUE_FRAMEWORKS]).toEqual([...TAXONOMY_FRAMEWORKS]);
  });
});

describe("sources", () => {
  const receipt = {
    url: "https://example.org/act",
    acquired_on: "2026-12-20",
    sha256: "a".repeat(64),
    size_bytes: 1200,
    last_checked: null,
  };
  const parse = (receipts: unknown[], extra: object = {}) =>
    messages(
      Source.safeParse({
        ...first(data.sources),
        urls: ["https://example.org/act", "https://example.org/copy"],
        receipts,
        ...extra,
      }),
    );

  it("keeps a receipt per acquired URL", () => {
    expect(parse([receipt])).toEqual([]);
    expect(parse([receipt, { ...receipt, url: "https://example.org/copy" }])).toEqual([]);
    expect(parse([receipt, receipt])).toEqual(["one receipt per URL"]);
    expect(parse([{ ...receipt, url: "https://example.org/other" }])).toEqual([
      "a receipt must name one of the URLs of the source",
    ]);
  });

  it("rejects an empty body, a malformed digest and a check before the acquisition", () => {
    expect(parse([{ ...receipt, size_bytes: 0 }])).toHaveLength(1);
    expect(parse([{ ...receipt, sha256: "A".repeat(64) }])).toHaveLength(1);
    expect(parse([{ ...receipt, last_checked: "2026-12-19" }])).toEqual([
      "last_checked is before acquired_on",
    ]);
    expect(parse([{ ...receipt, last_checked: "2026-12-20" }])).toEqual([]);
  });

  it("identifies a publishing group by a code, not by free text", () => {
    expect(parse([receipt], { editorial_group: "example-media-group" })).toEqual([]);
    expect(parse([receipt], { editorial_group: "Example Media" })).toHaveLength(1);
    expect(parse([receipt], { editorial_group: "" })).toHaveLength(1);
  });
});

describe("exposures", () => {
  const supplier = (name: string, share: number) => ({
    name: { it: name },
    country: null,
    economic_group: null,
    share,
  });
  const shares = (values: number[], unknown_share = 0, extra: object = {}) => ({
    period: { start: "2025", end: null, precision: "year" },
    denominator: { label: { it: "Importazioni in valore" }, total: null, unit: null },
    unknown_share,
    suppliers: values.map((value, i) => supplier(`Fornitore ${i + 1}`, value)),
    ...extra,
  });
  const parse = (entry: unknown) =>
    messages(Exposure.safeParse({ ...first(data.exposures), supplier_shares: [entry] }));

  it("holds what the index needs: 50, 20, 20 and 10 give an HHI of 0.34", () => {
    const entry = shares([50, 20, 20, 10]);
    expect(parse(entry)).toEqual([]);
    const hhi = entry.suppliers.reduce((sum, s) => sum + (s.share / 100) ** 2, 0);
    expect(hhi).toBeCloseTo(0.34, 10);
  });

  it("does not let a missing share pass unnoticed", () => {
    expect(parse(shares([50, 20], 30))).toEqual([]);
    expect(parse(shares([50, 20]))).toEqual(["shares and unknown_share must add up to 100"]);
    expect(parse(shares([80, 40]))).toEqual(["shares and unknown_share must add up to 100"]);
    expect(parse(shares([33.3, 33.3, 33.3]))).toEqual([]);
  });

  it("rejects a repeated supplier and a total without unit", () => {
    expect(
      parse(shares([], 0, { suppliers: [supplier("Uguale", 50), supplier("Uguale", 50)] })),
    ).toEqual(["the same supplier appears twice"]);
    const denominator = { label: { it: "Importazioni" }, total: 12, unit: null };
    expect(parse(shares([100], 0, { denominator }))).toEqual([
      "total and unit must be both set or both null",
    ]);
  });

  it("accepts a gas volume in bcm and keeps it apart from energy", () => {
    const label = { it: "Importazioni di gas naturale" };
    const entry = (unit: string) => shares([100], 0, { denominator: { label, total: 289, unit } });
    expect(parse(entry("bcm"))).toEqual([]);
    for (const unit of ["BCM", "twh", "percent"]) expect(parse(entry(unit)), unit).not.toEqual([]);
    const schema = JSON.parse(readFileSync(repoPath("schemas/exposures.schema.json"), "utf8"));
    expect(JSON.stringify(schema)).toContain('"bcm"');
    const { bcm } = buildVocabulary().denominator_units;
    expect(bcm.label).toEqual({
      it: "miliardi di metri cubi di gas naturale",
      en: "billion cubic metres of natural gas",
    });
    expect(bcm.definition.en).toContain("not energy");
  });

  it("puts supplier names under the translation contract", () => {
    const exposure = first(data.exposures);
    const edited = { ...exposure, supplier_shares: [shares([100])] };
    expect(sourceHash(edited)).not.toBe(sourceHash(exposure));
  });
});
