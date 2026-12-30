import type { Flag } from "./diff.ts";

// Batch release by two providers. Protocol: docs/automation/BATCH_RELEASE.md.
// This file knows branches, lists and sizes; each record type checks its own rules.

type ReleaseKind = "events" | "relationships" | "articles" | "entities" | "hypotheses";
export const BATCH_LIMITS: Readonly<Record<ReleaseKind, number>> = {
  events: 10,
  relationships: 25,
  articles: 1,
  entities: 25,
  hypotheses: 10,
};

const isRelationship = (id: string) => /^G-\d{4}$/.test(id);
/** Entities and hypotheses: their IDs carry no dash. */
const isNode = (id: string) => /^[A-Z][A-Z0-9_]*$/.test(id);
const eventNumber = (id: string) => Number(/^EXT-(\d{3})$/.exec(id)?.[1] ?? Number.NaN);
const PILOT = new Set(
  [466, 467, 468, 469, 471, 472, 474, 475, 476, 477, 478, 479].map((n) => `G-0${n}`),
);

/** Records each programme branch may release. A branch absent here releases nothing in a batch. */
const LISTS: readonly { job: RegExp; accepts: (id: string, n: string) => boolean }[] = [
  { job: /^e([1-6])$/, accepts: (id) => eventNumber(id) > 34 },
  { job: /^e(7)$/, accepts: (id) => eventNumber(id) >= 1 && eventNumber(id) <= 34 },
  {
    job: /^e(8)$/,
    accepts: (id) => (eventNumber(id) >= 1 && eventNumber(id) <= 34) || isNode(id),
  },
  { job: /^i([1-8])$/, accepts: (id, n) => id === `ART-010${n}` },
  { job: /^a(4)$/, accepts: (id) => PILOT.has(id) },
  { job: /^l([1-4])$/, accepts: isRelationship },
  { job: /^n(5)$/, accepts: (id) => eventNumber(id) > 34 || isRelationship(id) },
];

export type ReleaseBatch = { accepts: (id: string) => boolean };

export function releaseBatch(branch: string): ReleaseBatch | null {
  const job = /^agent\/prog-([a-z]\d)$/.exec(branch)?.[1] ?? "";
  for (const list of LISTS) {
    const n = list.job.exec(job)?.[1];
    if (n) return { accepts: (id) => list.accepts(id, n) };
  }
  return null;
}

const KINDS: readonly { kind: ReleaseKind; path: RegExp }[] = [
  { kind: "events", path: /^data\/events\/(EXT-\d{3})\.json$/ },
  { kind: "relationships", path: /^data\/relationships\/(G-\d{4})\.json$/ },
  { kind: "entities", path: /^data\/entities\/([A-Z][A-Z0-9_]*)\.json$/ },
  { kind: "hypotheses", path: /^data\/hypotheses\/(H\d{2,3})\.json$/ },
  { kind: "articles", path: /^content\/articles\/(ART-\d{4})\.(?:it|en)\.md$/ },
];

/**
 * Rules of the batch as a whole: one record type, within its size, and no other
 * file. A branch that releases nothing is an ordinary branch.
 */
export function batchFlags(
  branch: string,
  touched: readonly string[],
  released: ReadonlySet<string>,
): Flag[] {
  if (!releaseBatch(branch) || released.size === 0) return [];
  const flags: Flag[] = [];
  const block = (id: string, message: string) =>
    flags.push({ id, message, severity: "error", waivable: false });
  const byKind = new Map<ReleaseKind, Set<string>>();
  for (const file of touched) {
    const match = KINDS.flatMap(({ kind, path }) => {
      const id = path.exec(file)?.[1];
      return id && released.has(id) ? [{ kind, id }] : [];
    })[0];
    if (!match) {
      block(file, "A batch release changes only the records it releases");
      continue;
    }
    byKind.set(match.kind, (byKind.get(match.kind) ?? new Set()).add(match.id));
  }
  if (byKind.size > 1)
    block(branch, `A batch releases one record type, not ${[...byKind.keys()].join(" and ")}`);
  for (const [kind, ids] of byKind)
    if (ids.size > BATCH_LIMITS[kind])
      block(branch, `Batch of ${ids.size} ${kind}: at most ${BATCH_LIMITS[kind]} per PR`);
  return flags;
}
