import { activePairKeys, type InferenceRegistry, pairKey } from "../../editorial/inferences.ts";
import type { Dataset, Entity } from "../../model/index.ts";
import { personIndex } from "../../persons/signals.ts";
import { publicationReport } from "../../site/publication.ts";
import { isParticipation } from "../../site/read-model.ts";
import {
  adamicAdarPairs,
  cutStructure,
  formalConcepts,
  type QueueEntry,
  verificationQueue,
} from "../structural.ts";
import type { DiscoveryGenerator, GeneratedCandidate } from "./interface.ts";
import { type GeneratorDeps, makeCandidate, resolveGeneratorDeps } from "./open-triads.ts";

/**
 * Structural generators (programme N1). They read the public projection and
 * return questions for a reviewer, each with the records it comes from: never a
 * relationship, never a statement on a person. Records that concern a person,
 * or may concern one, are left out before anything is computed on events, and
 * no result about a graph edge names them. Events are given by ID only, because
 * a title may name somebody the graph does not know.
 */
export const STRUCTURAL_METHODS = [
  "critical_bridges",
  "concept_recurrence",
  "event_hypergraph",
  "verification_queue",
] as const;
export type StructuralMethod = (typeof STRUCTURAL_METHODS)[number];

const VERSION = "1.0.0";
export const MIN_CONCEPT_EVENTS = 3;
export const QUEUE_SIZE = 20;
export const ARRIVAL_EVERY = 4;

export type StructuralDeps = GeneratorDeps & {
  /** Techniques of an event, once the data record them. None today. */
  techniquesOf?: (eventId: string) => readonly string[];
};

type Context = {
  dataset: Dataset;
  registry: InferenceRegistry;
  techniquesOf: (eventId: string) => readonly string[];
};

function resolve(deps?: StructuralDeps): Context {
  const { dataset, inferenceRegistry } = resolveGeneratorDeps(deps);
  return {
    // Given data are used as they are; the repository's own go through the publication gate.
    dataset: deps?.dataset ?? publicationReport(dataset).dataset,
    registry: inferenceRegistry,
    techniquesOf: deps?.techniquesOf ?? (() => []),
  };
}

/** States and institutions appear in too many events to say anything specific. */
const isGeneric = (entity: Entity) => entity.kind === "state" || entity.kind === "institution";
const label = (entity: Entity | undefined, id: string) =>
  entity ? `${entity.name.en ?? entity.name.it} (${id})` : id;
/** TL before EXT, then by number: the order in which the records arrived. */
const arrival = (a: string, b: string) =>
  Number(a.startsWith("EXT")) - Number(b.startsWith("EXT")) ||
  a.localeCompare(b, "en", { numeric: true });

function prepare({ dataset, registry }: Context) {
  const persons = personIndex(dataset);
  const entities = new Map(dataset.entities.map((e) => [e.id, e]));
  const events = new Map(
    dataset.events
      .filter((e) => e.record_type === "event" && !persons.touchesPerson(e.id))
      .filter((e) =>
        [e.title.it, e.title.en, e.description.it, e.description.en].every(
          (text) => !text || !persons.names(text),
        ),
      )
      .map((e) => [e.id, e]),
  );
  /** Who takes part in each event, with the relationship that says so. */
  const incidence = new Map<string, Map<string, string[]>>();
  for (const r of dataset.relationships) {
    if (!isParticipation(r) || r.predicate === "NOT_EVENT") continue;
    const [event, actor] = events.has(r.object) ? [r.object, r.subject] : [r.subject, r.object];
    if (!events.has(event) || !entities.has(actor) || persons.isPerson(actor)) continue;
    const actors = incidence.get(event) ?? new Map<string, string[]>();
    actors.set(actor, [...(actors.get(actor) ?? []), r.id]);
    incidence.set(event, actors);
  }
  const forbidden = activePairKeys(registry);
  const allowed = (candidate: GeneratedCandidate) =>
    !persons.names(candidate.question) &&
    ![...candidate.refs, ...(candidate.evidences ?? [])].some(persons.isPerson) &&
    !candidate.refs.some((a, i) =>
      candidate.refs.slice(i + 1).some((b) => forbidden.has(pairKey(a, b))),
    );
  const specific = (id: string) => {
    const entity = entities.get(id);
    return entity !== undefined && !isGeneric(entity);
  };
  return { persons, entities, events, incidence, allowed, specific };
}

function criticalBridges(context: Context): GeneratedCandidate[] {
  const { persons, entities, allowed, specific } = prepare(context);
  // Taking part in the same event does not corroborate a link: direct relationships only.
  const edges = context.dataset.relationships
    .filter((r) => !isParticipation(r))
    .map((r) => ({ id: r.id, u: r.subject, v: r.object, record: r }));
  const { bridges, articulations } = cutStructure(edges);
  const safe = (id: string) => !persons.isPerson(id);
  const eligible = (r: (typeof edges)[number]["record"]) =>
    safe(r.subject) && safe(r.object) && !r.person_claims?.length;
  const largest = Math.max(1, ...bridges.map((b) => b.separated_pairs));

  const ranked = bridges
    .filter((b) => eligible(b.record))
    .map((b) => ({
      rank: b.separated_pairs,
      candidate: makeCandidate({
        method: "critical_bridges",
        method_version: VERSION,
        priority: 30 + (60 * b.separated_pairs) / largest,
        question: `${b.id} is the only direct relationship that joins ${b.sides[0]} and ${b.sides[1]} nodes of the public graph, through ${label(entities.get(b.u), b.u)} and ${label(entities.get(b.v), b.v)}. Does its source still support it, and is there a second independent one?`,
        refs: [b.u, b.v, b.id],
        evidences: [b.id, ...b.record.sources],
        alternative_explanations: [
          "The bridge may only reflect relationships not yet collected: it measures the coverage of the corpus, not the importance of the link.",
        ],
        falsifiers: [
          `A second documented relationship between the two sides, or a correction of ${b.id}.`,
        ],
        estimated_cost: 2,
      }),
    }));
  const joints = [...articulations]
    .filter(([node]) => safe(node) && specific(node))
    .map(([node, parts]) => {
      const own = edges.filter((e) => e.u === node || e.v === node).map((e) => e.record);
      return {
        rank: 0,
        parts,
        candidate: makeCandidate({
          method: "critical_bridges",
          method_version: VERSION,
          priority: Math.min(60, 25 + 5 * parts),
          question: `Without ${label(entities.get(node), node)} its part of the public graph falls into ${parts} pieces. Are its ${own.filter(eligible).length} relationships in evidence still correct, and does each concern the same entity?`,
          refs: [node],
          evidences: own.filter(eligible).map((r) => r.id),
          alternative_explanations: [
            "One record may stand for several distinct bodies, or the corpus may lack the relationships between its neighbours.",
          ],
          falsifiers: ["Documented relationships between the pieces that do not pass through it."],
          estimated_cost: 3,
        }),
      };
    })
    .filter((j) => (j.candidate.evidences?.length ?? 0) > 0)
    .sort(
      (a, b) => b.parts - a.parts || a.candidate.refs.join().localeCompare(b.candidate.refs.join()),
    );
  return [
    ...ranked.sort(
      (a, b) => b.rank - a.rank || a.candidate.refs.join().localeCompare(b.candidate.refs.join()),
    ),
    ...joints,
  ]
    .map((x) => x.candidate)
    .filter(allowed);
}

const spanOf = (dates: readonly string[]) => {
  const years = dates.map((d) => d.slice(0, 4)).sort();
  return years[0] === years.at(-1) ? `in ${years[0]}` : `between ${years[0]} and ${years.at(-1)}`;
};

function conceptRecurrence(context: Context): GeneratedCandidate[] {
  const { entities, events, incidence, allowed, specific } = prepare(context);
  const table = new Map(
    [...events.values()].map((event) => [
      event.id,
      new Set([
        ...[...(incidence.get(event.id)?.keys() ?? [])].filter(specific).map((a) => `actor:${a}`),
        ...event.themes.map((t) => `theme:${t}`),
        ...context.techniquesOf(event.id).map((t) => `technique:${t}`),
      ]),
    ]),
  );
  const values = (intent: readonly string[], kind: string) =>
    intent.filter((a) => a.startsWith(`${kind}:`)).map((a) => a.slice(kind.length + 1));

  return formalConcepts(table, MIN_CONCEPT_EVENTS)
    .map(({ extent, intent }) => ({
      extent: extent.sort(arrival),
      actors: values(intent, "actor"),
      themes: values(intent, "theme"),
      techniques: values(intent, "technique"),
    }))
    .filter((c) => c.actors.length > 0 && c.themes.length + c.techniques.length > 0)
    .sort(
      (a, b) => b.extent.length - a.extent.length || a.extent.join().localeCompare(b.extent.join()),
    )
    .map((c) => {
      const names = c.actors.map((id) => label(entities.get(id), id)).join(", ");
      const dates = c.extent.map((id) => events.get(id)?.date.start ?? "");
      const shared = [
        c.themes.length > 0 ? `theme ${c.themes.join(", ")}` : "",
        c.techniques.length > 0 ? `technique ${c.techniques.join(", ")}` : "",
      ].filter(Boolean);
      return makeCandidate({
        method: "concept_recurrence",
        method_version: VERSION,
        priority: Math.min(90, 40 + 10 * c.extent.length),
        question: `${c.extent.length} events ${spanOf(dates)} (${c.extent.join(", ")}) are recorded with ${names} and ${shared.join(" and ")}. Do the sources describe the same way of operating, or only the same subject?`,
        refs: [...c.extent, ...c.actors],
        evidences: c.extent.flatMap((id) => [
          id,
          ...c.actors.flatMap((actor) => incidence.get(id)?.get(actor) ?? []),
        ]),
        alternative_explanations: [
          "The recurrence may come from the choice of the events, or from a broad theme. The entity may appear as a target, a source or an authority, not as an author.",
        ],
        falsifiers: ["Sources that give the events different authors, means or purposes."],
        estimated_cost: 3,
      });
    })
    .filter(allowed);
}

function eventHypergraph(context: Context): GeneratedCandidate[] {
  const { entities, incidence, allowed, specific } = prepare(context);
  const pairs = adamicAdarPairs(
    new Map([...incidence].map(([event, actors]) => [event, new Set(actors.keys())])),
  ).filter((p) => p.shared.some(specific));
  const largest = Math.max(...pairs.map((p) => p.weight), Number.MIN_VALUE);
  return pairs
    .map((p) => {
      const names = p.shared.map((id) => label(entities.get(id), id)).join(", ");
      return makeCandidate({
        method: "event_hypergraph",
        method_version: VERSION,
        priority: 30 + (55 * p.weight) / largest,
        question: `${p.a} and ${p.b} are both recorded with ${names}. Do the sources connect the two events, or is the common presence a coincidence of the corpus?`,
        refs: [p.a, p.b],
        evidences: [p.a, p.b].flatMap((event) => [
          event,
          ...p.shared.flatMap((actor) => incidence.get(event)?.get(actor) ?? []),
        ]),
        alternative_explanations: [
          "Presence in the same events does not show coordination. A record used often makes pairs by itself.",
        ],
        falsifiers: ["Sources that explain each event without the other."],
        estimated_cost: 2,
      });
    })
    .filter(allowed);
}

/** Public events not yet reviewed, in order of arrival, with what a check of each would cover. */
function queueItems(context: Context) {
  const { events, incidence, specific } = prepare(context);
  return [...events.values()]
    .filter((e) => e.review.status === "imported_unreviewed")
    .sort((a, b) => arrival(a.id, b.id))
    .map((e) => ({
      id: e.id,
      covers: [
        ...e.themes.map((t) => `theme ${t}`),
        ...e.places.map((p) => `country ${p}`),
        ...e.sources.map((s) => `source ${s}`),
        ...[...(incidence.get(e.id)?.keys() ?? [])].filter(specific).map((a) => `entity ${a}`),
        `year ${e.date.start.slice(0, 4)}`,
      ],
    }));
}
const queueOf = (context: Context): QueueEntry[] =>
  verificationQueue(queueItems(context), QUEUE_SIZE, ARRIVAL_EVERY);

function verificationOrder(context: Context): GeneratedCandidate[] {
  const { allowed } = prepare(context);
  return queueOf(context)
    .map((entry, i) => {
      const why =
        entry.reason === "arrival"
          ? "it is the oldest event still waiting"
          : `it adds most to the events before it: ${entry.adds.join(", ")}`;
      return makeCandidate({
        method: "verification_queue",
        method_version: VERSION,
        priority: 90 - 2 * i,
        question: `Place ${i + 1} of the verification queue: ${entry.id}, because ${why}. Do its sources still support date, facts and evidence note?`,
        refs: [entry.id],
        evidences: [entry.id],
        alternative_explanations: [
          "The place depends on the attributes recorded, not on the gravity of the event or on doubts about it.",
        ],
        falsifiers: ["A completed verification of the event."],
        estimated_cost: 1,
      });
    })
    .filter(allowed);
}

const METHODS: Record<
  StructuralMethod,
  { description: string; run: (context: Context) => GeneratedCandidate[] }
> = {
  critical_bridges: {
    description:
      "Bridges and articulation points of the direct public relationships: which ones to check first.",
    run: criticalBridges,
  },
  concept_recurrence: {
    description: `Formal concepts on specific entity, theme and technique with at least ${MIN_CONCEPT_EVENTS} events.`,
    run: conceptRecurrence,
  },
  event_hypergraph: {
    description:
      "Pairs of events with a common specific entity, on the event-actor hypergraph with Adamic-Adar weights.",
    run: eventHypergraph,
  },
  verification_queue: {
    description:
      "Submodular verification queue of unreviewed public events, with a share in order of arrival.",
    run: verificationOrder,
  },
};

export function createStructuralGenerator(
  method: StructuralMethod,
  deps?: StructuralDeps,
): DiscoveryGenerator {
  const { description, run } = METHODS[method];
  return {
    metadata: { id: method, version: VERSION, description },
    // Best first: the order is part of the result, unlike in the other generators.
    generate: () => run(resolve(deps)),
  };
}

export type StructuralCounts = {
  relationships_read: number;
  events_read: number;
  bridges: number;
  articulation_points: number;
  recurrences: number;
  event_pairs: number;
  queue: { by_coverage: number; by_arrival: number };
};

/** Totals for the public Laboratory: no ID, no name, no score. */
export function structuralCounts(deps?: StructuralDeps): StructuralCounts {
  const context = resolve(deps);
  const found = criticalBridges(context);
  const queue = queueOf(context);
  return {
    relationships_read: context.dataset.relationships.filter((r) => !isParticipation(r)).length,
    events_read: prepare(context).events.size,
    bridges: found.filter((c) => c.refs.length > 1).length,
    articulation_points: found.filter((c) => c.refs.length === 1).length,
    recurrences: conceptRecurrence(context).length,
    event_pairs: eventHypergraph(context).length,
    queue: {
      by_coverage: queue.filter((q) => q.reason === "coverage").length,
      by_arrival: queue.filter((q) => q.reason === "arrival").length,
    },
  };
}
