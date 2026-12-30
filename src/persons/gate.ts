import { type Dataset, type Entity, PersonClaimSchema, type Relationship } from "../model/index.ts";
import { decidePersonClaim, type Outcome } from "./guard.ts";

/**
 * The person guard applied to whole relationships. The publication gate is its
 * only caller that withholds; the read model asks it again for notices, so
 * site, exports, feed, search and MCP cannot disagree.
 */

/**
 * Day the statuses are evaluated on (UTC). Suspension by expiry needs a clock:
 * the same commit built on a later day may withhold more. `OEM_PUBLICATION_DAY`
 * reproduces an earlier build.
 */
export function publicationDay(): string {
  return process.env.OEM_PUBLICATION_DAY || new Date().toISOString().slice(0, 10);
}

export type PersonCheck = {
  /** `pending`: an original record whose fields have not been recorded yet. */
  outcome: Outcome | "pending";
  indexable: boolean;
  reasons: string[];
  /** Oldest check among the statements. */
  checked_at: string | null;
  /** Earliest due date among the statements. */
  next_check: string | null;
};

const SEVERITY = ["publish", "publish_notice", "suspend", "hold"] as const;

export const isGraphDerived = (r: Pick<Relationship, "person_claims">): boolean =>
  r.person_claims?.some((claim) => claim.link_origin === "graph_derived") ?? false;

/** Check of a relationship, or null when it concerns no person. The worst statement decides. */
export function checkPersons(
  r: Relationship,
  isPerson: (id: string) => boolean,
  today: string,
): PersonCheck | null {
  const claims = r.person_claims ?? [];
  const persons = [...new Set([r.subject, r.object])].filter(isPerson);
  if (persons.length === 0 && claims.length === 0) return null;
  const blank = { indexable: false, checked_at: null, next_check: null };
  if (claims.length === 0 && r.review.status === "imported_unreviewed")
    return { ...blank, outcome: "pending", reasons: ["check_in_progress"] };
  if (persons.some((id) => !claims.some((claim) => claim.id === id)))
    return { ...blank, outcome: "hold", reasons: ["person_claim_missing"] };

  if (claims.some((claim) => !PersonClaimSchema.safeParse(claim).success))
    return { ...blank, outcome: "hold", reasons: ["invalid_claim"] };

  const decisions = claims.map((claim) => decidePersonClaim(claim, today));
  const dates = (values: (string | null)[]) => values.filter((v) => v !== null).sort()[0] ?? null;
  return {
    outcome: SEVERITY[Math.max(...decisions.map((d) => SEVERITY.indexOf(d.outcome)))] ?? "hold",
    indexable: decisions.every((d) => d.indexable),
    reasons: [...new Set(decisions.flatMap((d) => d.reasons))].sort(),
    checked_at: dates(claims.map((claim) => claim.checked_at)),
    next_check: dates(decisions.map((d) => d.next_check)),
  };
}

export const isBlocked = (check: PersonCheck | null): boolean =>
  check?.outcome === "hold" || check?.outcome === "suspend";

/** The person appears in this relationship only as a target or an injured party. */
export const isVictimIn = (r: Relationship, id: string): boolean =>
  r.person_claims?.some((claim) => claim.id === id && claim.role === "victim_or_target") ?? false;

const fold = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const namesOf = (person: Entity) =>
  [person.name.it, person.name.en, ...(person.aliases ?? []).map((a) => a.name)].flatMap((n) =>
    n ? [fold(n).trim()] : [],
  );
const surnameOf = (name: string) => name.split(/\s+/).at(-1) ?? "";
const matcher = (terms: readonly string[]): ((text: string) => boolean) => {
  const list = [...new Set(terms)].filter((t) => t.length >= 4);
  if (list.length === 0) return () => false;
  const source = list.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, "u");
  return (text) => pattern.test(fold(text));
};

/** True for a text with the full name or an alias of one of these persons. */
export const namesAny = (persons: readonly Entity[]): ((text: string) => boolean) =>
  matcher(persons.flatMap(namesOf));

/** As `namesAny`, with surnames too: only for texts already tied to the person. */
export const mentionsAny = (persons: readonly Entity[]): ((text: string) => boolean) =>
  matcher(persons.flatMap((p) => namesOf(p).flatMap((name) => [name, surnameOf(name)])));

/** Persons of the canonical data that are not public. Their names must appear on no surface. */
export function hiddenPersons(
  canonical: Pick<Dataset, "entities">,
  published: Pick<Dataset, "entities">,
): Entity[] {
  const shown = new Set(published.entities.map((e) => e.id));
  return canonical.entities.filter((e) => e.kind === "person" && !shown.has(e.id));
}
