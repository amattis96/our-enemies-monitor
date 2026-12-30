import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GeneratorContext } from "../src/discovery/generators/interface.ts";
import { runGeneratorRegistry } from "../src/discovery/generators/registry.ts";
import {
  createStructuralGenerator,
  STRUCTURAL_METHODS,
  type StructuralDeps,
  type StructuralMethod,
  structuralCounts,
} from "../src/discovery/generators/structural.ts";
import { SAMPLE_SIZE, StructuralSampleSchema } from "../src/discovery/sample.ts";
import {
  adamicAdarPairs,
  cutStructure,
  formalConcepts,
  verificationQueue,
} from "../src/discovery/structural.ts";
import { personIndex } from "../src/persons/signals.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { repoPath } from "../src/pipeline/paths.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { publicationReport } from "../src/site/publication.ts";

const CTX: GeneratorContext = {
  snapshot_id: "test",
  dataset_hash: "test",
  engine_version: "test",
  generated_at: "2026-12-30T00:00:00Z",
  run_id: "test",
};
const { dataset: canonical } = validateDataFiles(readDataFiles());
const dataset = publicationReport(canonical).dataset;
const run = (method: StructuralMethod, deps: StructuralDeps = { dataset }) =>
  createStructuralGenerator(method, deps).generate(CTX);
const edge = (id: string, u: string, v: string) => ({ id, u, v });

/** Small deterministic generator, so that a failure can be repeated. */
function random(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * max);
  };
}
function parts(nodes: readonly string[], edges: readonly { u: string; v: string }[]) {
  const root = new Map(nodes.map((n) => [n, n]));
  const find = (n: string): string => (root.get(n) === n ? n : find(root.get(n) as string));
  for (const e of edges) root.set(find(e.u), find(e.v));
  const sizes = new Map<string, number>();
  for (const n of nodes) sizes.set(find(n), (sizes.get(find(n)) ?? 0) + 1);
  return [...sizes.values()];
}
const pairs = (sizes: readonly number[]) => sizes.reduce((sum, n) => sum + (n * (n - 1)) / 2, 0);

describe("bridges and articulation points", () => {
  it("does not call a bridge what two records or a cycle support", () => {
    const { bridges, articulations } = cutStructure([
      edge("1", "A", "B"),
      edge("2", "B", "A"),
      edge("3", "B", "C"),
      edge("4", "C", "D"),
      edge("5", "D", "E"),
      edge("6", "E", "C"),
      edge("7", "E", "E"),
    ]);
    expect(bridges).toEqual([expect.objectContaining({ id: "3", separated_pairs: 6 })]);
    expect([...articulations]).toEqual(
      expect.arrayContaining([
        ["B", 2],
        ["C", 2],
      ]),
    );
    expect(articulations.size).toBe(2);
  });
  it("agrees with the removal of one element at a time on random graphs", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const next = random(seed);
      const edges = Array.from({ length: 4 + next(16) }, (_, i) =>
        edge(String(i), `n${next(10)}`, `n${next(10)}`),
      );
      const nodes = [...new Set(edges.flatMap((e) => [e.u, e.v]))];
      const whole = parts(nodes, edges);
      const { bridges, articulations } = cutStructure(edges);
      const expected = edges.flatMap((e) => {
        const without = parts(
          nodes,
          edges.filter((x) => x !== e),
        );
        return without.length > whole.length ? [[e.id, pairs(whole) - pairs(without)]] : [];
      });
      expect(bridges.map((b) => [b.id, b.separated_pairs]).sort()).toEqual(expected.sort());
      const joints = nodes.flatMap((n) => {
        const without = parts(
          nodes.filter((x) => x !== n),
          edges.filter((e) => e.u !== n && e.v !== n),
        );
        return without.length > whole.length ? [[n, without.length - whole.length + 1]] : [];
      });
      expect([...articulations].sort()).toEqual(joints.sort());
    }
  });
});

describe("formal concepts", () => {
  it("agrees with the intersections of every group of objects", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const next = random(seed);
      const table = new Map(
        Array.from({ length: 6 }, (_, o) => [
          `o${o}`,
          new Set(["a", "b", "c", "d", "e"].filter(() => next(2) === 0)),
        ]),
      );
      const expected = new Set<string>();
      for (let mask = 1; mask < 2 ** table.size; mask += 1) {
        const group = [...table].filter((_, i) => mask & (1 << i)).map(([, set]) => set);
        const intent = ["a", "b", "c", "d", "e"].filter((x) => group.every((set) => set.has(x)));
        const extent = [...table].filter(([, set]) => intent.every((x) => set.has(x)));
        if (extent.length >= 3) expected.add(`${extent.map(([o]) => o)}|${intent}`);
      }
      const found = formalConcepts(table, 3).map((c) => `${c.extent}|${[...c.intent].sort()}`);
      expect(new Set(found)).toEqual(expected);
      expect(found).toHaveLength(expected.size);
    }
  });
});

describe("event hypergraph", () => {
  it("gives a common actor less weight the more events it has, and pairs events, not actors", () => {
    const result = adamicAdarPairs(
      new Map([
        ["E1", new Set(["RARE", "HUB"])],
        ["E2", new Set(["RARE", "HUB"])],
        ["E3", new Set(["HUB", "ALONE"])],
      ]),
    );
    expect(result.map((p) => [p.a, p.b, p.shared])).toEqual([
      ["E1", "E2", ["HUB", "RARE"]],
      ["E1", "E3", ["HUB"]],
      ["E2", "E3", ["HUB"]],
    ]);
    expect(result[0]?.weight).toBeCloseTo(1 / Math.log(3) + 1 / Math.log(2));
    expect(result[1]?.weight).toBeCloseTo(1 / Math.log(3));
  });
});

describe("verification queue", () => {
  const items = [
    { id: "old", covers: [] },
    { id: "small", covers: ["a"] },
    { id: "large", covers: ["a", "b", "c"] },
    { id: "other", covers: ["d", "e"] },
  ];
  it("takes what adds most, and the oldest at its turn", () => {
    expect(verificationQueue(items, 4, 3).map((q) => [q.id, q.reason, q.adds])).toEqual([
      ["large", "coverage", ["a", "b", "c"]],
      ["other", "coverage", ["d", "e"]],
      ["old", "arrival", []],
      ["small", "coverage", []],
    ]);
  });
  it("covers more than the order of arrival on the public events", async () => {
    const chosen = (await run("verification_queue")).flatMap((c) => c.refs);
    expect(new Set(chosen).size).toBe(chosen.length);
    const byId = new Map(dataset.events.map((e) => [e.id, e]));
    const covered = (ids: readonly string[]) =>
      new Set(
        ids.flatMap((id) => {
          const e = byId.get(id);
          return e ? [...e.themes, ...e.places, ...e.sources, e.date.start.slice(0, 4)] : [];
        }),
      ).size;
    const arrival = dataset.events
      .filter((e) => e.record_type === "event" && e.review.status === "imported_unreviewed")
      .map((e) => e.id)
      .sort((a, b) => a.localeCompare(b));
    expect(covered(chosen.slice(0, 10))).toBeGreaterThan(covered(arrival.slice(0, 10)));
  });
});

describe("structural generators on the public data", () => {
  const persons = personIndex(canonical);
  const events = new Set(canonical.events.map((e) => e.id));
  const open = new Set(Object.values(dataset).flatMap((list) => list.map((r) => r.id)));
  const personRelationships = new Set(
    canonical.relationships
      .filter((r) => persons.isPerson(r.subject) || persons.isPerson(r.object))
      .map((r) => r.id),
  );
  const clean = (result: { question: string; refs: string[]; evidences?: string[] }) => {
    expect(result.question.endsWith("?")).toBe(true);
    expect(persons.names(result.question), result.question).toBe(false);
    for (const id of [...result.refs, ...(result.evidences ?? [])]) {
      expect(persons.isPerson(id), id).toBe(false);
      expect(personRelationships.has(id), id).toBe(false);
      if (events.has(id)) expect(persons.touchesPerson(id), id).toBe(false);
    }
  };

  it.each(STRUCTURAL_METHODS)("%s: questions with their records, no person", async (method) => {
    const candidates = await run(method);
    expect(candidates.length).toBeGreaterThan(0);
    for (const c of candidates) {
      clean(c);
      expect(c.evidences?.length).toBeGreaterThan(0);
      expect(c.alternative_explanations?.length).toBeGreaterThan(0);
      expect(c.falsifiers?.length).toBeGreaterThan(0);
      expect(c.visibility).toBe("private");
      for (const id of [...c.refs, ...(c.evidences ?? [])]) expect(open.has(id), id).toBe(true);
    }
    expect(new Set(candidates.map((c) => c.dedup_key)).size).toBe(candidates.length);
    // Without injected data the generator applies the publication gate by itself.
    expect(await createStructuralGenerator(method).generate(CTX)).toEqual(candidates);
  });
  it("groups at least 3 events, and uses techniques when there are some", async () => {
    const groups = await run("concept_recurrence");
    for (const c of groups)
      expect(c.refs.filter((id) => events.has(id)).length).toBeGreaterThanOrEqual(3);
    const target = groups[0]?.refs.filter((id) => events.has(id)) ?? [];
    const withTechnique = await run("concept_recurrence", {
      dataset,
      techniquesOf: (id) => (target.includes(id) ? ["T-TEST"] : []),
    });
    expect(withTechnique.some((c) => c.question.includes("technique T-TEST"))).toBe(true);
  });
  it("never asks about a pair that a source forbids to join", async () => {
    const [bridge] = await run("critical_bridges");
    const [a, b] = bridge?.refs.filter((id) => !/^G-\d/.test(id)) ?? [];
    if (!a || !b) throw new Error("no bridge");
    const inferenceRegistry = {
      registry: "forbidden-inferences",
      version: 1,
      as_of_commit: "0000000",
      notes: [],
      caveat_classifications: [],
      forbidden_inferences: [{ id: "FI-999", pairs: [[a, b]], lifted: null }],
    } as unknown as NonNullable<StructuralDeps["inferenceRegistry"]>;
    const left = await run("critical_bridges", { dataset, inferenceRegistry });
    expect(left.some((c) => c.refs.includes(a) && c.refs.includes(b))).toBe(false);
  });
  it("runs in shadow and enqueues nothing", async () => {
    const result = await runGeneratorRegistry(CTX, { dataset });
    for (const method of STRUCTURAL_METHODS) {
      const metric = result.metrics.find((m) => m.id === method);
      expect(metric).toMatchObject({ activation: "shadow", eligible_for_promotion: false });
      expect(result.active_candidates.some((c) => c.method === method)).toBe(false);
    }
  });
  it("gives the Laboratory totals only", () => {
    const text = JSON.stringify(structuralCounts({ dataset }));
    expect(text.replace(/"[a-z_]+":|[{},]|\d/g, "")).toBe("");
  });
  it("keeps a stored sample within its contract and without persons", () => {
    const file = repoPath("docs/discovery/samples/structural-v1.json");
    const sample = StructuralSampleSchema.parse(JSON.parse(readFileSync(file, "utf8")));
    expect(sample.methods.map((m) => m.id)).toEqual([...STRUCTURAL_METHODS]);
    for (const m of sample.methods) {
      expect(m.results.length).toBe(Math.min(m.total, SAMPLE_SIZE));
      // Data change after a sample is taken: only what must never be true is checked.
      for (const r of m.results) {
        expect(persons.names(r.question)).toBe(false);
        expect([...r.refs, ...r.evidences].some(persons.isPerson)).toBe(false);
      }
    }
  });
});
