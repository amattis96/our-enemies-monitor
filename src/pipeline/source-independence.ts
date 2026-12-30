import type { Source } from "../model/index.ts";
import { editorialGroups } from "./editorial-groups.ts";

/** Words that never tell two publishers apart. */
const PUBLISHER_NOISE = new Set(
  "the of and for via by di del della dell e il la le de du des et".split(" "),
);
const publisherWords = (name: string) =>
  new Set(
    (
      name
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu) ?? []
    ).filter((word) => !PUBLISHER_NOISE.has(word)),
  );
/** Also true for "Reuters" and "Reuters via X": the second text is a copy of the first. */
function samePublisher(a: string, b: string): boolean {
  const [x, y] = [publisherWords(a), publisherWords(b)];
  return x.isSubsetOf(y) || y.isSubsetOf(x);
}
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");
const sameSite = (a: string, b: string) => a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);

/** The source and everything it is a copy or rewrite of. */
function copiesOf(source: Source, byId: ReadonlyMap<string, Source>): Set<string> {
  const seen = new Set<string>();
  const queue = [source.id];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue;
    seen.add(id);
    queue.push(...(byId.get(id)?.derived_from ?? []));
  }
  return seen;
}

/** Outlets of one group, or an agency and its reprint, are one origin. */
export function editorialRelation(a: Source, b: Source): "same" | "unknown" | "distinct" {
  const [x, y] = [editorialGroups(a), editorialGroups(b)];
  if (!x.isDisjointFrom(y)) return "same";
  // An owner name and a declared code cannot be compared.
  const kinds = (groups: ReadonlySet<string>) =>
    new Set([...groups].map((group) => group.startsWith("code:")));
  return kinds(x).isDisjointFrom(kinds(y)) ? "unknown" : "distinct";
}

/** Distinct origins among the sources whose group is known; copies and groups in common merge. */
export function knownOrigins(
  sources: readonly Source[],
  byId: ReadonlyMap<string, Source>,
): number {
  let origins: Set<string>[] = [];
  for (const source of sources) {
    const groups = editorialGroups(source);
    if (groups.size === 0) continue;
    let origin = new Set([...groups, ...[...copiesOf(source, byId)].map((id) => `source:${id}`)]);
    origins = origins.filter((known) => {
      if (known.isDisjointFrom(origin)) return true;
      origin = origin.union(known);
      return false;
    });
    origins.push(origin);
  }
  return origins.length;
}

/**
 * Two external sources from different publishers, groups and sites, neither a copy of the other.
 * An unknown group does not refuse here: only a new release does (release rules on the diff).
 */
export function independentSources(
  primary: Source,
  other: Source,
  url: string,
  byId: ReadonlyMap<string, Source>,
): boolean {
  return (
    primary.type === "external_reference" &&
    other.type === "external_reference" &&
    !!primary.publisher &&
    !!other.publisher &&
    !samePublisher(primary.publisher, other.publisher) &&
    editorialRelation(primary, other) !== "same" &&
    copiesOf(primary, byId).isDisjointFrom(copiesOf(other, byId)) &&
    other.urls.some((u) => u.startsWith("https://") && !sameSite(hostOf(u), hostOf(url)))
  );
}
