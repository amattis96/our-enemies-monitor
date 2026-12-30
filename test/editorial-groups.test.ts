import { describe, expect, it } from "vitest";
import { type PersonClaim, Relationship, Source } from "../src/model/index.ts";
import { editorialGroups } from "../src/pipeline/editorial-groups.ts";
import { type DataFile, readDataFiles } from "../src/pipeline/load.ts";
import {
  editorialRelation,
  independentSources,
  knownOrigins,
} from "../src/pipeline/source-independence.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";

const source = (id: string, publisher: string, host: string, extra: object = {}) =>
  Source.parse({
    id,
    type: "external_reference",
    title: { it: "Titolo sintetico" },
    publisher,
    files: [],
    urls: [`https://${host}/a`],
    cited_in: [],
    review: { status: "needs_review", notes: [] },
    provenance: [],
    ...extra,
  });
const cbs = source("WEB-EXT-901", "CBS News", "cbs.example");
const tvn = source("WEB-EXT-902", "TVN24", "tvn.example");
const wireA = source("WEB-EXT-903", "Reuters via Internazionale", "internazionale.example");
const wireB = source("WEB-EXT-904", "Quartz (da Reuters)", "quartz.example");
const unknown = source("WEB-EXT-905", "Unregistered Gazette", "gazette.example");
const all = [cbs, tvn, wireA, wireB, unknown];
const byId = new Map(all.map((s) => [s.id, s]));
const independent = (a: Source, b: Source) => independentSources(a, b, a.urls[0] ?? "", byId);

describe("editorial groups", () => {
  it("counts two outlets of one owner once", () => {
    expect(editorialRelation(cbs, tvn)).toBe("same");
    expect(independent(cbs, tvn)).toBe(false);
    expect(knownOrigins([cbs, tvn], byId)).toBe(1);
  });
  it("counts an agency reprinted by several outlets once", () => {
    expect(editorialRelation(wireA, wireB)).toBe("same");
    expect(independent(wireA, wireB)).toBe(false);
    expect(knownOrigins([wireA, wireB, cbs], byId)).toBe(2);
    // Kyiv Post reports Reuters: both the outlet and the agency are behind it.
    const citing = source("WEB-EXT-431", "Kyiv Post (citing Reuters)", "kyivpost.example");
    expect(editorialRelation(citing, wireA)).toBe("same");
    expect(editorialRelation(citing, source("WEB-EXT-906", "Kyiv Post", "k.example"))).toBe("same");
  });
  it("does not count an unknown group, and does not refuse what is already public", () => {
    expect(editorialGroups(unknown).size).toBe(0);
    expect(editorialRelation(cbs, unknown)).toBe("unknown");
    expect(knownOrigins([cbs, unknown], byId)).toBe(1);
    expect(independent(cbs, unknown)).toBe(true);
    // An owner name and a declared code are not comparable.
    const coded = { ...unknown, editorial_group: "some-group" };
    expect(editorialRelation(cbs, coded)).toBe("unknown");
  });
  it("merges copies, also through a third source", () => {
    const copy = source("WEB-EXT-907", "BSI", "bsi.example", { derived_from: ["WEB-EXT-901"] });
    const known = new Map([...byId, [copy.id, copy]]);
    expect(knownOrigins([cbs, copy], known)).toBe(1);
  });
});

describe("person claims", () => {
  it("cannot declare more independent origins than the cited sources show", () => {
    const files = readDataFiles();
    const base = files
      .filter((f) => f.collection === "relationships")
      .map((f) => Relationship.parse(JSON.parse(f.text)))
      .find((r) => r.id === "G-0466");
    if (!base) throw new Error("G-0466 is missing");
    const claim = (independent_origins: number) =>
      ({
        id: base.subject,
        role: "victim_or_target",
        legal_status: "not_applicable",
        asserted_by: "Testata di esempio",
        link_origin: "source_stated",
        basis: "independent_reporting",
        independent_origins,
        act_date: null,
        act_wording: null,
        jurisdiction: null,
        identity: "confirmed",
        name_as_published: true,
        denial: "none_found",
        minor_or_relative: false,
        checked_at: "2026-12-20",
        proposer: "openai/gpt-5.2",
        verifier: "anthropic/claude-opus-5-6",
        objection: "none",
      }) satisfies PersonClaim;
    const messages = (origins: number) => {
      const next = { ...base, person_claims: [claim(origins)] };
      const changed: DataFile[] = files.map((f) =>
        f.path === `relationships/${base.id}.json` ? { ...f, text: JSON.stringify(next) } : f,
      );
      return validateDataFiles(changed)
        .issues.map((i) => i.message)
        .filter((m) => m.includes("independent origins"));
    };
    expect(messages(2)).toEqual([]);
    expect(messages(3)).toEqual([
      "person claim EE: 3 independent origins declared, 2 known among the cited sources",
    ]);
  });
});
