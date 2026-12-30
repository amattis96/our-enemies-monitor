import { describe, expect, it } from "vitest";
import { LEGAL_STATUSES, type PersonClaim } from "../src/model/index.ts";
import { decidePersonClaim } from "../src/persons/guard.ts";

const T = "2026-12-29";
const base: PersonClaim = {
  id: "X-1",
  role: "judicial_subject",
  legal_status: "convicted_final",
  asserted_by: "Tribunale",
  link_origin: "source_stated",
  basis: "official_act",
  independent_origins: 1,
  act_date: "2025-01-10",
  act_wording: "reato come da atto",
  jurisdiction: "FI",
  identity: "confirmed",
  name_as_published: true,
  denial: "none_found",
  minor_or_relative: false,
  checked_at: "2026-12-20",
  proposer: "openai/gpt-5.2",
  verifier: "anthropic/claude-opus-5-6",
  objection: "none",
};
const d = (p: Partial<PersonClaim>, today = T) => decidePersonClaim({ ...base, ...p }, today);

describe("person guard", () => {
  it("publishes a verified final conviction", () => {
    expect(d({})).toEqual({
      outcome: "publish",
      indexable: true,
      reasons: [],
      next_check: "2027-12-20",
    });
  });
  it("publishes charges and non-final convictions, without indexing", () => {
    for (const s of ["under_investigation", "charged", "convicted_not_final"] as const)
      expect(d({ legal_status: s })).toMatchObject({ outcome: "publish", indexable: false });
  });
  it("keeps an acquittal visible, without indexing", () => {
    expect(d({ legal_status: "acquitted" })).toMatchObject({
      outcome: "publish",
      indexable: false,
    });
  });
  it("publishes activity documented by two independent origins", () => {
    const p = {
      role: "documented_activity",
      legal_status: "not_applicable",
      basis: "independent_reporting",
    } as const;
    expect(d({ ...p, independent_origins: 2 }).outcome).toBe("publish");
    expect(d({ ...p, independent_origins: 1 }).reasons).toContain("single_independent_origin");
  });
  it("accepts victims and targets without a legal status", () => {
    expect(d({ role: "victim_or_target", legal_status: "not_applicable" }).outcome).toBe("publish");
    // One named origin is enough for a victim; an anonymous press echo is not.
    const victim = { role: "victim_or_target", legal_status: "not_applicable" } as const;
    expect(d({ ...victim, basis: "independent_reporting", independent_origins: 0 }).outcome).toBe(
      "publish",
    );
    expect(d({ ...victim, basis: "press_only" }).reasons).toContain("press_only");
    expect(d({ role: "victim_or_target", legal_status: "charged" }).reasons).toContain(
      "role_status_mismatch",
    );
  });
  it.each([
    [{ link_origin: "graph_derived" }, "graph_derived_link"],
    [{ identity: "ambiguous" }, "ambiguous_identity"],
    [{ name_as_published: false }, "name_beyond_source"],
    [{ asserted_by: null }, "missing_attribution"],
    [{ verifier: "openai/gpt-5.2" }, "no_independent_verifier"],
    [{ verifier: null }, "no_independent_verifier"],
    [{ basis: "press_only" }, "legal_status_without_official_act"],
    [{ act_wording: null }, "incomplete_act"],
    [{ denial: "not_searched" }, "denial_not_searched"],
    [{ minor_or_relative: true }, "minor_or_relative"],
    [{ checked_at: null }, "never_checked"],
    [{ checked_at: "2027-01-05" }, "future_check_date"],
    [{ act_date: "2027-01-05" }, "future_act_date"],
  ] as [Partial<PersonClaim>, string][])("withholds %o", (p, reason) => {
    const r = d(p);
    expect(r.outcome).toBe("hold");
    expect(r.reasons).toContain(reason);
  });
  it("grades an overdue check: regular, notice, suspension", () => {
    const p = { legal_status: "charged", checked_at: "2026-12-01" } as const;
    expect(d(p, "2026-12-15").outcome).toBe("publish");
    expect(d(p, "2026-12-16")).toMatchObject({ outcome: "publish_notice", indexable: false });
    expect(d(p, "2026-12-29").outcome).toBe("publish_notice");
    expect(d(p, "2026-12-30").outcome).toBe("suspend");
  });
  it("never suspends a final fact because a check is late", () => {
    expect(d({ checked_at: "2020-01-01" }).outcome).toBe("publish_notice");
  });
  it("suspends only for a documented objection", () => {
    expect(d({ objection: "received" }).outcome).toBe("publish_notice");
    expect(d({ objection: "documented" }).outcome).toBe("suspend");
  });
  it("compares providers, not spellings", () => {
    for (const verifier of ["openai", "openai/gpt-5.4", "someone-else", "google/claude-opus-5-6"])
      expect(d({ verifier }).reasons).toContain("no_independent_verifier");
    expect(d({ proposer: "unknown" }).reasons).toContain("no_independent_verifier");
    expect(d({ verifier: "google/gemini-3-pro" }).outcome).toBe("publish");
  });
  it("gives the same outcome whatever the person, the country or the authority", () => {
    for (const legal_status of LEGAL_STATUSES) {
      const outcomes = ["FI", "RU", "US", "IT"].map((jurisdiction, i) =>
        JSON.stringify(d({ legal_status, jurisdiction, id: `P-${i}`, asserted_by: `Body ${i}` })),
      );
      expect(new Set(outcomes).size).toBe(1);
    }
  });
});
