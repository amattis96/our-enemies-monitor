import { COLLECTION_NAMES, type Dataset } from "../model/index.ts";
import { EU_MEMBER_STATES } from "../pipeline/baseline/places.ts";
import { CSV_ID_COLUMNS, parseCsv } from "./csv.ts";
import type { Withheld } from "./publication.ts";

/**
 * Leak guard for the machine-readable surface (packages, feeds, article index,
 * sitemap, JSON-LD; FABLE D A15). A withheld ID may legitimately occur inside
 * free text or a free field of a public record (an entity ID such as `AP` is
 * also a publisher name), so the guard looks for it only where an ID is
 * structural: a string under an ID-bearing key (or inside an array under one),
 * or a path-like string (`records/<ID>.json`, `.../events/<ID>/`, `#<ID>`).
 * Verbatim `provenance` rows are skipped (their `id` is a legacy row ID).
 */
const ID_KEYS = new Set([
  "id",
  "subject",
  "object",
  "events",
  "entities",
  "relationships",
  "hypotheses",
  "sources",
  "exposures",
  "cited_in",
  "reported_in",
]);

/** IDs of the withheld registry that are not also public IDs. */
export function withheldIdSet(withheld: readonly Withheld[], published: Dataset): Set<string> {
  const publicIds = new Set(COLLECTION_NAMES.flatMap((n) => published[n].map((r) => r.id)));
  return new Set(withheld.map((w) => w.id).filter((id) => !publicIds.has(id)));
}

const pathLike = (value: string) =>
  !/\s/.test(value) && (/[#]/.test(value) || /(\/|\.(json|md|html))$/.test(value));

const MEMBER_STATES = EU_MEMBER_STATES.join("|");
/** `paesi/<CC>/` or `paesi/<CC>.md` right after the origin, the site prefix and the language. */
const COUNTRY_ROUTE = new RegExp(
  `^((?:https?://[^/?#]+)?/?(?:[^/?#]+/)?(?:en/)?paesi/)(?:${MEMBER_STATES})(?=\\.md$|/|$)`,
);

/**
 * An address without the country code of a country page: there `DK` is the ISO
 * code of Denmark, not a record. Every other segment, the query and the
 * fragment stay, so `/entities/DK/` or `/paesi/DK/#DK` still name the record.
 */
export const withoutCountryCode = (address: string) => address.replace(COUNTRY_ROUTE, "$1");

/** Segments of an address that may name a record. */
export function pathIds(value: string): string[] {
  return withoutCountryCode(value)
    .split(/[/#?]/)
    .map((part) => part.replace(/(\.(it|en))?\.(json|md|html)$/, ""))
    .filter(Boolean);
}

/** Withheld IDs found in structural positions of a JSON value. */
export function leakedIds(value: unknown, withheld: ReadonlySet<string>): string[] {
  const found = new Set<string>();
  const visit = (node: unknown, key: string | null) => {
    if (typeof node === "string") {
      if (key !== null && ID_KEYS.has(key) && withheld.has(node)) found.add(node);
      if (pathLike(node)) for (const part of pathIds(node)) if (withheld.has(part)) found.add(part);
    } else if (Array.isArray(node)) {
      for (const item of node) visit(item, key);
    } else if (node && typeof node === "object") {
      for (const [k, item] of Object.entries(node)) {
        // `provenance` holds verbatim rows of the original files: their `id` is the
        // legacy row identifier (e.g. `EXT-001`), not a reference to a record.
        if (k !== "provenance") visit(item, k);
      }
    }
  };
  visit(value, null);
  return [...found].sort();
}

/** Withheld IDs in the ID columns of a CSV export (lists are `;`-joined). */
export function leakedInCsv(text: string, withheld: ReadonlySet<string>): string[] {
  const found = new Set<string>();
  for (const row of parseCsv(text)) {
    const ids = Object.fromEntries(
      Object.entries(row)
        .filter(([key]) => CSV_ID_COLUMNS.has(key))
        .map(([key, value]) => [key, value === "" ? [] : value.split(";")]),
    );
    for (const id of leakedIds(ids, withheld)) found.add(id);
  }
  return [...found].sort();
}

/** Withheld IDs among the `<loc>` URLs of a sitemap. */
export function leakedInSitemap(xml: string, withheld: ReadonlySet<string>): string[] {
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? "");
  return leakedIds(locs, withheld);
}
