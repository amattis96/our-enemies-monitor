import { readM5References } from "../editorial/m5.ts";
import {
  type Dataset,
  type Entity,
  type EntityKind,
  type Event,
  type Hypothesis,
  type Language,
  type LocalizedText,
  RELATION_CLASS_GROUP,
  type RelationGroup,
  type Relationship,
  type Source,
} from "../model/index.ts";
import { checkPersons, type PersonCheck, publicationDay } from "../persons/gate.ts";
import { type M5References, personReference } from "../pipeline/evidence-policy.ts";
import { readDataFiles } from "../pipeline/load.ts";
import { validateDataFiles } from "../pipeline/validate.ts";
import { textOf } from "./i18n.ts";
import { personTexts } from "./person-notices.ts";
import { RELATION_GROUP_OVERRIDES } from "./visual.ts";

/**
 * Indexed, read-only view of the canonical data used to render the site.
 * Built once per build; all public-facing rules (restriction, ordering,
 * graph projections) live here so they are tested independently of the UI.
 */
export type ReadModel = {
  dataset: Dataset;
  /** Events sorted by start date, then ID. */
  events: Event[];
  event: (id: string) => Event | undefined;
  entity: (id: string) => Entity | undefined;
  source: (id: string) => Source | undefined;
  hypothesis: (id: string) => Hypothesis | undefined;
  /** Relationships where the node is subject or object. */
  relationshipsOf: (nodeId: string) => Relationship[];
  /** Direct relationships that cite the event in `events`. */
  relationshipsCiting: (eventId: string) => Relationship[];
  hypothesesOf: (nodeId: string) => Hypothesis[];
  /** Records of any collection that cite a source code. */
  citing: (sourceId: string) => {
    events: Event[];
    relationships: Relationship[];
    hypotheses: Hypothesis[];
  };
  isRestricted: (relationship: Relationship) => boolean;
  /** Check of a relationship on a person; null when it concerns none. */
  personCheck: (relationship: Relationship) => PersonCheck | null;
  /** The profile may be indexed: every public statement on the person is checked and indexable. */
  personIndexable: (entityId: string) => boolean;
  /** Localized name of an entity or title of an event. */
  nodeName: (id: string) => LocalizedText;
  nodeLabel: (id: string, lang?: Language) => string;
  nodeKind: (id: string) => EntityKind | "event" | undefined;
};

export function loadReadModel(): ReadModel {
  const { issues, dataset } = validateDataFiles(readDataFiles());
  const errors = issues.filter((i) => i.severity === "error");
  if (errors.length > 0) {
    const details = errors.slice(0, 10).map((e) => `${e.file}: ${e.message}`);
    throw new Error(`Invalid data, run pnpm validate:\n${details.join("\n")}`);
  }
  return buildReadModel(dataset);
}

export function buildReadModel(
  dataset: Dataset,
  references: M5References = readM5References(),
  today: string = publicationDay(),
): ReadModel {
  const index = <T extends { id: string }>(records: T[]) => new Map(records.map((r) => [r.id, r]));
  const events = index(dataset.events);
  const entities = index(dataset.entities);
  const sources = index(dataset.sources);
  const hypotheses = index(dataset.hypotheses);

  const group = <T>(pairs: [string, T][]) => {
    const map = new Map<string, T[]>();
    for (const [key, value] of pairs) map.set(key, [...(map.get(key) ?? []), value]);
    return map;
  };
  const byNode = group(
    dataset.relationships.flatMap((r): [string, Relationship][] => [
      [r.subject, r],
      [r.object, r],
    ]),
  );
  const citingEvent = group(
    dataset.relationships
      .filter((r) => !isParticipation(r))
      .flatMap((r) => r.events.map((e): [string, Relationship] => [e, r])),
  );
  const hypothesesByNode = group(
    dataset.hypotheses.flatMap((h): [string, Hypothesis][] => [
      [h.subject, h],
      [h.object, h],
    ]),
  );
  const persons = new Set(dataset.entities.filter((e) => e.kind === "person").map((e) => e.id));

  const checks = new Map(
    dataset.relationships.map((r) => [r.id, checkPersons(r, (id) => persons.has(id), today)]),
  );
  const personCheck = (r: Relationship) => checks.get(r.id) ?? null;

  return {
    dataset,
    personCheck,
    personIndexable: (id) => {
      const own = byNode.get(id) ?? [];
      return own.length > 0 && own.every((r) => personCheck(r)?.indexable === true);
    },
    events: [...dataset.events].sort(compareEvents),
    event: (id) => events.get(id),
    entity: (id) => entities.get(id),
    source: (id) => sources.get(id),
    hypothesis: (id) => hypotheses.get(id),
    relationshipsOf: (id) => byNode.get(id) ?? [],
    relationshipsCiting: (id) => citingEvent.get(id) ?? [],
    hypothesesOf: (id) => hypothesesByNode.get(id) ?? [],
    citing: (id) => ({
      events: dataset.events.filter((r) => r.sources.includes(id)),
      relationships: dataset.relationships.filter((r) => r.sources.includes(id)),
      hypotheses: dataset.hypotheses.filter((r) => r.sources.includes(id)),
    }),
    // Named-person relationships stay restricted until a primary source is linked.
    isRestricted: (r) =>
      (persons.has(r.subject) || persons.has(r.object)) &&
      ["missing", "unregistered"].includes(personReference(r, dataset.sources, references)),
    nodeName: (id) => entities.get(id)?.name ?? events.get(id)?.title ?? { it: id },
    nodeLabel: (id, lang = "it") => {
      const name = entities.get(id)?.name ?? events.get(id)?.title;
      return name ? textOf(name, lang) : id;
    },
    nodeKind: (id) => entities.get(id)?.kind ?? (events.has(id) ? "event" : undefined),
  };
}

export function isParticipation(relationship: Relationship): boolean {
  return relationGroup(relationship) === "participation";
}

export function relationGroup(relationship: Relationship): RelationGroup {
  return (
    RELATION_GROUP_OVERRIDES[relationship.id] ?? RELATION_CLASS_GROUP[relationship.relation_class]
  );
}

function compareEvents(a: Event, b: Event): number {
  return a.date.start.localeCompare(b.date.start) || a.id.localeCompare(b.id);
}

// ---------------------------------------------------------------------------
// Graph projections (published as static JSON for the network view)

export type GraphNode = { id: string; label: LocalizedText; kind: EntityKind | "event" };
export type GraphEdge = {
  id: string;
  source: string;
  target: string;
  predicate: string;
  group: RelationGroup;
  evidence_level: Relationship["evidence_level"];
  review_status: Relationship["review"]["status"];
  caveat: LocalizedText | null;
  /** Status of the persons involved, to show wherever the edge is shown. Absent when none is. */
  persons?: LocalizedText[];
};
export type Graph = { nodes: GraphNode[]; edges: GraphEdge[] };

/**
 * Evidence graph: every unrestricted relationship (participation included,
 * so the UI can toggle it). Hypotheses are never part of it.
 */
export function evidenceGraph(model: ReadModel): Graph {
  const edges = model.dataset.relationships
    .filter((r) => !model.isRestricted(r))
    .map((r) => ({
      id: r.id,
      source: r.subject,
      target: r.object,
      predicate: r.predicate,
      group: relationGroup(r),
      evidence_level: r.evidence_level,
      review_status: r.review.status,
      caveat: r.caveat,
      ...(model.personCheck(r) ? { persons: personTexts(r, model) } : {}),
    }));
  return { nodes: nodesOf(model, edges), edges };
}

export type HypothesisEdge = {
  id: string;
  source: string;
  target: string;
  hypothesis_type: string;
  priority: Hypothesis["priority"];
};

/** Exploratory graph of open hypotheses, published separately. */
export function hypothesisGraph(model: ReadModel): { nodes: GraphNode[]; edges: HypothesisEdge[] } {
  const edges = model.dataset.hypotheses.map((h) => ({
    id: h.id,
    source: h.subject,
    target: h.object,
    hypothesis_type: h.hypothesis_type,
    priority: h.priority,
  }));
  return { nodes: nodesOf(model, edges), edges };
}

function nodesOf(model: ReadModel, edges: { source: string; target: string }[]): GraphNode[] {
  const ids = [...new Set(edges.flatMap((e) => [e.source, e.target]))].sort();
  return ids.map((id) => ({ id, label: model.nodeName(id), kind: model.nodeKind(id) ?? "event" }));
}

// ---------------------------------------------------------------------------
// Timeline projection (props of the timeline island)

export type TimelineItem = {
  id: string;
  title: string;
  start: string;
  end: string | null;
  precision: Event["date"]["precision"];
  themes: Event["themes"];
  evidence_note: string | null;
  geography: string | null;
  aiVerified?: boolean;
  pending: boolean;
  metadata: boolean;
  evidence_level: Event["evidence_level"];
  places: string[];
};

export function timelineItems(model: ReadModel, lang: Language = "it"): TimelineItem[] {
  return model.events.map((e) => ({
    id: e.id,
    title: textOf(e.title, lang),
    start: e.date.start,
    end: e.date.end,
    precision: e.date.precision,
    themes: e.themes,
    evidence_note: e.evidence_note ? textOf(e.evidence_note, lang) : null,
    geography: e.geography ? textOf(e.geography, lang) : null,
    ...(e.review.status === "ai_verified" ? { aiVerified: true } : {}),
    pending: e.timeline_status === "pending_integration",
    metadata: e.record_type === "dataset_metadata",
    evidence_level: e.evidence_level ?? null,
    places: e.places,
  }));
}

// ---------------------------------------------------------------------------
// Atlas projection: event location and state participation stay separate

export type CountryRow = {
  code: string;
  /** Events whose geography names the country (location, not responsibility). */
  located: Event[];
  /** The state entity for the country, if the corpus has one. */
  state: Entity | null;
  /** Unrestricted event-participation relationships of that state, by literal predicate. */
  roles: { predicate: string; events: string[] }[];
  /** Number of direct (non-participation) relationships of that state. */
  direct: number;
};

/** Only country codes have an atlas row and a link target. */
export function atlasCountries(places: readonly string[]): string[] {
  return places.filter((code) => code !== "EU");
}

export function atlasRows(model: ReadModel): CountryRow[] {
  const states = new Map(
    model.dataset.entities.flatMap((e) => (e.country ? [[e.country, e] as const] : [])),
  );
  const places = [...model.events.flatMap((e) => e.places), ...states.keys()];
  const codes = new Set(atlasCountries(places));
  return [...codes].sort().map((code) => {
    const state = states.get(code) ?? null;
    const relationships = state ? model.relationshipsOf(state.id) : [];
    const roles = new Map<string, string[]>();
    for (const r of relationships.filter((r) => isParticipation(r) && !model.isRestricted(r))) {
      const event = r.subject === state?.id ? r.object : r.subject;
      roles.set(r.predicate, [...(roles.get(r.predicate) ?? []), event]);
    }
    return {
      code,
      located: model.events.filter((e) => e.places.includes(code) && e.record_type === "event"),
      state,
      roles: [...roles]
        .map(([predicate, events]) => ({ predicate, events }))
        .sort(
          (a, b) => b.events.length - a.events.length || a.predicate.localeCompare(b.predicate),
        ),
      direct: relationships.filter((r) => !isParticipation(r)).length,
    };
  });
}
