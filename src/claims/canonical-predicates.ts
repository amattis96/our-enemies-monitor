import { z } from "zod";
import type { Relationship } from "../model/schemas.ts";
import {
  ENTITY_KINDS,
  type EntityKind,
  RELATION_CLASS_GROUP,
  RELATION_GROUPS,
  type RelationGroup,
} from "../model/vocabularies.ts";

/**
 * PK-06C: Canonical predicate taxonomy, mapping metadata, and strict non-forcing rules.
 *
 * Non-forcing rule: no normalization may alter the substance of a statement:
 * - funding != control
 * - co-presence != collaboration
 * - accusation != commission
 * - political_support != coordination
 * - accusation, formal charge, attribution and conviction are four different statements
 * - being the target, the place or the topic of an act is not a role in it
 *
 * Direction: every predicate reads subject -> object as a sentence. A record that
 * states it the other way round (`OFAC SANCTIONING_AUTHORITY TL-0014`) keeps its
 * endpoints and sets `predicate_mapping.inverted`.
 *
 * Relationships with `classification_status === "unmapped"` (or `"needs_review"`)
 * are excluded from automatic inferences until reviewed.
 */

export const CLASSIFICATION_STATUSES = ["mapped", "unmapped", "needs_review"] as const;
export type ClassificationStatus = (typeof CLASSIFICATION_STATUSES)[number];

export const PREDICATE_DIRECTIONS = ["directed", "bidirectional", "undirected"] as const;
export type PredicateDirection = (typeof PREDICATE_DIRECTIONS)[number];

export const NODE_KINDS = [...ENTITY_KINDS, "event"] as const;
export type NodeKind = EntityKind | "event";

/** 1.1.0: target, topic, issuer, place, sanction; formal charge, attribution and conviction apart. */
export const MAPPING_VERSION = "1.1.0";

export type CanonicalPredicateSpec = {
  readonly id: string;
  readonly direction: PredicateDirection;
  readonly allowed_subjects: readonly NodeKind[];
  readonly allowed_objects: readonly NodeKind[];
  readonly relation_group: RelationGroup;
  readonly description: string;
};

const ALL_ACTORS: readonly NodeKind[] = [
  "state",
  "institution",
  "person",
  "organization",
  "company",
  "asset",
];

const ALL_NODES: readonly NodeKind[] = [...ALL_ACTORS, "event"];

export const CANONICAL_PREDICATE_TAXONOMY = {
  PARTICIPATED_IN: {
    id: "PARTICIPATED_IN",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ["event"],
    relation_group: "participation",
    description: "Presence or role at an event; does not imply control or coordination.",
  },
  CO_PRESENT_AT: {
    id: "CO_PRESENT_AT",
    direction: "bidirectional",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_ACTORS,
    relation_group: "participation",
    description: "Co-presence at the same event or venue; does not imply collaboration.",
  },
  FUNDED: {
    id: "FUNDED",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_NODES,
    relation_group: "financial",
    description: "Financial transfer, grant, or funding; does not imply operational control.",
  },
  CONTROLLED: {
    id: "CONTROLLED",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_NODES,
    relation_group: "control",
    description: "Documented operational, ownership, or governance control.",
  },
  OWNED: {
    id: "OWNED",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ["company", "asset", "organization"],
    relation_group: "control",
    description: "Legal or beneficial ownership.",
  },
  COLLABORATED_WITH: {
    id: "COLLABORATED_WITH",
    direction: "bidirectional",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_ACTORS,
    relation_group: "influence_information",
    description: "Documented joint operational or organizational collaboration.",
  },
  ACCUSED_OF: {
    id: "ACCUSED_OF",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    // Only an act: with an actor here, "authority accuses actor" would pass read backwards.
    allowed_objects: ["event"],
    relation_group: "institutional",
    description:
      "The subject is the accused and the object is the alleged act, never the accuser. Public accusation without a formal charge; does not establish commission.",
  },
  CHARGED_WITH: {
    id: "CHARGED_WITH",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ["event"],
    relation_group: "institutional",
    description:
      "The subject is the person or body formally charged, the object the act or the proceeding. A charge is not a conviction.",
  },
  CONVICTED_OF: {
    id: "CONVICTED_OF",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ["event"],
    relation_group: "institutional",
    description:
      "The subject was convicted by a court for the object. Requires E1; the instance and any appeal belong in the caveat.",
  },
  COMMISSIONED: {
    id: "COMMISSIONED",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_NODES,
    relation_group: "security_intelligence",
    description: "Established tasking or commission of an act.",
  },
  POLITICALLY_SUPPORTED: {
    id: "POLITICALLY_SUPPORTED",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_ACTORS,
    relation_group: "influence_information",
    description: "Public political endorsement or rhetorical support; does not imply coordination.",
  },
  COORDINATED_WITH: {
    id: "COORDINATED_WITH",
    direction: "bidirectional",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_ACTORS,
    relation_group: "security_intelligence",
    description: "Documented operational coordination between actors.",
  },
  ATTRIBUTED_BY_AUTHORITY: {
    id: "ATTRIBUTED_BY_AUTHORITY",
    direction: "directed",
    allowed_subjects: ["state", "institution"],
    allowed_objects: ALL_NODES,
    relation_group: "institutional",
    description:
      "The subject is the authority that attributes, never the attributed actor; distinct from judicially established fact.",
  },
  ATTRIBUTED_TO: {
    id: "ATTRIBUTED_TO",
    direction: "directed",
    allowed_subjects: ["event"],
    allowed_objects: ALL_ACTORS,
    relation_group: "institutional",
    description:
      "The object is the actor an authority holds responsible for the act in the subject; not a charge and not a conviction.",
  },
  SUPPLIED: {
    id: "SUPPLIED",
    direction: "directed",
    allowed_subjects: ALL_ACTORS,
    allowed_objects: ALL_ACTORS,
    relation_group: "economic_dependency",
    description: "Provision of goods, energy, raw materials, or technology.",
  },
  TARGETED: {
    id: "TARGETED",
    direction: "directed",
    allowed_subjects: ALL_NODES,
    allowed_objects: ALL_ACTORS,
    relation_group: "security_intelligence",
    description:
      "The object is the target stated by the source; it gives the target no active role and does not state damage.",
  },
  ABOUT: {
    id: "ABOUT",
    direction: "directed",
    allowed_subjects: ["event"],
    allowed_objects: ALL_ACTORS,
    relation_group: "context",
    description: "The act or document deals with the object; it states no role or responsibility.",
  },
  ISSUED_BY: {
    id: "ISSUED_BY",
    direction: "directed",
    allowed_subjects: ["event", "asset"],
    allowed_objects: ["state", "institution", "organization"],
    relation_group: "institutional",
    description:
      "The act or document was issued by the object, which answers for its content only.",
  },
  LOCATED_IN: {
    id: "LOCATED_IN",
    direction: "directed",
    allowed_subjects: ["event", "organization", "company", "asset"],
    allowed_objects: ["state", "asset"],
    relation_group: "context",
    description: "Place of the act or asset; never the responsibility of the place.",
  },
  SANCTIONED_BY: {
    id: "SANCTIONED_BY",
    direction: "directed",
    allowed_subjects: ALL_NODES,
    allowed_objects: ["state", "institution"],
    relation_group: "institutional",
    description:
      "The object is the authority that adopted the restrictive measure or designation in the subject; an administrative measure is not a conviction.",
  },
} as const satisfies Record<string, CanonicalPredicateSpec>;

export type CanonicalPredicateId = keyof typeof CANONICAL_PREDICATE_TAXONOMY;
export const CANONICAL_PREDICATES = Object.keys(CANONICAL_PREDICATE_TAXONOMY) as [
  CanonicalPredicateId,
  ...CanonicalPredicateId[],
];

/**
 * Forbidden substance-altering coercions (PK-06C non-forcing rule).
 * Each rule pairs an original semantic category (matched by predicate token)
 * with canonical predicates it must NEVER be forced into.
 */
export type NonForcingRuleId =
  | "funding_not_control"
  | "copresence_not_collaboration"
  | "accusation_not_commission"
  | "political_support_not_coordination"
  | "attribution_not_judgment"
  | "charge_not_conviction"
  | "sanction_not_conviction"
  | "place_or_target_not_role";

export type NonForcingRule = {
  readonly id: NonForcingRuleId;
  readonly sourcePattern: RegExp;
  readonly forbiddenTargets: readonly CanonicalPredicateId[];
  readonly reason: string;
};

export const NON_FORCING_RULES: readonly NonForcingRule[] = [
  {
    id: "funding_not_control",
    sourcePattern: /^(FUND|FINANC|PAY|GRANT|BRIBE|SUBSID|FINANZIAMENTO|PAGAMENTO)/i,
    forbiddenTargets: ["CONTROLLED", "OWNED"],
    reason: "Funding does not imply operational control or ownership.",
  },
  {
    id: "copresence_not_collaboration",
    sourcePattern: /^(CO_PRESEN|PRESEN|PARTICIPAT|ATTEND|MEETING|PARTECIPAZIONE)/i,
    forbiddenTargets: ["COLLABORATED_WITH", "COORDINATED_WITH"],
    reason:
      "Co-presence or participation at an event does not imply collaboration or coordination.",
  },
  {
    id: "accusation_not_commission",
    sourcePattern: /^(ACCUS|ALLEG|INDICT|CHARG|SUSPECT|DENUNCIA|ACCUSA)/i,
    forbiddenTargets: ["COMMISSIONED", "CONTROLLED"],
    reason: "An accusation or allegation does not establish commission.",
  },
  {
    id: "political_support_not_coordination",
    sourcePattern: /^(POLITICAL_SUPPORT|POLITICALLY_SUPPORT|ENDORS|SOSTEGNO_POLITICO|APPOGGIO)/i,
    forbiddenTargets: ["COORDINATED_WITH", "COMMISSIONED", "CONTROLLED"],
    reason: "Political support does not imply operational coordination.",
  },
  {
    id: "charge_not_conviction",
    sourcePattern: /(^|_)(ACCUS|ALLEG|INDICT|CHARG|SUSPECT|INCRIMIN|IMPUTA|INDAGA|INVESTIGAT)/i,
    forbiddenTargets: ["CONVICTED_OF"],
    reason: "An accusation, an investigation or a charge is not a conviction.",
  },
  {
    id: "attribution_not_judgment",
    sourcePattern: /(^|_)(ATTRIBU|INDICAT[OA])/i,
    forbiddenTargets: ["CHARGED_WITH", "CONVICTED_OF"],
    reason: "An institutional attribution is neither a formal charge nor a conviction.",
  },
  {
    id: "sanction_not_conviction",
    sourcePattern: /(^|_)(SANCTION|SANZION)/i,
    forbiddenTargets: ["CHARGED_WITH", "CONVICTED_OF"],
    reason: "An administrative sanction is neither a formal charge nor a conviction.",
  },
  {
    id: "place_or_target_not_role",
    sourcePattern: /^(LOCATION|TARGET|INITIAL_TARGET|TOPIC_OF)/i,
    forbiddenTargets: [
      "PARTICIPATED_IN",
      "ATTRIBUTED_TO",
      "ACCUSED_OF",
      "CHARGED_WITH",
      "CONVICTED_OF",
      "COMMISSIONED",
      "CONTROLLED",
    ],
    reason: "Being the place, the target or the topic of an act is not a role in it.",
  },
];

export const PredicateMappingRecord = z.strictObject({
  original_predicate: z
    .string()
    .min(1)
    .describe("Original predicate from the corpus, preserved verbatim."),
  canonical_predicate: z
    .enum(CANONICAL_PREDICATES)
    .nullable()
    .describe("Mapped canonical predicate ID, or null when unmapped or needs_review."),
  mapping_version: z
    .string()
    .min(1)
    .describe("Version of the canonical predicate mapping taxonomy used."),
  classification_status: z
    .enum(CLASSIFICATION_STATUSES)
    .describe("Classification status: mapped, unmapped, or needs_review."),
  direction: z
    .enum(PREDICATE_DIRECTIONS)
    .nullable()
    .describe("Directionality of the canonical predicate, or null when unmapped."),
  allowed_subjects: z
    .array(z.enum(NODE_KINDS))
    .describe("Allowed entity/event kinds for the subject endpoint."),
  allowed_objects: z
    .array(z.enum(NODE_KINDS))
    .describe("Allowed entity/event kinds for the object endpoint."),
  relation_group: z
    .enum(RELATION_GROUPS)
    .nullable()
    .describe("Display relation group of the canonical predicate, or null when unmapped."),
  non_forcing_note: z
    .string()
    .nullable()
    .describe("Note documenting any non-forcing boundary applied, or null when none."),
});
export type PredicateMappingRecord = z.infer<typeof PredicateMappingRecord>;

const EXACT_ORIGINAL_TO_CANONICAL: Record<
  string,
  { canonical: CanonicalPredicateId; note: string | null }
> = {
  PARTICIPATED_IN: { canonical: "PARTICIPATED_IN", note: null },
  PARTECIPAZIONE: {
    canonical: "PARTICIPATED_IN",
    note: "Participation only; never coerced to collaboration.",
  },
  CO_PRESENT_AT: {
    canonical: "CO_PRESENT_AT",
    note: "Co-presence only; never coerced to collaboration.",
  },
  FUNDED: { canonical: "FUNDED", note: "Funding only; never coerced to control." },
  FINANCED: { canonical: "FUNDED", note: "Funding only; never coerced to control." },
  FINANZIAMENTO: { canonical: "FUNDED", note: "Funding only; never coerced to control." },
  CONTROLLED: { canonical: "CONTROLLED", note: null },
  OWNED: { canonical: "OWNED", note: null },
  COLLABORATED_WITH: { canonical: "COLLABORATED_WITH", note: null },
  ACCUSED_OF: { canonical: "ACCUSED_OF", note: "Accusation only; never coerced to commission." },
  ALLEGED: { canonical: "ACCUSED_OF", note: "Accusation only; never coerced to commission." },
  COMMISSIONED: { canonical: "COMMISSIONED", note: null },
  POLITICALLY_SUPPORTED: {
    canonical: "POLITICALLY_SUPPORTED",
    note: "Political support only; never coerced to coordination.",
  },
  SOSTEGNO_POLITICO: {
    canonical: "POLITICALLY_SUPPORTED",
    note: "Political support only; never coerced to coordination.",
  },
  COORDINATED_WITH: { canonical: "COORDINATED_WITH", note: null },
  ATTRIBUTED_BY_AUTHORITY: { canonical: "ATTRIBUTED_BY_AUTHORITY", note: null },
  SUPPLIED: { canonical: "SUPPLIED", note: null },
  TARGETED: { canonical: "TARGETED", note: "Target only; no active role." },
  ABOUT: { canonical: "ABOUT", note: "Topic only; no role." },
  ISSUED_BY: { canonical: "ISSUED_BY", note: null },
  LOCATED_IN: { canonical: "LOCATED_IN", note: "Place only; never responsibility." },
  SANCTIONED_BY: { canonical: "SANCTIONED_BY", note: "Administrative measure only." },
  CHARGED_WITH: { canonical: "CHARGED_WITH", note: "Formal charge only; not a conviction." },
  ATTRIBUTED_TO: { canonical: "ATTRIBUTED_TO", note: "Attribution only; not a judgment." },
  CONVICTED_OF: { canonical: "CONVICTED_OF", note: null },
};

/**
 * Checks whether mapping `originalPredicate` to `canonicalPredicate` would violate
 * any PK-06C non-forcing rule. Returns the violated rule, or null if allowed.
 */
export function detectNonForcingViolation(
  originalPredicate: string,
  canonicalPredicate: CanonicalPredicateId,
): NonForcingRule | null {
  for (const rule of NON_FORCING_RULES) {
    if (
      rule.sourcePattern.test(originalPredicate) &&
      rule.forbiddenTargets.includes(canonicalPredicate)
    ) {
      return rule;
    }
  }
  return null;
}

/**
 * Asserts that a proposed canonical mapping does not violate any PK-06C non-forcing rule.
 * Throws an Error with the rule ID and reason if violated.
 */
export function assertNonForcing(
  originalPredicate: string,
  canonicalPredicate: CanonicalPredicateId,
): void {
  const violation = detectNonForcingViolation(originalPredicate, canonicalPredicate);
  if (violation) {
    throw new Error(
      `Non-forcing violation (${violation.id}): "${originalPredicate}" cannot be mapped to "${canonicalPredicate}". ${violation.reason}`,
    );
  }
}

/**
 * Classifies an original predicate into a PredicateMappingRecord.
 * Unknown predicates are preserved verbatim with `classification_status: "unmapped"`
 * and `canonical_predicate: null` (never guessed or forced).
 */
export function classifyPredicate(
  originalPredicate: string,
  options?: {
    overrideCanonical?: CanonicalPredicateId | null;
    needsReview?: boolean;
    mappingVersion?: string;
  },
): PredicateMappingRecord {
  const version = options?.mappingVersion ?? MAPPING_VERSION;
  const normalized = originalPredicate.trim().toUpperCase();

  if (options?.overrideCanonical) {
    assertNonForcing(normalized, options.overrideCanonical);
    const spec = CANONICAL_PREDICATE_TAXONOMY[options.overrideCanonical];
    return {
      original_predicate: originalPredicate,
      canonical_predicate: spec.id,
      mapping_version: version,
      classification_status: options.needsReview ? "needs_review" : "mapped",
      direction: spec.direction,
      allowed_subjects: [...spec.allowed_subjects],
      allowed_objects: [...spec.allowed_objects],
      relation_group: spec.relation_group,
      non_forcing_note: null,
    };
  }

  const exact = EXACT_ORIGINAL_TO_CANONICAL[normalized];
  if (exact && !options?.needsReview) {
    const spec = CANONICAL_PREDICATE_TAXONOMY[exact.canonical];
    return {
      original_predicate: originalPredicate,
      canonical_predicate: spec.id,
      mapping_version: version,
      classification_status: "mapped",
      direction: spec.direction,
      allowed_subjects: [...spec.allowed_subjects],
      allowed_objects: [...spec.allowed_objects],
      relation_group: spec.relation_group,
      non_forcing_note: exact.note,
    };
  }

  return unmappedPredicate(
    originalPredicate,
    version,
    options?.needsReview ? "needs_review" : "unmapped",
  );
}

function unmappedPredicate(
  originalPredicate: string,
  version: string,
  status: "unmapped" | "needs_review" = "unmapped",
): PredicateMappingRecord {
  return {
    original_predicate: originalPredicate,
    canonical_predicate: null,
    mapping_version: version,
    classification_status: status,
    direction: null,
    allowed_subjects: [],
    allowed_objects: [],
    relation_group: null,
    non_forcing_note: null,
  };
}

/**
 * Validates a PredicateMappingRecord against the taxonomy, entity types, and non-forcing rules.
 */
export function validatePredicateMapping(
  mapping: PredicateMappingRecord,
  endpoints?: { subjectKind: NodeKind; objectKind: NodeKind },
): string[] {
  const errors: string[] = [];
  if (mapping.classification_status === "mapped") {
    if (mapping.canonical_predicate === null) {
      errors.push(
        `${mapping.original_predicate}: mapped status requires a non-null canonical_predicate`,
      );
      return errors;
    }
    const violation = detectNonForcingViolation(
      mapping.original_predicate,
      mapping.canonical_predicate,
    );
    if (violation) {
      errors.push(`${mapping.original_predicate}: ${violation.id} (${violation.reason})`);
    }
    const spec: CanonicalPredicateSpec = CANONICAL_PREDICATE_TAXONOMY[mapping.canonical_predicate];
    if (endpoints) {
      if (!spec.allowed_subjects.includes(endpoints.subjectKind)) {
        errors.push(
          `${mapping.original_predicate}: subject kind "${endpoints.subjectKind}" is not allowed for ${spec.id}`,
        );
      }
      if (!spec.allowed_objects.includes(endpoints.objectKind)) {
        errors.push(
          `${mapping.original_predicate}: object kind "${endpoints.objectKind}" is not allowed for ${spec.id}`,
        );
      }
    }
  }
  return errors;
}

/**
 * PK-06C: Only `mapped` relationships are eligible for automatic inferences.
 * `unmapped` and `needs_review` relationships are strictly excluded until reviewed.
 */
export function isEligibleForAutomaticInference(mapping: PredicateMappingRecord): boolean {
  return mapping.classification_status === "mapped" && mapping.canonical_predicate !== null;
}

export type RelationshipLike = Pick<Relationship, "id" | "predicate" | "relation_class"> &
  Partial<Pick<Relationship, "predicate_mapping">>;

export type MappedRelationship<T extends RelationshipLike = RelationshipLike> = {
  relationship: T;
  mapping: PredicateMappingRecord;
  relation_group: RelationGroup;
};

/** Filters relationships for automatic inference, excluding any unmapped or needs_review ones. */
export function filterRelationshipsForInference<T extends RelationshipLike>(
  items: readonly MappedRelationship<T>[],
): MappedRelationship<T>[] {
  return items.filter((item) => isEligibleForAutomaticInference(item.mapping));
}

/**
 * Classification of a relationship: the reading recorded in `predicate_mapping`
 * when there is one, else the exact-match table. Unknown predicates are never forced.
 */
export function classifyRelationship<T extends RelationshipLike = RelationshipLike>(
  relationship: T,
): MappedRelationship<RelationshipLike> {
  const recorded = relationship.predicate_mapping;
  return {
    relationship,
    mapping: recorded
      ? recorded.canonical_predicate
        ? classifyPredicate(relationship.predicate, {
            overrideCanonical: recorded.canonical_predicate,
            mappingVersion: recorded.mapping_version,
          })
        : unmappedPredicate(relationship.predicate, recorded.mapping_version)
      : classifyPredicate(relationship.predicate),
    relation_group: RELATION_CLASS_GROUP[relationship.relation_class],
  };
}

/**
 * The relationship as its canonical predicate reads it: endpoints swapped when the
 * original states it the other way round. For algorithms only; records never change.
 */
export function canonicalDirection<
  T extends Pick<Relationship, "subject" | "object"> &
    Partial<Pick<Relationship, "predicate_mapping">>,
>(relationship: T): T {
  return relationship.predicate_mapping?.inverted
    ? { ...relationship, subject: relationship.object, object: relationship.subject }
    : relationship;
}

/** Problems of the recorded mapping of one relationship, given the kind of its endpoints. */
export function recordedMappingProblems(
  relationship: Pick<
    Relationship,
    "id" | "predicate" | "relation_class" | "subject" | "object" | "evidence_level"
  > &
    Partial<Pick<Relationship, "predicate_mapping">>,
  kindOf: (id: string) => NodeKind | undefined,
): string[] {
  const canonical = relationship.predicate_mapping?.canonical_predicate;
  if (!canonical) return [];
  const { subject, object } = canonicalDirection(relationship);
  const subjectKind = kindOf(subject);
  const objectKind = kindOf(object);
  if (!subjectKind || !objectKind) return [];
  const problems = validatePredicateMapping(classifyRelationship(relationship).mapping, {
    subjectKind,
    objectKind,
  });
  if (canonical === "CONVICTED_OF" && relationship.evidence_level !== "E1")
    problems.push(`${relationship.predicate}: CONVICTED_OF requires evidence level E1`);
  return problems;
}
