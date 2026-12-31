import { existsSync, readFileSync } from "node:fs";
import { loadPathGrammar, type PathGrammar } from "../discovery/generators/open-triads.ts";
import type { DiscoveryQueue } from "../discovery/queue/schema.ts";
import { type CasePilot, readCasePilot } from "../editorial/cases.ts";
import { isNegativeCaveat, NEGATION, readInferenceRegistry } from "../editorial/inferences.ts";
import { readEngineManifest } from "../engine/manifest.ts";
import {
  COLLECTION_NAMES,
  type CollectionName,
  type Dataset,
  type Entity,
  type Event,
  type Language,
  type LocalizedText,
  type Relationship,
  type Source,
} from "../model/index.ts";
import { repoPath } from "../pipeline/paths.ts";
import {
  checkProjectionStaleness,
  DEFAULT_MAX_STALENESS_SECONDS,
  type StalenessCheckResult,
} from "../retractions/policy.ts";
import { canonicalCounts } from "../site/counts.ts";
import { exportCommit, neutralHistory } from "../site/exports.ts";
import { REVIEW_STATUS_LABELS, releaseActors } from "../site/format.ts";
import { EVIDENCE_PLAIN_LABELS, GLOSSARY } from "../site/glossary.ts";
import { type DataCommit, dataHistory } from "../site/history.ts";
import {
  AUTHORITY_RULE,
  CATEGORY_DEFINITIONS,
  type CounterInferenceAudit,
  counterInferenceAudit,
  INTERRUPT_RULE,
} from "../site/inferences.ts";
import { projectLaboratory } from "../site/laboratory.ts";
import {
  eventPersonTexts,
  PERSON_NOTICE,
  personNotices,
  personTexts,
  profileChecks,
} from "../site/person-notices.ts";
import { type PublicationReport, publicationReport } from "../site/publication.ts";
import { buildReadModel, loadReadModel, type ReadModel } from "../site/read-model.ts";
import { parseAsofDate } from "../temporal/asof.ts";
import { DEFAULT_SNAPSHOTS_DIR, indexPathOf, SnapshotIndexSchema } from "../temporal/snapshots.ts";
import {
  filterPublicRelationships,
  filterPublicTimeline,
  paginate,
  searchPublicRecords,
  validatePagination,
} from "./filters.ts";
import { findPublicPaths } from "./paths.ts";
import type {
  EvidenceDepth,
  FindPathsParams,
  GetRelationsParams,
  GetTimelineParams,
  QueryCaveat,
  QueryEngineOptions,
  QueryEnvelope,
  SearchRecordsParams,
  SnapshotInfo,
  SourceSummary,
} from "./types.ts";
import {
  COUNTEREVIDENCE_KINDS,
  type CompareDatesParams,
  type CounterevidenceItem,
  type DateChange,
  QueryComplexityError,
} from "./types.ts";

export * from "./filters.ts";
export * from "./paths.ts";
export * from "./types.ts";

const STANDARD_CORPUS_CAVEAT: QueryCaveat = {
  code: "public_projection_only",
  text: "Results come exclusively from the public OEM projection; withheld, suspended and restricted person records are excluded. Records imported from the baseline are public before review: read the status in verification.",
};

function toSourceSummary(s: Source): SourceSummary {
  return {
    id: s.id,
    type: s.type,
    title: s.title,
    publisher: s.publisher,
    urls: [...s.urls],
  };
}

function stripInternalFields<T extends Record<string, unknown>>(record: T): Omit<T, "provenance"> {
  const { provenance: _p, ...rest } = record;
  return rest;
}

/**
 * The engine reads the working copy, so the revision of an answer is its
 * commit, as in `index.json`. The snapshot registry is quoted only when it
 * describes that commit: an older snapshot is not the data being served.
 */
function loadDefaultSnapshotInfo(): SnapshotInfo {
  const { commit, commit_date } = exportCommit();
  const blank = { snapshot_id: null, status: null, dataset_hash: null };
  const base = { ...blank, generated_at: commit_date, commit };
  const indexPath = indexPathOf(DEFAULT_SNAPSHOTS_DIR);
  if (commit === null || !existsSync(indexPath)) return base;
  try {
    const { snapshots } = SnapshotIndexSchema.parse(JSON.parse(readFileSync(indexPath, "utf8")));
    const own = snapshots.find((s) => s.commit === commit);
    return own
      ? {
          ...base,
          snapshot_id: own.snapshot_id,
          status: own.status,
          dataset_hash: own.dataset_hash,
        }
      : base;
  } catch {
    return base;
  }
}

function endOfDay(day: string): string {
  const parsed = parseAsofDate(day);
  if (parsed.precision !== "day")
    throw new QueryComplexityError("INVALID_DATE", "Dates must be full days (YYYY-MM-DD).");
  return parsed.comparisonEndIso;
}

const VERIFICATION_NOTE: LocalizedText = {
  it: "Lo stato dice quale controllo editoriale ha avuto il record, non che l'affermazione sia vera. Il livello E1-E5 è un'altra cosa.",
  en: "The status says which editorial check the record had, not that the statement is true. The E1-E5 level is a separate matter.",
};

/** Editorial status of every public record; its keys are the public IDs. */
function collectPublicStatuses(dataset: Dataset): Map<string, string> {
  const statuses = new Map<string, string>();
  for (const collection of COLLECTION_NAMES) {
    for (const r of dataset[collection]) statuses.set(r.id, r.review.status);
  }
  return statuses;
}

export class QueryEngine {
  readonly report: PublicationReport;
  readonly model: ReadModel;
  readonly audit: CounterInferenceAudit;
  readonly snapshot: SnapshotInfo;
  readonly maxStalenessSeconds: number;
  private readonly publicIds: ReadonlyMap<string, string>;
  private readonly relationships: ReadonlyMap<string, Relationship>;
  private readonly aiVerified: ReadonlyMap<string, string>;
  private readonly pathGrammar: PathGrammar | undefined;
  private readonly casePilot: CasePilot | undefined;
  private readonly discoveryQueue: DiscoveryQueue | undefined;
  private readonly historyOverride: DataCommit[] | undefined;
  private readonly nowOverride: string | Date | undefined;

  constructor(options: QueryEngineOptions = {}) {
    if (options.report) {
      this.report = options.report;
    } else if (options.dataset) {
      this.report = publicationReport(options.dataset, undefined, options.suspendedIds);
    } else {
      const canonical = loadReadModel().dataset;
      this.report = publicationReport(canonical, undefined, options.suspendedIds);
    }

    this.model =
      options.model ?? buildReadModel(this.report.dataset, undefined, this.report.evaluated_on);
    this.relationships = new Map(this.model.dataset.relationships.map((r) => [r.id, r]));
    this.publicIds = collectPublicStatuses(this.report.dataset);
    this.aiVerified = new Map(
      [...this.model.dataset.events, ...this.model.dataset.relationships]
        .filter((r) => r.review.status === "ai_verified")
        .map((r) => {
          const [label, actors] = [REVIEW_STATUS_LABELS.ai_verified, releaseActors(r)];
          const text = (lang: "it" | "en") =>
            actors ? `${label[lang]}. ${actors[lang]}` : label[lang];
          return [r.id, `${text("it")} / ${text("en")}`];
        }),
    );
    this.audit = options.audit ?? counterInferenceAudit(readInferenceRegistry(), this.model);
    this.snapshot = options.snapshot ?? loadDefaultSnapshotInfo();
    this.maxStalenessSeconds = options.maxStalenessSeconds ?? DEFAULT_MAX_STALENESS_SECONDS;
    this.nowOverride = options.now;
    this.historyOverride = options.history;

    if (options.pathGrammar) {
      this.pathGrammar = options.pathGrammar;
    } else {
      try {
        this.pathGrammar = loadPathGrammar();
      } catch {
        this.pathGrammar = undefined;
      }
    }

    if (options.casePilot) {
      this.casePilot = options.casePilot;
    } else {
      try {
        this.casePilot = readCasePilot();
      } catch {
        this.casePilot = undefined;
      }
    }

    this.discoveryQueue = options.discoveryQueue;
  }

  checkStaleness(now: string | Date | undefined = this.nowOverride): StalenessCheckResult {
    const generatedAt = this.snapshot.generated_at ?? "";
    return checkProjectionStaleness({
      projection: "mcp",
      generatedAt,
      ...(now !== undefined ? { now } : {}),
      maxStalenessSeconds: this.maxStalenessSeconds,
    });
  }

  private resolveSources(sourceIds: readonly string[]): SourceSummary[] {
    const seen = new Set<string>();
    const out: SourceSummary[] = [];
    for (const id of sourceIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const s = this.model.source(id);
      if (s) out.push(toSourceSummary(s));
    }
    return out;
  }

  private envelope<T>(
    data: T,
    canonicalIds: string[],
    sourceIds: string[],
    extraCaveats: QueryCaveat[] = [],
    pagination?: QueryEnvelope<T>["pagination"],
  ): QueryEnvelope<T> {
    const staleness = this.checkStaleness();
    const statuses = [...new Set(canonicalIds)].flatMap((id) => {
      const status = this.publicIds.get(id);
      return status ? [[id, status] as const] : [];
    });
    const caveats: QueryCaveat[] = [
      STANDARD_CORPUS_CAVEAT,
      ...[...new Set(canonicalIds)].flatMap((id) => {
        const text = this.aiVerified.get(id);
        return text ? [{ code: "ai_verified", text, record_id: id }] : [];
      }),
      ...[...new Set(canonicalIds)].flatMap((id) => this.personCaveats(id)),
      ...extraCaveats,
    ];
    if (staleness.stale && staleness.warning) {
      caveats.push({ code: "stale_projection", text: staleness.warning });
    }
    return {
      data,
      canonical_ids: [...new Set(canonicalIds)],
      snapshot: this.snapshot,
      evaluated_on: this.report.evaluated_on,
      verification: {
        note: VERIFICATION_NOTE,
        labels: Object.fromEntries(
          [...new Set(statuses.map(([, status]) => status))].map((status) => [
            status,
            REVIEW_STATUS_LABELS[status as keyof typeof REVIEW_STATUS_LABELS],
          ]),
        ),
        records: Object.fromEntries(statuses),
      },
      staleness,
      sources: this.resolveSources(sourceIds),
      caveats,
      ...(pagination ? { pagination } : {}),
    };
  }

  /** Answer for an ID that is not public. It never says whether the record exists. */
  notFound() {
    return this.envelope(
      { found: false as const },
      [],
      [],
      [
        {
          code: "not_public",
          text: "No public record with this ID. The answer is the same for an ID that does not exist and for one that is not published.",
        },
      ],
    );
  }

  /** Status of the persons in a relationship, or the notice of a person's profile. */
  private personCaveats(id: string): QueryCaveat[] {
    const relationship = this.relationships.get(id);
    const texts = relationship
      ? personTexts(relationship, this.model)
      : this.model.event(id)
        ? eventPersonTexts(id, this.model)
        : this.model.entity(id)?.kind === "person"
          ? [
              PERSON_NOTICE.card,
              ...(profileChecks(this.model, id).victim ? [PERSON_NOTICE.victim] : []),
            ]
          : [];
    return texts.map((text) => ({
      code: "person_status",
      text: `${text.it} / ${text.en}`,
      record_id: id,
    }));
  }

  searchRecords(params: SearchRecordsParams = {}) {
    const { hits, pagination, partial } = searchPublicRecords(this.model, params);
    const canonicalIds = hits.map((h) => h.id);
    const sourceIds = hits.flatMap((h) => h.sources);
    const caveats: QueryCaveat[] = hits
      .filter((h) => h.caveat !== null)
      .map((h) => ({ code: "record_caveat", text: h.caveat ?? "", record_id: h.id }));
    if (partial)
      caveats.unshift({
        code: "partial_match",
        text: "No public record contains every word of the query. These contain most of them: check that they answer the question.",
      });
    return this.envelope(hits, canonicalIds, sourceIds, caveats, pagination);
  }

  getEntity(id: string, lang: Language = "it") {
    const entity = this.model.entity(id);
    if (!entity) return null;
    const rels = this.model.relationshipsOf(id).filter((r) => !this.model.isRestricted(r));
    const hypotheses = this.model.hypothesesOf(id);
    const sourceIds = [...rels.flatMap((r) => r.sources), ...hypotheses.flatMap((h) => h.sources)];
    const caveats: QueryCaveat[] = rels
      .filter((r) => r.caveat !== null)
      .map((r) => ({
        code: "relationship_caveat",
        text: r.caveat ? (r.caveat[lang] ?? r.caveat.it) : "",
        record_id: r.id,
      }));
    const payload = {
      entity: stripInternalFields(entity),
      relationships: rels.map((r) => ({
        id: r.id,
        subject: r.subject,
        predicate: r.predicate,
        object: r.object,
        relation_class: r.relation_class,
        evidence_level: r.evidence_level,
        review_status: r.review.status,
        caveat: r.caveat,
        sources: r.sources,
      })),
      hypotheses: hypotheses.map((h) => ({
        id: h.id,
        hypothesis_type: h.hypothesis_type,
        question: h.question,
        current_limit: h.current_limit,
        status: h.status,
      })),
    };
    return this.envelope(
      payload,
      [entity.id, ...rels.map((r) => r.id), ...hypotheses.map((h) => h.id)],
      sourceIds,
      caveats,
    );
  }

  getEvent(id: string) {
    const event = this.model.event(id);
    if (!event) return null;
    const citingRels = this.model
      .relationshipsCiting(id)
      .filter((r) => !this.model.isRestricted(r));
    const sourceIds = [...event.sources, ...citingRels.flatMap((r) => r.sources)];
    const caveats: QueryCaveat[] = [];
    if (event.evidence_note) {
      caveats.push({
        code: "event_evidence_note",
        text: event.evidence_note.it,
        record_id: event.id,
      });
    }
    const payload = {
      event: stripInternalFields(event),
      citing_relationships: citingRels.map((r) => ({
        id: r.id,
        subject: r.subject,
        predicate: r.predicate,
        object: r.object,
        evidence_level: r.evidence_level,
        review_status: r.review.status,
        caveat: r.caveat,
        sources: r.sources,
      })),
    };
    return this.envelope(payload, [event.id, ...citingRels.map((r) => r.id)], sourceIds, caveats);
  }

  getCase(id: string) {
    if (!this.casePilot) return null;
    const foundCase = this.casePilot.cases.find((c) => c.id === id);
    // The site publishes no case: one still to be reviewed, and what it says of a person, is not public.
    const cleared = (record: { review: { status: string } }) =>
      record.review.status !== "needs_review";
    if (!foundCase || !cleared(foundCase)) return null;
    // Enforce public boundary: all case events and sources must be in the public dataset.
    const publicEvents = foundCase.events.filter((eid) => this.publicIds.has(eid));
    const publicSources = foundCase.sources.filter((sid) => this.publicIds.has(sid));
    if (publicEvents.length === 0 || publicSources.length === 0) return null;

    const claims = this.casePilot.claims
      .filter((cl) => cl.case === foundCase.id && cleared(cl))
      .filter((cl) => cl.sources.every((sid) => this.publicIds.has(sid)))
      .filter((cl) => cl.transcribed_from.every((tf) => this.publicIds.has(tf.record)))
      .filter((cl) =>
        cl.person_status.every(
          (ps) => this.publicIds.has(ps.entity) && this.publicIds.has(ps.primary_source),
        ),
      );

    const sourceIds = [...publicSources, ...claims.flatMap((c) => c.sources)];
    const caveats: QueryCaveat[] = claims
      .filter((c) => c.limit !== null)
      .map((c) => ({ code: "claim_limit", text: c.limit?.it ?? "", record_id: c.id }));

    return this.envelope(
      {
        case: { ...stripInternalFields(foundCase), events: publicEvents, sources: publicSources },
        claims: claims.map((c) => stripInternalFields(c)),
      },
      [foundCase.id, ...publicEvents, ...claims.map((c) => c.id)],
      sourceIds,
      caveats,
    );
  }

  getRelations(params: GetRelationsParams = {}) {
    const { relationships, pagination } = filterPublicRelationships(this.model, params);
    const lang = params.lang ?? "it";
    const items = relationships.map((r) => ({
      id: r.id,
      subject: r.subject,
      subject_label: this.model.nodeLabel(r.subject, lang),
      predicate: r.predicate,
      object: r.object,
      object_label: this.model.nodeLabel(r.object, lang),
      relation_class: r.relation_class,
      evidence_level: r.evidence_level,
      evidence_status: r.evidence_status,
      review_status: r.review.status,
      valid_from: r.valid_from,
      valid_to: r.valid_to,
      primary_url: r.primary_url,
      caveat: r.caveat,
      sources: r.sources,
    }));
    const caveats: QueryCaveat[] = relationships
      .filter((r) => r.caveat !== null)
      .map((r) => ({
        code: "relationship_caveat",
        text: r.caveat?.[lang] ?? r.caveat?.it ?? "",
        record_id: r.id,
      }));
    return this.envelope(
      items,
      relationships.map((r) => r.id),
      relationships.flatMap((r) => r.sources),
      caveats,
      pagination,
    );
  }

  getEvidence(id: string, depth: EvidenceDepth = "summary") {
    const rel = this.model.dataset.relationships.find(
      (r) => r.id === id && !this.model.isRestricted(r),
    );
    const event = this.model.event(id);
    const entity = this.model.entity(id);
    const hyp = this.model.hypothesis(id);
    const exposure = this.model.dataset.exposures.find((ex) => ex.id === id);

    if (!rel && !event && !entity && !hyp && !exposure) return null;

    if (rel) {
      const b15 = this.audit.caveat_classifications.find((c) => c.relationship === rel.id) ?? null;
      const base = {
        id: rel.id,
        collection: "relationships" as const,
        depth,
        evidence_level: rel.evidence_level,
        evidence_status: rel.evidence_status,
        review_status: rel.review.status,
        caveat: rel.caveat,
        source_ids: rel.sources,
      };
      const payload =
        depth === "summary"
          ? base
          : depth === "standard"
            ? {
                ...base,
                primary_url: rel.primary_url,
                events: rel.events,
                valid_from: rel.valid_from,
                valid_to: rel.valid_to,
              }
            : {
                ...base,
                primary_url: rel.primary_url,
                events: rel.events,
                valid_from: rel.valid_from,
                valid_to: rel.valid_to,
                b15_classification: b15,
              };
      const caveats: QueryCaveat[] = rel.caveat
        ? [{ code: "relationship_caveat", text: rel.caveat.it, record_id: rel.id }]
        : [];
      return this.envelope(payload, [rel.id, ...rel.events], rel.sources, caveats);
    }

    if (event) {
      const citing = this.model
        .relationshipsCiting(event.id)
        .filter((r) => !this.model.isRestricted(r));
      const sourceIds = [...event.sources, ...citing.flatMap((r) => r.sources)];
      const base = {
        id: event.id,
        collection: "events" as const,
        depth,
        evidence_level: event.evidence_level,
        evidence_note: event.evidence_note,
        source_ids: event.sources,
        citing_relationship_count: citing.length,
      };
      const payload =
        depth === "summary"
          ? base
          : depth === "standard"
            ? {
                ...base,
                url: event.url,
                publisher: event.publisher,
                known_issues: event.known_issues,
              }
            : {
                ...base,
                url: event.url,
                publisher: event.publisher,
                known_issues: event.known_issues,
                citing_relationships: citing.map((r) => ({
                  id: r.id,
                  predicate: r.predicate,
                  evidence_level: r.evidence_level,
                  review_status: r.review.status,
                  caveat: r.caveat,
                  sources: r.sources,
                })),
              };
      const caveats: QueryCaveat[] = event.evidence_note
        ? [{ code: "event_evidence_note", text: event.evidence_note.it, record_id: event.id }]
        : [];
      return this.envelope(payload, [event.id, ...citing.map((r) => r.id)], sourceIds, caveats);
    }

    if (entity) {
      const rels = this.model.relationshipsOf(entity.id).filter((r) => !this.model.isRestricted(r));
      const sourceIds = rels.flatMap((r) => r.sources);
      const base = {
        id: entity.id,
        collection: "entities" as const,
        depth,
        relationship_count: rels.length,
        evidence_levels: [...new Set(rels.map((r) => r.evidence_level))].sort(),
      };
      const payload =
        depth === "summary"
          ? base
          : {
              ...base,
              relationships: rels.slice(0, depth === "standard" ? 10 : rels.length).map((r) => ({
                id: r.id,
                predicate: r.predicate,
                evidence_level: r.evidence_level,
                review_status: r.review.status,
                caveat: r.caveat,
                sources: r.sources,
              })),
            };
      return this.envelope(payload, [entity.id, ...rels.map((r) => r.id)], sourceIds);
    }

    if (hyp) {
      const payload = {
        id: hyp.id,
        collection: "hypotheses" as const,
        depth,
        evidence_level: "E5" as const,
        question: hyp.question,
        current_limit: hyp.current_limit,
        evidence_needed: hyp.evidence_needed,
        status: hyp.status,
        source_ids: hyp.sources,
      };
      return this.envelope(payload, [hyp.id], hyp.sources, [
        { code: "hypothesis_e5", text: hyp.current_limit.it, record_id: hyp.id },
      ]);
    }

    if (!exposure) return null;
    return this.envelope(
      {
        id: exposure.id,
        collection: "exposures" as const,
        depth,
        sector: exposure.sector,
        indicator: exposure.indicator,
        scope: exposure.scope,
        consequence: exposure.consequence,
        status: exposure.status,
        source_ids: exposure.sources,
      },
      [exposure.id],
      exposure.sources,
    );
  }

  findPaths(params: FindPathsParams) {
    const result = findPublicPaths(this.model, this.audit, params, this.pathGrammar);
    const relIds = result.paths.flatMap((p) => p.steps.map((s) => s.relationship));
    const sourceIds = result.paths.flatMap((p) =>
      p.steps.flatMap((s) => s.sources.map((src) => src.id)),
    );
    const caveats: QueryCaveat[] = result.paths.flatMap((p) =>
      p.caveats.map((text) => ({ code: "path_caveat", text })),
    );
    if (result.b15_forbidden_for_pair.length > 0 && result.paths.length === 0) {
      caveats.push({
        code: "b15_forbidden_pair",
        text: `B15 forbidden inference pair (${result.b15_forbidden_for_pair.join(", ")}).`,
      });
    }
    if (result.not_public.length > 0) {
      caveats.push({
        code: "not_public",
        text: `No public record for: ${result.not_public.join(", ")}. An ID that does not exist and one that is not published get the same answer.`,
      });
    }
    const endpoints = [params.from, params.to].filter((id) => this.publicIds.has(id));
    return this.envelope(result, [...endpoints, ...relIds], sourceIds, caveats);
  }

  getTimeline(params: GetTimelineParams = {}) {
    const { items, pagination } = filterPublicTimeline(this.model, params);
    const eventIds = items.map((i) => i.id);
    const sourceIds = eventIds.flatMap((id) => this.model.event(id)?.sources ?? []);
    const caveats: QueryCaveat[] = items
      .filter((i) => i.evidence_note !== null)
      .map((i) => ({ code: "event_evidence_note", text: i.evidence_note ?? "", record_id: i.id }));
    return this.envelope(items, eventIds, sourceIds, caveats, pagination);
  }

  getChanges(offset?: number, limit?: number) {
    const { offset: off, limit: lim } = validatePagination(offset, limit);
    const publicCommits = this.history();
    const { items, pagination } = paginate(publicCommits, off, lim);
    const ids = items.flatMap((c) => c.records.map((r) => r.id));
    const sourceIds = ids.flatMap((id) => this.sourcesOf(id));
    return this.envelope(items, ids, sourceIds, [], pagination);
  }

  /**
   * What the public records themselves say against a statement, or to limit
   * it. An empty answer means that nothing is recorded, not that the statement
   * is uncontested.
   */
  getCounterevidence(id: string, offset?: number, limit?: number) {
    const { offset: off, limit: lim } = validatePagination(offset, limit);
    const event = this.model.event(id);
    const entity = this.model.entity(id);
    const hypothesis = this.model.hypothesis(id);
    const own = this.relationships.get(id);
    if (!event && !entity && !hypothesis && !own) return null;

    const nodes = hypothesis ? [hypothesis.subject, hypothesis.object] : [id];
    const relationships = (
      own
        ? [own]
        : hypothesis
          ? this.model
              .relationshipsOf(hypothesis.subject)
              .filter((r) => [r.subject, r.object].includes(hypothesis.object))
          : [...this.model.relationshipsOf(id), ...this.model.relationshipsCiting(id)]
    ).filter((r) => !this.model.isRestricted(r));
    const plain = {
      categories: [],
      interrupts_composition: false,
      classification_state: null,
    } satisfies Partial<CounterevidenceItem>;
    const items: CounterevidenceItem[] = [];

    for (const r of new Set(relationships)) {
      for (const notice of personNotices(r, this.model).filter((n) => n.kind === "denial"))
        items.push({
          kind: "denial_on_record",
          record_id: r.id,
          text: { it: notice.it, en: notice.en },
          ...plain,
          sources: r.sources,
        });
      // A caveat may also support a statement: only one read as a limit, or that denies, counts.
      const reading = this.audit.caveat_classifications.find((c) => c.relationship === r.id);
      if (!r.caveat || !(reading || isNegativeCaveat(r))) continue;
      items.push({
        kind: reading?.categories.includes("denial") ? "denial_on_record" : "limiting_caveat",
        record_id: r.id,
        text: r.caveat,
        categories: [...(reading?.categories ?? [])],
        interrupts_composition: reading?.interrupts_composition ?? false,
        classification_state: reading?.state ?? null,
        sources: r.sources,
      });
    }
    for (const f of this.audit.forbidden_inferences) {
      const applies = hypothesis
        ? f.hypotheses.includes(id)
        : f.pairs.some((pair) =>
            own
              ? pair.includes(own.subject) && pair.includes(own.object)
              : pair.some((node) => nodes.includes(node)),
          );
      if (applies)
        items.push({
          kind: "forbidden_inference",
          record_id: f.id,
          text: f.statement,
          ...plain,
          classification_state: f.state,
          sources: f.declared_by.source ? [f.declared_by.source] : [],
        });
    }
    if (event) {
      for (const issue of event.known_issues)
        items.push({
          kind: "known_issue",
          record_id: id,
          text: issue.note,
          ...plain,
          sources: issue.reported_in,
        });
      if (event.evidence_note && NEGATION.test(event.evidence_note.it))
        items.push({
          kind: "evidence_note",
          record_id: id,
          text: event.evidence_note,
          ...plain,
          sources: event.sources,
        });
    }
    if (hypothesis)
      items.push({
        kind: "open_limit",
        record_id: id,
        text: hypothesis.current_limit,
        ...plain,
        sources: hypothesis.sources,
      });

    const rank = (item: CounterevidenceItem) =>
      COUNTEREVIDENCE_KINDS.indexOf(item.kind) * 2 + (item.interrupts_composition ? 0 : 1);
    items.sort((a, b) => rank(a) - rank(b) || a.record_id.localeCompare(b.record_id));
    const page = paginate(items, off, lim);
    return this.envelope(
      page.items,
      [id, ...page.items.map((i) => i.record_id).filter((rid) => this.publicIds.has(rid))],
      page.items.flatMap((i) => i.sources),
      [
        {
          code: "recorded_only",
          text: "Only what the public records state against a statement or to limit it; the other caveats are in get_evidence. An empty list means that no counterevidence is recorded, not that none exists. A denial is a position, not contrary evidence.",
        },
      ],
      page.pagination,
    );
  }

  /**
   * Difference between two days, end day included. `archive` compares the
   * canonical files in Git; `event_dates` lists the events that began in the
   * interval. The two must not be mixed: recording is not happening.
   */
  compareDates(params: CompareDatesParams) {
    const { offset: off, limit: lim } = validatePagination(params.offset, params.limit);
    const basis = params.basis ?? "archive";
    const [from, to] = [endOfDay(params.from), endOfDay(params.to)];
    if (from >= to)
      throw new QueryComplexityError("INVALID_INTERVAL", "from must be earlier than to.");
    const wanted = new Set<string>(params.collections ?? COLLECTION_NAMES);
    let changes: DateChange[] = [];
    const caveats: QueryCaveat[] = [];

    if (basis === "event_dates") {
      changes = wanted.has("events")
        ? this.model.events
            .filter((e) => e.record_type === "event")
            .filter((e) => {
              const earliest = `${e.date.start}-01-01`.slice(0, 10);
              return parseAsofDate(e.date.start).comparisonEndIso > from && earliest <= params.to;
            })
            .map((e) => ({
              id: e.id,
              collection: "events" as const,
              change: "occurred" as const,
              date: e.date.start,
              commits: [],
            }))
        : [];
      caveats.push({
        code: "event_start_dates",
        text: "Events by recorded start date. An event known only by month or year is included when that period can fall in the interval. Relationships carry no dates in the data, so they are not compared.",
      });
    } else {
      const found = new Map<string, DateChange>();
      const oldestFirst = [...this.history()].reverse();
      for (const commit of oldestFirst) {
        // Same shape on both sides: commit dates carry no milliseconds.
        const at = new Date(commit.date).toISOString();
        if (at <= from || at > to) continue;
        for (const touch of commit.records) {
          const key = `${touch.collection}/${touch.id}`;
          if (!wanted.has(touch.collection) || touch.status === "removed") continue;
          const previous = found.get(key);
          found.set(key, {
            id: touch.id,
            collection: touch.collection,
            change: previous?.change === "added" ? "added" : touch.status,
            date: commit.date,
            commits: [...(previous?.commits ?? []), commit.sha],
          });
        }
      }
      changes = [...found.values()].sort(
        (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
      );
      caveats.push({
        code: "archive_not_publication",
        text: "Dates are those of the Git archive: when a record was written or edited, not when it was published or when the fact happened. Only records public today are listed, so a record withdrawn since then is not mentioned.",
      });
    }

    const page = paginate(changes, off, lim);
    const count = (change: DateChange["change"]) =>
      changes.filter((c) => c.change === change).length;
    return this.envelope(
      {
        from: params.from,
        to: params.to,
        basis,
        totals:
          basis === "archive"
            ? { added: count("added"), modified: count("modified") }
            : { occurred: count("occurred") },
        changes: page.items,
      },
      page.items.map((c) => c.id),
      page.items.flatMap((c) => this.sourcesOf(c.id)),
      caveats,
      page.pagination,
    );
  }

  /** Commits with their public records only, newest first, as on the changes page. */
  private history(): DataCommit[] {
    return neutralHistory(this.historyOverride ?? dataHistory(), this.report)
      .map((c) => ({ ...c, records: c.records.filter((r) => this.publicIds.has(r.id)) }))
      .filter((c) => c.records.length > 0);
  }

  private sourcesOf(id: string): string[] {
    const record =
      this.model.event(id) ?? this.relationships.get(id) ?? this.model.hypothesis(id) ?? null;
    return record?.sources ?? (this.model.source(id) ? [id] : []);
  }

  getMethodology() {
    let engineVersion: string | null = null;
    try {
      const manifest = readEngineManifest(repoPath("docs/engine/manifest.v1.json"));
      engineVersion = manifest.engine_version;
    } catch {
      engineVersion = null;
    }
    const payload = {
      engine_version: engineVersion,
      evidence_levels: EVIDENCE_PLAIN_LABELS,
      b15_rules: {
        authority_rule: AUTHORITY_RULE,
        interrupt_rule: INTERRUPT_RULE,
        categories: CATEGORY_DEFINITIONS,
      },
      glossary: GLOSSARY,
    };
    return this.envelope(payload, [], []);
  }

  getOpenQuestions(offset?: number, limit?: number) {
    const { offset: off, limit: lim } = validatePagination(offset, limit);
    // The Laboratory decides what is a public question and in which order.
    const queueItems = (this.discoveryQueue?.items ?? []).filter((item) =>
      [...item.refs, ...item.evidences, ...item.outcome_refs].every((ref) =>
        this.publicIds.has(ref),
      ),
    );
    const combined = projectLaboratory(this.model, { queueItems }).open_questions.map((q) => ({
      id: q.id,
      origin: q.source,
      subject: q.subject_id,
      object: q.object_id,
      question: q.question,
      current_limit: q.current_limit,
      evidence_needed: q.evidence_needed,
      priority: q.priority,
      status: q.status,
      sources: this.model.hypothesis(q.id)?.sources ?? [],
    }));
    const { items, pagination } = paginate(combined, off, lim);
    const sourceIds = items.flatMap((q) => q.sources);
    return this.envelope(
      items,
      items.map((q) => q.id),
      sourceIds,
      [
        {
          code: "open_questions_only",
          text: "Open questions (E5) and public discovery items are investigative questions, not established facts; natural-person questions are excluded by default.",
        },
      ],
      pagination,
    );
  }

  getCoverage() {
    const counts = canonicalCounts(this.report);
    const byDomain = new Map<string, number>();
    for (const e of this.report.dataset.entities) {
      byDomain.set(e.domain, (byDomain.get(e.domain) ?? 0) + 1);
    }
    const byTheme = new Map<string, number>();
    const byPlace = new Map<string, number>();
    const byEvidenceLevel = new Map<string, number>();

    for (const ev of this.report.dataset.events) {
      for (const t of ev.themes) byTheme.set(t, (byTheme.get(t) ?? 0) + 1);
      for (const p of ev.places) byPlace.set(p, (byPlace.get(p) ?? 0) + 1);
      if (ev.evidence_level) {
        byEvidenceLevel.set(ev.evidence_level, (byEvidenceLevel.get(ev.evidence_level) ?? 0) + 1);
      }
    }
    for (const r of this.report.dataset.relationships) {
      if (this.model.isRestricted(r)) continue;
      byEvidenceLevel.set(r.evidence_level, (byEvidenceLevel.get(r.evidence_level) ?? 0) + 1);
    }

    const payload = {
      published_counts: counts.published,
      total_published: counts.total_published,
      withheld_summary: {
        total_withheld: counts.total_withheld,
        by_collection: counts.withheld,
      },
      latest_public_event_date: counts.latest_public_event_date,
      by_domain: Object.fromEntries(
        [...byDomain.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      ),
      by_theme: Object.fromEntries([...byTheme.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
      by_place: Object.fromEntries([...byPlace.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
      by_evidence_level: Object.fromEntries(
        [...byEvidenceLevel.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      ),
    };
    return this.envelope(payload, [], []);
  }
}

export function createQueryEngine(options?: QueryEngineOptions): QueryEngine {
  return new QueryEngine(options);
}

export type PublicCollection = CollectionName;
export type PublicEntity = Entity;
export type PublicEvent = Event;
export type PublicRelationship = Relationship;
