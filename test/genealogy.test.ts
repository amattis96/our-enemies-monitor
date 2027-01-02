import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { e7IndependentRoots } from "../src/audit/baseline.ts";
import type { Dataset, Source } from "../src/model/index.ts";
import {
  corpusOnlyE1,
  type GenealogySource,
  genealogyCycles,
  genealogyIssues,
  independentRoots,
} from "../src/pipeline/genealogy.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { REPO_ROOT } from "../src/pipeline/paths.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";

const ext = (id: string, extra: Partial<GenealogySource> = {}): GenealogySource => ({
  id,
  type: "external_reference",
  ...extra,
});
const corpus = (id: string, derived_from?: string[]): GenealogySource => ({
  id,
  type: "corpus_document",
  origin_type: "corpus_synthesis",
  ...(derived_from ? { derived_from } : {}),
});

// EXT-005-like case (A §4.7): ministry statement, a wire reporting it, the
// wire republished elsewhere. Three references, one root.
const ministry = ext("WEB-EXT-005", { origin_type: "official_statement" });
const wire = ext("WEB-EXT-006", { origin_type: "wire", relies_on: ["WEB-EXT-005"] });
const copy = ext("WEB-EXT-051", { origin_type: "republication", derived_from: ["WEB-EXT-006"] });

describe("independent roots (ADR-05)", () => {
  it("counts a statement, its wire and a republication as one root", () => {
    const sources = [ministry, wire, copy];
    expect(independentRoots(["WEB-EXT-005", "WEB-EXT-006", "WEB-EXT-051"], sources)).toEqual({
      references: ["WEB-EXT-005", "WEB-EXT-006", "WEB-EXT-051"],
      roots: ["WEB-EXT-005"],
      undetermined: [],
      corpus_only: false,
    });
  });

  it("never counts a corpus synthesis as a root", () => {
    const sources = [corpus("S00"), corpus("S06", ["S00"])];
    expect(independentRoots(["S06", "S00"], sources)).toMatchObject({
      roots: [],
      corpus_only: true,
    });
  });

  it("counts sources without genealogy as their own, undetermined, root", () => {
    const sources = [ext("WEB-EXT-001"), ext("WEB-EXT-002")];
    expect(independentRoots(["WEB-EXT-001", "WEB-EXT-002"], sources)).toMatchObject({
      roots: ["WEB-EXT-001", "WEB-EXT-002"],
      undetermined: ["WEB-EXT-001", "WEB-EXT-002"],
    });
  });

  it("cuts cycles instead of looping", () => {
    const sources = [ext("A", { derived_from: ["B"] }), ext("B", { derived_from: ["A"] })];
    expect(independentRoots(["A"], sources).roots).toEqual([]);
  });
});

describe("genealogy validation", () => {
  it("reports each cycle once, rotated to its smallest ID", () => {
    const sources = [
      ext("C", { derived_from: ["A"] }),
      ext("A", { relies_on: ["B"] }),
      ext("B", { derived_from: ["C"] }),
    ];
    expect(genealogyCycles(sources)).toEqual([["A", "B", "C"]]);
    expect(genealogyIssues(sources)).toEqual([
      { severity: "error", id: "A", message: "circular genealogy: A → B → C → A" },
    ]);
  });

  it("rejects missing and self references and misplaced corpus_synthesis", () => {
    const messages = genealogyIssues([
      ext("A", { derived_from: ["A"], relies_on: ["Z"] }),
      ext("B", { origin_type: "corpus_synthesis" }),
      { id: "S01", type: "corpus_document", origin_type: "wire" },
    ]).map((i) => `${i.severity} ${i.id} ${i.message}`);
    expect(messages).toEqual([
      "error A derived_from cites itself",
      'error A relies_on "Z" does not exist',
      "error B origin_type corpus_synthesis is reserved for corpus documents",
      'error S01 corpus document with origin_type "wire"',
    ]);
  });

  it("warns on a republication that does not say what it republishes", () => {
    expect(genealogyIssues([ext("A", { origin_type: "republication" })])).toEqual([
      {
        severity: "warning",
        id: "A",
        message: "republication without derived_from: counted as its own root",
      },
    ]);
  });

  it("accepts a newly registered corpus document with undetermined genealogy", () => {
    const source: GenealogySource = { id: "S812", type: "corpus_document" };
    expect(genealogyIssues([source])).toEqual([]);
    expect(independentRoots(["S812"], [source]).undetermined).toEqual(["S812"]);
  });

  it("flags E1 records resting only on corpus syntheses, and only those", () => {
    const sources = [corpus("S00"), ext("F02")];
    const records = [
      { id: "G-2", evidence_level: "E1", sources: ["S00"] },
      { id: "G-1", evidence_level: "E1", sources: ["S00", "F02"] },
      { id: "G-3", evidence_level: "E2", sources: ["S00"] },
      { id: "G-4", evidence_level: "E1", sources: ["S99"] },
    ];
    expect(corpusOnlyE1(records, sources)).toEqual(["G-2"]);
  });
});

describe("canonical data", () => {
  const { issues, dataset } = validateDataFiles(readDataFiles());

  it("has no genealogy errors and declares the corpus consolidations", () => {
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
    const s08 = dataset.sources.find((s) => s.id === "S08");
    expect(s08?.derived_from).toEqual(["S00", "S01", "S02", "S03", "S04", "S05", "S06", "S07"]);
    // Historical consolidated sources have established genealogy. Newly
    // ingested M6 corpus documents may leave origin_type undetermined.
    for (const id of ["S00", "S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08"]) {
      const source = dataset.sources.find((s) => s.id === id);
      expect(source?.type, id).toBe("corpus_document");
      expect(source?.origin_type, id).toBe("corpus_synthesis");
    }
    for (const source of dataset.sources) {
      if (source.origin_type === "corpus_synthesis")
        expect(source.type, source.id).toBe("corpus_document");
      if (source.type === "corpus_document" && source.origin_type !== undefined)
        expect(source.origin_type, source.id).toBe("corpus_synthesis");
    }
  });

  /**
   * The Fonte_09 cohort as it was archived: EXT-001 to EXT-034, citing only the sources registered
   * then (up to WEB-EXT-054) and without genealogy. Later corroborations and genealogies of the same
   * records are legitimate and never move this baseline.
   */
  const archived = (): Dataset => {
    const number = (id: string) => Number(id.slice(id.lastIndexOf("-") + 1));
    return {
      ...dataset,
      events: dataset.events
        .filter((e) => e.id.startsWith("EXT-") && number(e.id) <= 34)
        .map((e) => ({
          ...e,
          sources: e.sources.filter((s) => !s.startsWith("WEB-EXT-") || number(s) <= 54),
        })),
      sources: dataset.sources.map(
        ({ origin_type: _o, derived_from: _d, relies_on: _r, ...source }) => source,
      ),
    };
  };
  const applied = (base: Dataset): Dataset => ({
    ...base,
    sources: base.sources.map((s) => {
      const fix = [ministry, wire, copy].find((g) => g.id === s.id);
      return fix ? { ...s, ...fix } : s;
    }),
  });

  it("keeps the B17 baseline of the archived cohort and moves it from derived_from alone", () => {
    const before = e7IndependentRoots(archived());
    expect(before.ext_events_with_external_refs).toBe(34);
    expect(before.single_reference).toBe(18);
    // Without genealogy every reference is its own root: nothing is read from publisher text.
    expect(before.single_root).toBe(18);
    expect(before.apparent_multiplicity).toEqual([]);
    // The statement, its wire and the copy collapse the two events that cite them, and only those.
    const after = e7IndependentRoots(applied(archived()));
    expect(after.single_root_ids.filter((id) => !before.single_root_ids.includes(id))).toEqual([
      "EXT-005",
      "EXT-034",
    ]);
    expect(after.single_root).toBe(20);
    expect(after.apparent_multiplicity).toEqual([
      { id: "EXT-005", references: 3, roots: 1 },
      { id: "EXT-034", references: 2, roots: 1 },
    ]);
  });

  it("counts the current records as their own genealogy says", () => {
    const events = new Map(dataset.events.map((e) => [e.id, e]));
    const current = e7IndependentRoots(dataset);
    const single = new Set(current.single_root_ids);
    expect(current.single_root).toBe(single.size);
    for (const { id, references, roots } of current.apparent_multiplicity) {
      const cited = (events.get(id)?.sources ?? []).filter((s) => !/^S\d+$/.test(s));
      expect(references, id).toBe(cited.length);
      expect(roots, id).toBe(independentRoots(cited, dataset.sources).roots.length);
    }
  });
});

describe("E7 on a fixed corpus", () => {
  const cited = (id: string, sources: string[]) => ({ id, sources, evidence_level: "E2" });
  const e7 = (sources: GenealogySource[]) =>
    e7IndependentRoots({
      events: [
        cited("EXT-901", ["S09", ministry.id, wire.id, copy.id]),
        cited("EXT-902", ["S09", wire.id, copy.id]),
        cited("EXT-903", ["S09", ministry.id, "WEB-EXT-900"]),
      ],
      relationships: [],
      sources: [corpus("S09"), ext("WEB-EXT-900"), ...sources],
    } as unknown as Dataset);
  const bare = [ministry, wire, copy].map(({ id }) => ext(id));
  const linkedCopy = [ext(ministry.id), ext(wire.id, { origin_type: "wire" }), copy];

  it("moves only the events whose sources are linked", () => {
    expect(e7(bare).single_root_ids).toEqual([]);
    // A copy already linked to its wire: the event citing only those two has one root.
    expect(e7(linkedCopy).single_root_ids).toEqual(["EXT-902"]);
    expect(e7([ministry, wire, copy]).single_root_ids).toEqual(["EXT-901", "EXT-902"]);
  });

  it("gives the same result whatever genealogy was recorded first", () => {
    const fixes = new Map([ministry, wire, copy].map((s) => [s.id, s]));
    const complete = (sources: GenealogySource[]) =>
      e7(sources.map((s) => ({ ...s, ...fixes.get(s.id) })));
    expect(complete(linkedCopy)).toEqual(complete(bare));
  });

  it("never merges independent sources, even of one publisher group or type", () => {
    const wires = ["WEB-EXT-901", "WEB-EXT-902"].map((id) =>
      ext(id, { origin_type: "wire", editorial_group: "one-agency" } as Partial<GenealogySource>),
    );
    expect(independentRoots(["WEB-EXT-901", "WEB-EXT-902"], wires).roots).toEqual([
      "WEB-EXT-901",
      "WEB-EXT-902",
    ]);
    expect(e7([ministry, wire, copy]).single_root_ids).not.toContain("EXT-903");
  });

  it("follows a genealogy that is corrected later", () => {
    const moved = ext(copy.id, { origin_type: "republication", derived_from: ["WEB-EXT-900"] });
    expect(e7([ministry, wire, moved]).single_root_ids).toEqual([]);
  });
});

describe("pilot proposal file (docs/audit/sources/pilot.v1.json)", () => {
  type Pilot = {
    state: string;
    claims: {
      record: string;
      current_sources: string[];
      candidate_sources: string[];
      state: string;
      verified_by: unknown;
    }[];
    genealogy: { source: string; state: string }[];
  };
  const pilot = JSON.parse(
    readFileSync(path.join(REPO_ROOT, "docs/audit/sources/pilot.v1.json"), "utf8"),
  ) as Pilot;
  const { dataset } = validateDataFiles(readDataFiles());
  const ids = new Set(
    (Object.keys(dataset) as (keyof Dataset)[]).flatMap((n) => dataset[n].map((r) => r.id)),
  );

  it("stays a proposal that cites only existing records", () => {
    expect(pilot.state).toBe("proposta");
    for (const c of pilot.claims) {
      expect(c.state, c.record).toBe("proposta");
      expect(c.verified_by, c.record).toBeNull();
      for (const id of [c.record, ...c.current_sources, ...c.candidate_sources])
        expect(ids, c.record).toContain(id);
    }
  });

  it("proposes a genealogy that would validate", () => {
    const proposed = new Map(pilot.genealogy.map((g) => [g.source, g]));
    const sources = dataset.sources.map((s) => {
      const g = proposed.get(s.id) as
        | {
            origin_type: Source["origin_type"];
            derived_from: string[] | null;
            relies_on: string[] | null;
          }
        | undefined;
      if (!g) return s;
      return {
        ...s,
        origin_type: g.origin_type,
        ...(g.derived_from ? { derived_from: g.derived_from } : {}),
        ...(g.relies_on ? { relies_on: g.relies_on } : {}),
      };
    });
    expect(pilot.genealogy.every((g) => ids.has(g.source) && g.state === "proposta")).toBe(true);
    expect(genealogyIssues(sources).filter((i) => i.severity === "error")).toEqual([]);
  });
});
