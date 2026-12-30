/**
 * Structural methods (programme N1). Pure functions on graphs and sets: they
 * know nothing about records, persons or evidence. The generators that turn
 * them into questions are in `generators/structural.ts`.
 */

export type Edge = { id: string; u: string; v: string };
export type CutEdge<E extends Edge = Edge> = E & {
  /** Nodes on the two sides once the edge is removed. */
  sides: [number, number];
  /** Pairs of nodes that lose their only connection. */
  separated_pairs: number;
};

/**
 * Bridges and articulation points (Tarjan). Parallel edges are never bridges:
 * two records between the same nodes support each other's connection.
 */
export function cutStructure<E extends Edge>(
  edges: readonly E[],
): { bridges: CutEdge<E>[]; articulations: Map<string, number> } {
  const adjacent = new Map<string, { to: string; edge: E }[]>();
  const link = (from: string, to: string, edge: E) =>
    adjacent.set(from, [...(adjacent.get(from) ?? []), { to, edge }]);
  for (const edge of edges) {
    link(edge.u, edge.v, edge);
    if (edge.u !== edge.v) link(edge.v, edge.u, edge);
  }

  const entered = new Map<string, number>();
  const bridges: CutEdge<E>[] = [];
  /** Parts the component falls into when the node is removed. */
  const articulations = new Map<string, number>();

  const visit = (
    node: string,
    via: E | null,
    found: { edge: E; below: number }[],
  ): { low: number; size: number } => {
    const time = entered.size;
    entered.set(node, time);
    let low = time;
    let size = 1;
    let parts = via === null ? 0 : 1;
    for (const { to, edge } of adjacent.get(node) ?? []) {
      if (edge === via) continue;
      const seen = entered.get(to);
      if (seen !== undefined) {
        low = Math.min(low, seen);
        continue;
      }
      const child = visit(to, edge, found);
      size += child.size;
      low = Math.min(low, child.low);
      if (child.low >= time) parts += 1;
      if (child.low > time) found.push({ edge, below: child.size });
    }
    if (parts > 1) articulations.set(node, parts);
    return { low, size };
  };

  for (const node of adjacent.keys()) {
    if (entered.has(node)) continue;
    const found: { edge: E; below: number }[] = [];
    const { size } = visit(node, null, found);
    for (const { edge, below } of found)
      bridges.push({
        ...edge,
        sides: [below, size - below],
        separated_pairs: below * (size - below),
      });
  }
  return { bridges, articulations };
}

export type FormalConcept = { extent: string[]; intent: string[] };

/**
 * Formal concepts with at least `minExtent` objects (Close-by-One). Each one is
 * a maximal group of objects with the maximal set of attributes they share.
 */
export function formalConcepts(
  context: ReadonlyMap<string, ReadonlySet<string>>,
  minExtent: number,
): FormalConcept[] {
  const attributes = [...new Set([...context.values()].flatMap((set) => [...set]))].sort();
  const shared = (objects: readonly string[]) =>
    new Set(attributes.filter((a) => objects.every((o) => context.get(o)?.has(a))));
  const concepts: FormalConcept[] = [];

  const extend = (extent: readonly string[], intent: ReadonlySet<string>, from: number): void => {
    concepts.push({ extent: [...extent].sort(), intent: [...intent] });
    for (let j = from; j < attributes.length; j += 1) {
      const attribute = attributes[j] as string;
      if (intent.has(attribute)) continue;
      const objects = extent.filter((o) => context.get(o)?.has(attribute));
      if (objects.length < minExtent) continue;
      const closed = shared(objects);
      // The same concept is reached from several attributes: keep the first one only.
      if (attributes.slice(0, j).some((a) => closed.has(a) && !intent.has(a))) continue;
      extend(objects, closed, j + 1);
    }
  };
  const objects = [...context.keys()];
  if (minExtent >= 1 && objects.length >= minExtent) extend(objects, shared(objects), 0);
  return concepts;
}

export type HyperedgePair = { a: string; b: string; shared: string[]; weight: number };

/**
 * Pairs of hyperedges (events) with a common member (actor), weighted with
 * Adamic-Adar: a member of many events says little about any two of them. The
 * event stays one link among all its actors: no pair of actors is produced.
 */
export function adamicAdarPairs(
  incidence: ReadonlyMap<string, ReadonlySet<string>>,
): HyperedgePair[] {
  const events = new Map<string, string[]>();
  for (const [event, members] of incidence)
    for (const member of members) events.set(member, [...(events.get(member) ?? []), event]);

  const pairs = new Map<string, HyperedgePair>();
  for (const [member, list] of [...events].sort(([a], [b]) => a.localeCompare(b))) {
    const sorted = [...list].sort();
    for (const [i, a] of sorted.entries())
      for (const b of sorted.slice(i + 1)) {
        const key = JSON.stringify([a, b]);
        const pair = pairs.get(key) ?? { a, b, shared: [], weight: 0 };
        pair.shared.push(member);
        pair.weight += 1 / Math.log(sorted.length);
        pairs.set(key, pair);
      }
  }
  return [...pairs.values()].sort(
    (x, y) => y.weight - x.weight || x.a.localeCompare(y.a) || x.b.localeCompare(y.b),
  );
}

export type QueueEntry = {
  id: string;
  reason: "coverage" | "arrival";
  /** What the item adds to the items chosen before it. */
  adds: string[];
};

/**
 * Verification queue: greedy choice of the item that adds most to what is
 * already covered, which reaches at least 1 - 1/e of the best coverage for
 * equal costs. One place in `arrivalEvery` goes to the oldest item still
 * waiting, so that no item waits for ever; the guarantee holds for the others.
 * `items` are in order of arrival.
 */
export function verificationQueue(
  items: readonly { id: string; covers: readonly string[] }[],
  size: number,
  arrivalEvery = 4,
): QueueEntry[] {
  const waiting = [...items];
  const covered = new Set<string>();
  const queue: QueueEntry[] = [];
  const adds = (item: { covers: readonly string[] }) => [
    ...new Set(item.covers.filter((c) => !covered.has(c))),
  ];
  while (queue.length < size && waiting.length > 0) {
    const arrival = arrivalEvery > 0 && (queue.length + 1) % arrivalEvery === 0;
    let best = 0;
    if (!arrival)
      for (let i = 1; i < waiting.length; i += 1)
        if (adds(waiting[i] as never).length > adds(waiting[best] as never).length) best = i;
    const [item] = waiting.splice(best, 1);
    if (!item) break;
    const added = adds(item).sort();
    for (const c of added) covered.add(c);
    queue.push({ id: item.id, reason: arrival ? "arrival" : "coverage", adds: added });
  }
  return queue;
}
