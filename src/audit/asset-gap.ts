import type { WithheldReason } from "../site/publication.ts";

/**
 * Where the records are between the archive and the public site, in counts only:
 * the output holds no ID of a record that is not public.
 */

/** Why a canonical record is not publishable: one class each, the first that applies. */
export const HELD_CLASSES = [
  "protected",
  "needs_review",
  "blocked_by_dependency",
  "other_gate",
  "undetermined",
] as const;
export type HeldClass = (typeof HELD_CLASSES)[number];

const CLASS_OF: Record<WithheldReason, Exclude<HeldClass, "undetermined">> = {
  person_lane_closed: "protected",
  person_primary_missing: "protected",
  person_primary_unregistered: "protected",
  person_check_incomplete: "protected",
  person_check_suspended: "protected",
  names_withheld_person: "protected",
  retraction_suspended: "protected",
  needs_review: "needs_review",
  pending_integration: "blocked_by_dependency",
  withheld_endpoint: "blocked_by_dependency",
  withheld_event: "blocked_by_dependency",
  invalid_source: "blocked_by_dependency",
  uncited_source_metadata: "blocked_by_dependency",
  missing_original_provenance: "other_gate",
  ai_release_unavailable: "other_gate",
  ai_release_ineligible: "other_gate",
  legacy_hypothesis_changed: "other_gate",
};

export function heldClass(reasons: readonly string[]): HeldClass {
  const classes = new Set(
    reasons.map((r): HeldClass => CLASS_OF[r as WithheldReason] ?? "undetermined"),
  );
  return HELD_CLASSES.find((c) => classes.has(c)) ?? "undetermined";
}

/** The article gate answers in words (`withheldReasons` in `src/site/articles.ts`): same classes. */
export function articleReason(text: string): WithheldReason | "unknown" {
  if (text.startsWith("names a person")) return "names_withheld_person";
  if (text === "review status needs_review") return "needs_review";
  if (text.endsWith("is withheld from the public site")) return "withheld_event";
  if (text.startsWith("dossier:") || text.startsWith("missing structured AI"))
    return "ai_release_ineligible";
  return "unknown";
}

export type AssetInput = {
  /** IDs on the measured commit. */
  canonical: readonly string[];
  /** IDs the publication gate lets through on the same commit. */
  publishable: readonly string[];
  /** Reasons of the held records, where the gate gives them. */
  reasons: ReadonlyMap<string, readonly string[]>;
  /** IDs found on other branches; null when they were not read. */
  branches: readonly string[] | null;
  /** IDs read from an export; null when it was not read or has no such list. */
  exported: readonly string[] | null;
};

export type AssetRow = {
  /** Denominator: distinct canonical IDs. `publishable` and the held classes add up to it. */
  canonical: number;
  publishable: number;
  held: Record<HeldClass, number>;
  /** Distinct IDs on some other branch and not here: proposals, open or abandoned. */
  only_on_branches: number | null;
  exported: number | null;
  /** Publishable here and missing from the export: merged but not published yet. */
  publishable_not_exported: number | null;
  /** In the export and no longer publishable here. */
  exported_not_publishable: number | null;
};

export function assetRow(input: AssetInput): AssetRow {
  const canonical = new Set(input.canonical);
  const publishable = new Set(input.publishable);
  for (const id of publishable)
    if (!canonical.has(id)) throw new Error("a publishable record is not canonical");
  const held = Object.fromEntries(HELD_CLASSES.map((c) => [c, 0])) as Record<HeldClass, number>;
  for (const id of canonical)
    if (!publishable.has(id)) held[heldClass(input.reasons.get(id) ?? [])] += 1;
  const exported = input.exported && new Set(input.exported);
  return {
    canonical: canonical.size,
    publishable: publishable.size,
    held,
    only_on_branches:
      input.branches && new Set(input.branches.filter((id) => !canonical.has(id))).size,
    exported: exported && exported.size,
    publishable_not_exported: exported && [...publishable].filter((id) => !exported.has(id)).length,
    exported_not_publishable: exported && [...exported].filter((id) => !publishable.has(id)).length,
  };
}
