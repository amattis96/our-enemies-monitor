import { z } from "zod";
import { CANONICAL_PREDICATES, detectNonForcingViolation } from "../claims/canonical-predicates.ts";
import { type PersonClaim, PersonClaimSchema } from "./person-claim.ts";
import {
  AI_REVIEW_STATUSES,
  DATE_PRECISIONS,
  DENOMINATOR_UNITS,
  ENTITY_DOMAINS,
  ENTITY_KINDS,
  EPISODE_PHASES,
  EVENT_RECORD_TYPES,
  EVIDENCE_LEVELS,
  EXPOSURE_GROUPS,
  EXPOSURE_STATUSES,
  HYPOTHESIS_PRIORITIES,
  HYPOTHESIS_STATUSES,
  KNOWN_ISSUE_CODES,
  MEASURE_QUALIFIERS,
  MEASURE_UNITS,
  ORIGIN_TYPES,
  PREDICATE_UNMAPPED_REASONS,
  RELATION_CLASSES,
  RELATIONSHIP_EVIDENCE_LEVELS,
  RELATIONSHIP_EVIDENCE_STATUSES,
  REVIEW_STATUSES,
  SOURCE_TYPES,
  TECHNIQUE_BASES,
  TECHNIQUE_FRAMEWORKS,
  THEMES,
  TIMELINE_STATUSES,
  TRANSLATION_STATUSES,
  VALID_FROM_ABSENCE_REASONS,
} from "./vocabularies.ts";

// ---------------------------------------------------------------------------
// Identifiers. Namespaces are disjoint, so a reference resolves by ID alone.

export const EVENT_ID = /^(TL-\d{4}|EXT-\d{3})$/;
export const ENTITY_ID = /^[A-Z][A-Z0-9_]*$/;
export const RELATIONSHIP_ID = /^G-\d{4}$/;
export const HYPOTHESIS_ID = /^H(?:\d{2}|[1-9]\d{2})$/;
export const CORPUS_SOURCE_ID = /^S(?:\d{2}|[1-9]\d{2})$/;
export const SOURCE_ID = /^(S(?:\d{2}|[1-9]\d{2})|F\d{2}|P\d{2}|WEB|WEB-EXT-\d{3})$/;
export const EXPOSURE_ID = /^X-\d{3}$/;
/** Episode shared by the events that are its phases; not a record of its own. */
export const EPISODE_ID = /^EP-\d{4}$/;
/** ISO 3166-1 alpha-2 country code. */
export const COUNTRY_CODE = /^[A-Z]{2}$/;

export const EventId = z.string().regex(EVENT_ID);
export const EntityId = z.string().regex(ENTITY_ID);
export const RelationshipId = z.string().regex(RELATIONSHIP_ID);
export const HypothesisId = z.string().regex(HYPOTHESIS_ID);
export const SourceId = z.string().regex(SOURCE_ID);
export const ExposureId = z.string().regex(EXPOSURE_ID);
export const CountryCode = z.string().regex(COUNTRY_CODE);
/** Endpoint of a relationship or hypothesis: an entity or an event. */
export const NodeId = z.union([EntityId, EventId]);

// ---------------------------------------------------------------------------
// Shared building blocks

/** Free text. Italian (`it`) is canonical; other keys are translations. */
export const LocalizedText = z.strictObject({
  it: z
    .string()
    .min(1)
    .describe("Canonical Italian text. On divergence the Italian text prevails."),
  en: z
    .string()
    .min(1)
    .optional()
    .describe("English translation; its status is in review.translations.en."),
});

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; precision is the number of parts. */
export const PartialDate = z
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/)
  .refine((value) => {
    const [, month, day] = value.split("-").map(Number);
    if (month === undefined) return true;
    if (month < 1 || month > 12) return false;
    if (day === undefined) return true;
    return day >= 1 && day <= (DAYS_IN_MONTH[month - 1] ?? 0);
  }, "invalid calendar date");

export const DatePrecision = z.enum(DATE_PRECISIONS);

export function precisionOf(date: string): z.infer<typeof DatePrecision> {
  return DATE_PRECISIONS[date.split("-").length - 1] ?? "year";
}

/** Compare two partial dates at their common precision. */
export function comparePartialDates(a: string, b: string): number {
  const length = Math.min(a.length, b.length);
  return a.slice(0, length).localeCompare(b.slice(0, length));
}

export const DateRange = z
  .strictObject({
    start: PartialDate.describe("Start date: YYYY, YYYY-MM or YYYY-MM-DD (no invented precision)."),
    end: PartialDate.nullable().describe(
      "End date with the same format, or null when unknown or none.",
    ),
    precision: DatePrecision.describe(
      "Precision of the start date (year, month or day). Definitions: vocabulary.json#/date_precisions.",
    ),
  })
  .refine((range) => precisionOf(range.start) === range.precision, {
    message: "start does not match precision",
    path: ["precision"],
  })
  .refine((range) => range.end === null || comparePartialDates(range.end, range.start) >= 0, {
    message: "end is before start",
    path: ["end"],
  });

export const Url = z.url({ protocol: /^https?$/ });

/** Where an imported record came from, with the verbatim original values. */
export const ProvenanceEntry = z.union([
  z.strictObject({
    file: z.string().startsWith("sources/").describe("Original repository file under sources/."),
    row: z.int().positive().describe("1-based data row of the original CSV file."),
    original: z
      .record(z.string(), z.string())
      .describe("Verbatim original values of that row, keyed by column."),
  }),
  z.strictObject({
    file: z.string().startsWith("sources/").describe("Original repository file under sources/."),
    line: z.int().positive().describe("1-based line of the original text file."),
    original: z
      .strictObject({ text: z.string().describe("Verbatim original line.") })
      .describe("Verbatim original text."),
  }),
]);

/**
 * Translation state per language. `source_hash` fingerprints the Italian
 * texts the translation was made from, so a later change of the Italian
 * text marks the translation as stale.
 */
export const TranslationState = z.strictObject({
  status: z
    .enum(TRANSLATION_STATUSES)
    .describe("Translation status. Definitions: vocabulary.json#/translation_statuses."),
  source_hash: z
    .string()
    .regex(/^[0-9a-f]{16}$/)
    .describe("Fingerprint of the Italian texts the translation was made from."),
  target_hash: z
    .string()
    .regex(/^[0-9a-f]{16}$/)
    .describe("Fingerprint of the translated texts as imported."),
});

export const Review = z.strictObject({
  status: z
    .enum(REVIEW_STATUSES)
    .describe(
      "Editorial review status of the record. imported_unreviewed is provisional, not verified. Definitions: vocabulary.json#/review_statuses.",
    ),
  notes: z
    .array(z.string().min(1))
    .describe("Free-text editorial and technical notes, in English; not typed claims."),
  translations: z
    .strictObject({
      en: TranslationState.optional().describe("State of the English translation."),
    })
    .optional()
    .describe("Translation state per language."),
});

export const KnownIssue = z.strictObject({
  code: z
    .enum(KNOWN_ISSUE_CODES)
    .describe("Kind of issue. Definitions: vocabulary.json#/known_issue_codes."),
  note: LocalizedText.describe("What the corpus reports about the issue."),
  reported_in: z.array(SourceId).min(1).describe("Sources that report the issue."),
});

const sourceRefs = z
  .array(SourceId)
  .describe(
    "Codes of cited sources (see sources.json). Corpus synthesis documents are not independent confirmations.",
  );
const review = Review.describe("Editorial review state of the record.");
/**
 * Review of the graph records an AI verification may mark. The publication
 * gate admits a record with this status only under its release protocol.
 */
const aiReview = (record: "entity" | "relationship" | "hypothesis") =>
  Review.extend({
    status: z
      .enum(AI_REVIEW_STATUSES)
      .describe(
        `Editorial review status of the ${record}. ai_verified is an AI verification, not human approval, and does not publish the record by itself. Definitions: vocabulary.json#/review_statuses.`,
      ),
  }).describe(`Editorial review state of the ${record}.`);
const provenance = z
  .array(ProvenanceEntry)
  .describe(
    "Original corpus file and row or line each imported record derives from; empty for records created later.",
  );

// ---------------------------------------------------------------------------
// Optional blocks of the records. Absent always means "not determined": no
// reader may take the absence as a value.

/**
 * Membership in an episode. Phases share an ID and never list each other, so
 * a page finds the other phases among the records it may show and a public
 * record cannot reveal a withheld one.
 */
export const EpisodePhase = z.strictObject({
  id: z
    .string()
    .regex(EPISODE_ID)
    .describe("Episode ID (EP-####), shared by every event that is a phase of the episode."),
  phase: z
    .enum(EPISODE_PHASES)
    .describe(
      "Phase this event records: announcement, implementation, outcome or correction. Definitions: vocabulary.json#/episode_phases.",
    ),
});

export const EventTechnique = z.strictObject({
  framework: z
    .enum(TECHNIQUE_FRAMEWORKS)
    .describe("Taxonomy the code belongs to. Definitions: vocabulary.json#/technique_frameworks."),
  framework_version: z
    .string()
    .min(1)
    .describe("Version of the taxonomy the code was read from; codes change between versions."),
  code: z
    .string()
    .min(1)
    .describe("Code of the technique as written in that taxonomy (for example T0049)."),
  basis: z
    .enum(TECHNIQUE_BASES)
    .describe(
      "Whether a cited source names the technique or the project classified it. Definitions: vocabulary.json#/technique_bases.",
    ),
});

/** Reading of a relationship in the canonical taxonomy; `predicate` stays the original text. */
export const PredicateMapping = z
  .strictObject({
    canonical_predicate: z
      .enum(CANONICAL_PREDICATES)
      .nullable()
      .describe(
        "Canonical predicate faithful to the source, or null when none is. Definitions: vocabulary.json#/canonical_predicates.",
      ),
    inverted: z
      .boolean()
      .describe(
        "True when the canonical statement reads from object to subject (an original passive such as SANCTIONED_BY); subject and object of the record never change.",
      ),
    mapping_version: z
      .string()
      .min(1)
      .describe("Version of the canonical taxonomy used for the mapping."),
    unmapped_reason: z
      .enum(PREDICATE_UNMAPPED_REASONS)
      .nullable()
      .describe(
        "Why no canonical predicate applies; null exactly when one is set. Definitions: vocabulary.json#/predicate_unmapped_reasons.",
      ),
  })
  .refine((m) => (m.canonical_predicate === null) === (m.unmapped_reason !== null), {
    message: "set either canonical_predicate or unmapped_reason",
    path: ["unmapped_reason"],
  })
  .refine((m) => m.canonical_predicate !== null || !m.inverted, {
    message: "an unmapped predicate has no direction to invert",
    path: ["inverted"],
  });

const Sha256 = z.string().regex(/^[0-9a-f]{64}$/);

/** Proof of what was received from one URL. It stores no copy of the document. */
export const SourceReceipt = z
  .strictObject({
    url: Url.describe("URL the content was received from; one of the URLs of the source."),
    acquired_on: z.iso.date().describe("Day the content was received (YYYY-MM-DD)."),
    sha256: Sha256.describe(
      "SHA-256 of the bytes received. An error page or a block page is not a receipt.",
    ),
    size_bytes: z.int().positive().describe("Size in bytes of the content received."),
    last_checked: z.iso
      .date()
      .nullable()
      .describe(
        "Day of the latest check that still found the document at the URL; null when never checked again. An unreachable page is not a retraction.",
      ),
  })
  .refine((r) => r.last_checked === null || r.last_checked >= r.acquired_on, {
    message: "last_checked is before acquired_on",
    path: ["last_checked"],
  });

const percentage = z.number().min(0).max(100);
/** Published shares are rounded: their sum may miss 100 by this much. */
const SHARE_TOLERANCE = 0.5;

/** Supplier shares of one period, with what they are a share of. */
export const SupplierShares = z
  .strictObject({
    period: DateRange.describe("Reference period of the shares, as stated by the source."),
    denominator: z
      .strictObject({
        label: LocalizedText.describe(
          "What 100% stands for: flow, product, importing area and whether by value or quantity.",
        ),
        total: z
          .number()
          .positive()
          .nullable()
          .describe("Total the shares refer to, as given by the source; null when not given."),
        unit: z
          .enum(DENOMINATOR_UNITS)
          .nullable()
          .describe(
            "Unit of the total; null exactly when the total is null. Definitions: vocabulary.json#/denominator_units.",
          ),
      })
      .refine((d) => (d.total === null) === (d.unit === null), {
        message: "total and unit must be both set or both null",
        path: ["unit"],
      })
      .describe("Denominator of the shares."),
    unknown_share: percentage.describe(
      "Percentage of the denominator with no identified supplier (0-100); 0 only when the source covers the whole.",
    ),
    suppliers: z
      .array(
        z.strictObject({
          name: LocalizedText.describe("Supplier as identified by the source."),
          country: CountryCode.nullable().describe(
            "ISO 3166-1 alpha-2 code of the supplying country; null when the source does not give it.",
          ),
          economic_group: z
            .string()
            .min(1)
            .nullable()
            .describe(
              "Economic group the supplier belongs to, to add up shares of one group; null when not determined.",
            ),
          share: percentage.describe("Percentage of the denominator (0-100)."),
        }),
      )
      .min(1)
      .describe("Shares per supplier. A concentration is not a hostile intention."),
  })
  .refine(
    (s) =>
      Math.abs(s.suppliers.reduce((sum, x) => sum + x.share, s.unknown_share) - 100) <=
      SHARE_TOLERANCE,
    { message: "shares and unknown_share must add up to 100", path: ["unknown_share"] },
  )
  .refine((s) => new Set(s.suppliers.map((x) => x.name.it)).size === s.suppliers.length, {
    message: "the same supplier appears twice",
    path: ["suppliers"],
  });

type Issues = { addIssue: (issue: { code: "custom"; path: string[]; message: string }) => void };

/** Rules between the optional fields of a relationship. */
function checkRelationship(
  record: {
    subject: string;
    predicate: string;
    object: string;
    predicate_mapping?: z.infer<typeof PredicateMapping> | undefined;
    events: string[];
    valid_from: string | null;
    valid_from_absence?: string | undefined;
    person_claims?: PersonClaim[] | undefined;
  },
  context: Issues,
): void {
  const issue = (path: string[], message: string) =>
    context.addIssue({ code: "custom", path, message });
  if (record.valid_from !== null && record.valid_from_absence !== undefined)
    issue(["valid_from_absence"], "valid_from is set: remove the reason of its absence");
  if (
    record.valid_from_absence === "dated_by_event" &&
    ![record.subject, record.object, ...record.events].some((id) => EVENT_ID.test(id))
  )
    issue(["valid_from_absence"], "dated_by_event needs a linked event");
  const canonical = record.predicate_mapping?.canonical_predicate;
  const violation = canonical ? detectNonForcingViolation(record.predicate, canonical) : null;
  if (violation) issue(["predicate_mapping", "canonical_predicate"], violation.reason);
  const persons = (record.person_claims ?? []).map((claim) => claim.id);
  if (persons.some((id) => id !== record.subject && id !== record.object))
    issue(["person_claims"], "a person claim must concern the subject or the object");
  if (new Set(persons).size !== persons.length)
    issue(["person_claims"], "one person claim per person");
}

/** A receipt belongs to one URL of its source. */
function checkReceipts(
  source: { urls: string[]; receipts?: { url: string }[] | undefined },
  context: Issues,
): void {
  const received = (source.receipts ?? []).map((receipt) => receipt.url);
  const issue = (message: string) =>
    context.addIssue({ code: "custom", path: ["receipts"], message });
  if (received.some((url) => !source.urls.includes(url)))
    issue("a receipt must name one of the URLs of the source");
  if (new Set(received).size !== received.length) issue("one receipt per URL");
}

// ---------------------------------------------------------------------------
// Records

export const Event = z.strictObject({
  id: EventId.describe("Stable record ID (TL-#### or EXT-###); never renumbered or reused."),
  record_type: z
    .enum(EVENT_RECORD_TYPES)
    .describe(
      "event, or dataset_metadata (a research collection date, not a geopolitical event). Definitions: vocabulary.json#/event_record_types.",
    ),
  timeline_status: z
    .enum(TIMELINE_STATUSES)
    .describe(
      "Whether the record is integrated in the timeline. Definitions: vocabulary.json#/timeline_statuses.",
    ),
  date: DateRange.describe(
    "Date of the fact with explicit precision; distinct from the date of its discovery, attribution, judgment or publication.",
  ),
  first_reported: PartialDate.optional().describe(
    "Date when the fact was first reported or disclosed (YYYY, YYYY-MM or YYYY-MM-DD), distinct from the fact date; absent when unknown.",
  ),
  title: LocalizedText.describe("Short title."),
  description: LocalizedText.describe(
    "Description of the record. Event, perpetrator, sponsor, motive and impact are distinct claims.",
  ),
  /** Original free-text category: the reference for `themes`. */
  category: LocalizedText.nullable().describe(
    "Original free-text category, the reference for themes; null when absent.",
  ),
  /** Editorial themes for filtering (src/pipeline/baseline/themes.ts). */
  themes: z
    .array(z.enum(THEMES))
    .min(1)
    .describe(
      "Editorial themes for filtering, assigned from the original category. Definitions: vocabulary.json#/themes.",
    ),
  /** Original free-text geography: the reference for `places`. */
  geography: LocalizedText.nullable().describe(
    "Original free-text geography, the reference for places; null when absent.",
  ),
  /** Countries named by the geography (src/pipeline/baseline/places.ts); areas without a country stay out. */
  places: z
    .array(CountryCode)
    .describe(
      "ISO 3166-1 alpha-2 codes of countries named by the geography; areas without a country stay out, no coordinates. In the public data, a collected event without codes gets them from its geography.",
    ),
  /** Original free-text evidence assessment of the timeline record. */
  evidence_note: LocalizedText.nullable().describe(
    "Original free-text evidence assessment of the record; null when absent.",
  ),
  evidence_level: z
    .enum(EVIDENCE_LEVELS)
    .nullable()
    .describe(
      "Evidence level when assigned, else null. Levels are kinds of basis, not a ranking. Definitions: vocabulary.json#/evidence_levels.",
    ),
  publisher: z
    .string()
    .min(1)
    .nullable()
    .describe("Publisher of the reference document, as given by the corpus; null when absent."),
  url: Url.nullable().describe("URL of the reference document; null when absent."),
  episode: EpisodePhase.optional().describe(
    "Episode this event is a phase of. Two phases are not two independent confirmations. Absent when not determined.",
  ),
  techniques: z
    .array(EventTechnique)
    .min(1)
    .optional()
    .describe(
      "Techniques of the conduct, by taxonomy and code. A technique is not an attribution. Absent when not classified.",
    ),
  sources: sourceRefs,
  known_issues: z.array(KnownIssue).describe("Issues the corpus itself reports about this record."),
  review: Review.extend({
    status: z
      .enum(AI_REVIEW_STATUSES)
      .describe(
        "AI verification is limited to eligible incremental events. It is not human approval.",
      ),
  }).describe("Editorial review state of the event."),
  provenance,
});

export const Entity = z.strictObject({
  id: EntityId.describe(
    "Stable local ID. A two-letter ID is not necessarily a country code: read kind and country.",
  ),
  kind: z.enum(ENTITY_KINDS).describe("Kind of node. Definitions: vocabulary.json#/entity_kinds."),
  name: LocalizedText.describe("Display name."),
  domain: z
    .enum(ENTITY_DOMAINS)
    .describe("Thematic domain from Fonte_07. Definitions: vocabulary.json#/entity_domains."),
  /** ISO country code of a `state` entity; null for every other kind. */
  country: CountryCode.nullable().describe(
    "ISO 3166-1 alpha-2 code of a state entity; null for every other kind.",
  ),
  external_ids: z
    .strictObject({
      lei: z
        .string()
        .regex(/^[0-9A-Z]{18}[0-9]{2}$/)
        .optional()
        .describe("ISO 17442 20-character Legal Entity Identifier (LEI)."),
      registry_numbers: z
        .array(
          z.strictObject({
            number: z
              .string()
              .min(1)
              .describe("Official registration number in the national register."),
            jurisdiction: CountryCode.describe(
              "ISO 3166-1 alpha-2 country code of the issuing jurisdiction.",
            ),
            registry: z
              .string()
              .min(1)
              .optional()
              .describe("Name or code of the corporate/public registry."),
          }),
        )
        .optional()
        .describe("Qualified national/regional registration numbers with jurisdiction."),
      wikidata_qid: z
        .string()
        .regex(/^Q[1-9]\d*$/)
        .optional()
        .describe("Wikidata item identifier (e.g., Q12345)."),
      official_website: Url.optional().describe("Official primary website URL."),
      sanctions_ids: z
        .array(z.string().min(1))
        .optional()
        .describe("External sanctions list identifiers (e.g., OpenSanctions, EU FSF, OFAC)."),
    })
    .optional()
    .describe(
      "Qualified external identifiers (LEI, registry numbers, Wikidata QID, official website); absent when none.",
    ),
  aliases: z
    .array(
      z.strictObject({
        name: z.string().min(1).describe("Alias or historical name string."),
        kind: z
          .enum(["rename", "merger", "subsidiary", "transliteration"])
          .describe("Kind of alias relationship (rename, merger, subsidiary, or transliteration)."),
        valid_from: PartialDate.nullable().describe(
          "Start date of validity (YYYY, YYYY-MM, or YYYY-MM-DD), or null if unknown.",
        ),
        valid_to: PartialDate.nullable().describe(
          "End date of validity (YYYY, YYYY-MM, or YYYY-MM-DD), or null if ongoing or unknown.",
        ),
        script: z
          .enum(["latin", "cyrillic", "other"])
          .optional()
          .describe("Script of the alias (latin, cyrillic, or other)."),
        note: z
          .string()
          .min(1)
          .optional()
          .describe("Optional context or source note for the alias."),
      }),
    )
    .optional()
    .describe("Temporal aliases, historical names, and transliterations; absent when none."),
  review: aiReview("entity"),
  provenance,
});

export const Relationship = z
  .strictObject({
    id: RelationshipId.describe("Stable record ID (G-####); never renumbered or reused."),
    subject: NodeId.describe("Entity or event ID the statement is about."),
    /** Original predicate, to be read literally. */
    predicate: z
      .string()
      .regex(/^[A-Z][A-Z0-9_]*$/)
      .describe(
        "Original predicate, to be read literally (Italian or English as in the corpus); never translated.",
      ),
    object: NodeId.describe("Entity or event ID the subject is related to."),
    predicate_mapping: PredicateMapping.optional().describe(
      "Reading of the predicate in the canonical taxonomy, separate from the original text. Absent when not examined.",
    ),
    relation_class: z
      .enum(RELATION_CLASSES)
      .describe(
        "Original class from Fonte_07. Participation is presence or role, not control, financing or coordination. Definitions: vocabulary.json#/relation_classes.",
      ),
    evidence_level: z
      .enum(RELATIONSHIP_EVIDENCE_LEVELS)
      .describe(
        "Evidence level (E1-E4) of this statement. Kinds of basis, not a ranking: E2 is not stronger or weaker than E3; E2 is an attribution, not a conviction. Definitions: vocabulary.json#/evidence_levels.",
      ),
    evidence_status: z
      .enum(RELATIONSHIP_EVIDENCE_STATUSES)
      .describe(
        "Original Fonte_07 evidence code; it pairs one-to-one with evidence_level and is not an independent assessment. Definitions: vocabulary.json#/evidence_statuses.",
      ),
    events: z.array(EventId).describe("Events this relationship was recorded in."),
    valid_from: PartialDate.nullable().describe(
      "Start of validity when stated by a source; null when unknown.",
    ),
    valid_from_absence: z
      .enum(VALID_FROM_ABSENCE_REASONS)
      .optional()
      .describe(
        "Why valid_from is null, once examined; never present together with a date. Absent when not examined. Definitions: vocabulary.json#/valid_from_absence_reasons.",
      ),
    valid_to: PartialDate.nullable().describe(
      "End of validity when stated by a source; null when unknown or ongoing. Null never proves that the link still holds today.",
    ),
    primary_url: Url.nullable().describe(
      "URL of the primary document supporting the statement; null when not linked.",
    ),
    caveat: LocalizedText.nullable().describe(
      "Limits of the statement; a caveat that negates an inference must be kept with the relationship.",
    ),
    person_claims: z
      .array(PersonClaimSchema)
      .min(1)
      .optional()
      .describe(
        "Status of the statement for each natural person it touches, one entry per person. Absent when not yet recorded.",
      ),
    sources: sourceRefs,
    review: aiReview("relationship"),
    provenance,
  })
  .superRefine(checkRelationship);

export const Hypothesis = z.strictObject({
  id: HypothesisId.describe("Stable record ID (H##); never renumbered or reused."),
  subject: NodeId.describe("Anchor entity or event of the question; not a claimed link."),
  object: NodeId.describe("Second anchor of the question; not a claimed link."),
  hypothesis_type: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]*$/)
    .describe("Original hypothesis type code, to be read literally."),
  question: LocalizedText.describe("Open verification question (evidence level E5)."),
  current_limit: LocalizedText.describe("What is currently not established."),
  priority: z
    .enum(HYPOTHESIS_PRIORITIES)
    .describe(
      "Editorial priority of verification, not a probability. Definitions: vocabulary.json#/hypothesis_priorities.",
    ),
  evidence_needed: LocalizedText.describe("Evidence that would be needed to answer the question."),
  events: z.array(EventId).describe("Related events."),
  external_url: Url.nullable().describe("External reference URL; null when absent."),
  status: z
    .enum(HYPOTHESIS_STATUSES)
    .describe("Status of the question. Definitions: vocabulary.json#/hypothesis_statuses."),
  sources: sourceRefs,
  review: aiReview("hypothesis"),
  provenance,
});

export const Source = z
  .strictObject({
    id: SourceId.describe("Source code (S##, F##, P##, WEB, WEB-EXT-###)."),
    type: z
      .enum(SOURCE_TYPES)
      .describe("Kind of source. Definitions: vocabulary.json#/source_types."),
    title: LocalizedText.describe("Title of the source."),
    publisher: z.string().min(1).nullable().describe("Publisher of the source; null when unknown."),
    /** Repository files of a corpus document. */
    files: z
      .array(z.string().startsWith("sources/"))
      .describe("Repository files of a corpus document."),
    urls: z.array(Url).describe("Public URLs of the source; empty when none is known."),
    receipts: z
      .array(SourceReceipt)
      .min(1)
      .optional()
      .describe("Receipts of the content acquired, one per URL. Absent when nothing was acquired."),
    editorial_group: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional()
      .describe(
        "Code of the publishing group that owns the publisher (lower-case words joined by hyphens). Two publishers of one group count once. Absent when unknown, which is never proof of independence.",
      ),
    /** Corpus documents that cite this reference. */
    cited_in: sourceRefs.describe("Corpus documents that cite this reference."),
    /** ADR-05 genealogy (B17). Absent means not determined, never primary. */
    origin_type: z
      .enum(ORIGIN_TYPES)
      .optional()
      .describe(
        "Role of the source in the chain of evidence; absent when not determined (never read absence as primary). Definitions: vocabulary.json#/origin_types.",
      ),
    derived_from: z
      .array(SourceId)
      .optional()
      .describe(
        "Sources this one copies, republishes, translates, rewrites or consolidates; it adds no independent root. Absent when not determined.",
      ),
    relies_on: z
      .array(SourceId)
      .optional()
      .describe(
        "Sources this one reports on (for example the official statement a wire quotes); their roots replace its own. Absent when not determined.",
      ),
    genealogy_basis: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Where the document itself establishes origin_type, derived_from or relies_on: a locator or a short passage in the original language. Absent when not recorded.",
      ),
    review,
    provenance,
  })
  .superRefine(checkReceipts);

export const Measure = z.strictObject({
  label: LocalizedText.describe("What the value is."),
  value: z.number().describe("Numeric value as given by the source."),
  unit: z.enum(MEASURE_UNITS).describe("Unit. Definitions: vocabulary.json#/measure_units."),
  qualifier: z
    .enum(MEASURE_QUALIFIERS)
    .describe(
      "How the source qualifies the value. Definitions: vocabulary.json#/measure_qualifiers.",
    ),
  /** Denominator for counts ("19 of 20"), when the source gives one. */
  out_of: z
    .number()
    .positive()
    .nullable()
    .describe('Denominator for counts ("19 of 20") when the source gives one, else null.'),
  /** Reference period as stated by the source (`2024`, `2024-2026`), else null. */
  period: z
    .string()
    .regex(/^\d{4}(-\d{4})?$/)
    .nullable()
    .describe("Reference period as stated by the source (2024, 2024-2026), else null."),
});

/** A quantified strategic dependency, with the scope of its denominator. */
export const Exposure = z.strictObject({
  id: ExposureId.describe("Stable record ID (X-###); not an entity ID."),
  sector: LocalizedText.describe("Sector concerned."),
  /** Original indicator text. */
  indicator: LocalizedText.describe("Original indicator text."),
  measures: z
    .array(Measure)
    .min(1)
    .describe("Quantified values; values from different universes are not comparable."),
  /** Shares behind a concentration index, one entry per period; the index itself is computed, not stored. */
  supplier_shares: z
    .array(SupplierShares)
    .min(1)
    .optional()
    .describe(
      "Shares per supplier with period, denominator and unknown share, one entry per period. Absent when the source gives no shares.",
    ),
  /** What the value measures: denominator, universe, data series. */
  scope: LocalizedText.describe("What the value measures: denominator, universe, data series."),
  consequence: LocalizedText.describe("Consequence stated by the source."),
  status: z
    .enum(EXPOSURE_STATUSES)
    .describe("observed value or planned target. Definitions: vocabulary.json#/exposure_statuses."),
  /** B19: editorial grouping (supply chain stage or before/after pair); absent when none. */
  group: z
    .strictObject({
      id: z
        .enum(EXPOSURE_GROUPS)
        .describe("Editorial group. Definitions and kind: vocabulary.json#/exposure_groups."),
      position: z
        .number()
        .int()
        .positive()
        .describe(
          "Order within the group: stage in a supply chain (1 = upstream) or display order in a before/after group. An editorial sequence, not a measure.",
        ),
    })
    .optional()
    .describe(
      "Editorial grouping of exposures: a supply chain or a before/after comparison. Adds no value, period or causal link. Absent when the exposure belongs to no group.",
    ),
  sources: sourceRefs,
  review,
  provenance,
});

export type LocalizedText = z.infer<typeof LocalizedText>;
export type ProvenanceEntry = z.infer<typeof ProvenanceEntry>;
export type StandardReview = z.infer<typeof Review>;
export type Review = StandardReview | z.infer<typeof Event>["review"];
export type KnownIssue = z.infer<typeof KnownIssue>;
export type Event = z.infer<typeof Event>;
export type Entity = z.infer<typeof Entity>;
export type Relationship = z.infer<typeof Relationship>;
export type Hypothesis = z.infer<typeof Hypothesis>;
export type Source = z.infer<typeof Source>;
export type Exposure = z.infer<typeof Exposure>;
export type Measure = z.infer<typeof Measure>;
export type EpisodePhase = z.infer<typeof EpisodePhase>;
export type EventTechnique = z.infer<typeof EventTechnique>;
export type PredicateMapping = z.infer<typeof PredicateMapping>;
export type SourceReceipt = z.infer<typeof SourceReceipt>;
export type SupplierShares = z.infer<typeof SupplierShares>;

/** Collections in `data/<name>/<id>.json`. */
export const COLLECTIONS = {
  events: Event,
  entities: Entity,
  relationships: Relationship,
  hypotheses: Hypothesis,
  sources: Source,
  exposures: Exposure,
} as const;

export type CollectionName = keyof typeof COLLECTIONS;
export const COLLECTION_NAMES = Object.keys(COLLECTIONS) as CollectionName[];

export type Dataset = {
  events: Event[];
  entities: Entity[];
  relationships: Relationship[];
  hypotheses: Hypothesis[];
  sources: Source[];
  exposures: Exposure[];
};
