import type { Source } from "../model/index.ts";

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

/** Two external sources from different publishers, groups and sites, neither a copy of the other. */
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
    (!primary.editorial_group || primary.editorial_group !== other.editorial_group) &&
    copiesOf(primary, byId).isDisjointFrom(copiesOf(other, byId)) &&
    other.urls.some((u) => u.startsWith("https://") && !sameSite(hostOf(u), hostOf(url)))
  );
}
