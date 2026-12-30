import { classifyRelationship } from "../../claims/canonical-predicates.ts";
import { activePairKeys, pairKey } from "../../editorial/inferences.ts";
import type { Dataset, Event, Theme } from "../../model/index.ts";
import type { DiscoveryGenerator, GeneratedCandidate, GeneratorContext } from "./interface.ts";
import {
  buildDirectPairSet,
  buildEligibleMappedRelationships,
  buildNodeMap,
  type GeneratorDeps,
  makeCandidate,
  resolveGeneratorDeps,
  resolveNodeLabel,
} from "./open-triads.ts";

/** The only themes whose events can have an undeclared sponsor worth asking about. */
export const HOSTILE_ACT_THEMES: readonly Theme[] = [
  "hybrid_sabotage",
  "cyber",
  "information_manipulation",
];

/**
 * Events the generator may question: sabotage, intrusion or manipulation, with an
 * attribution already public. Asking who is behind a summit, an acquisition or a
 * sanctions package would suggest a sponsor where there is no hostile act.
 */
export function attributedHostileEvents(dataset: Dataset): Set<string> {
  const hostile = new Set(
    dataset.events
      .filter(
        (e) =>
          e.record_type === "event" &&
          e.review.status !== "needs_review" &&
          e.themes.some((t) => HOSTILE_ACT_THEMES.includes(t)),
      )
      .map((e) => e.id),
  );
  const attributed = new Set<string>();
  for (const r of dataset.relationships) {
    if (r.review.status === "needs_review") continue;
    const predicate = classifyRelationship(r).mapping.canonical_predicate;
    if (
      r.evidence_level !== "E2" &&
      predicate !== "ATTRIBUTED_TO" &&
      predicate !== "ATTRIBUTED_BY_AUTHORITY"
    )
      continue;
    for (const id of [r.subject, r.object, ...r.events]) if (hostile.has(id)) attributed.add(id);
  }
  return attributed;
}

/**
 * PK-11: Identifies missing links in documented chains, only for `attributedHostileEvents`:
 * 1. Events with documented participants or an attributed actor lacking a COMMISSIONED/CONTROLLED link.
 * 2. Documented CONTROLLED/OWNED chains reaching an intermediary without a direct link to the target event.
 */
export function createMissingLinksGenerator(deps?: GeneratorDeps): DiscoveryGenerator {
  return {
    metadata: {
      id: "missing_links",
      version: "1.1.0",
      description:
        "Finds missing structural links behind publicly attributed sabotage, intrusion or manipulation events while excluding forbidden pairs and unmapped predicates.",
    },
    generate(_context: GeneratorContext): GeneratedCandidate[] {
      const { dataset, inferenceRegistry } = resolveGeneratorDeps(deps);
      const nodeMap = buildNodeMap(dataset);
      const directPairs = buildDirectPairSet(dataset);
      const forbiddenPairs = activePairKeys(inferenceRegistry);
      const eligible = buildEligibleMappedRelationships(dataset, inferenceRegistry);

      const inScope = attributedHostileEvents(dataset);
      const eventsById = new Map<string, Event>(
        dataset.events.filter((e) => inScope.has(e.id)).map((e) => [e.id, e]),
      );
      const candidates: GeneratedCandidate[] = [];
      const seenKeys = new Set<string>();
      const push = (c: GeneratedCandidate) => {
        if (c.dedup_key && !seenKeys.has(c.dedup_key)) {
          seenKeys.add(c.dedup_key);
          candidates.push(c);
        }
      };

      // Pattern 1: Event has PARTICIPATED_IN or ATTRIBUTED_TO but no COMMISSIONED/CONTROLLED link
      const eventLinks = new Map<
        string,
        { hasCommissionOrControl: boolean; participants: string[]; relIds: string[] }
      >();
      for (const item of eligible) {
        const pred = item.mapping.canonical_predicate;
        // ATTRIBUTED_TO reads act -> actor; the attributing authority is never an actor here.
        const attributed = pred === "ATTRIBUTED_TO";
        const { subject, object } = item.relationship;
        const [actor, target] = attributed ? [object, subject] : [subject, object];
        if (!eventsById.has(target)) continue;
        const entry = eventLinks.get(target) ?? {
          hasCommissionOrControl: false,
          participants: [],
          relIds: [],
        };
        if (pred === "COMMISSIONED" || pred === "CONTROLLED") {
          entry.hasCommissionOrControl = true;
        } else if (pred === "PARTICIPATED_IN" || attributed) {
          entry.participants.push(actor);
          entry.relIds.push(item.relationship.id);
        }
        eventLinks.set(target, entry);
      }

      for (const [eventId, info] of eventLinks.entries()) {
        if (info.hasCommissionOrControl || info.participants.length === 0) continue;
        const ev = eventsById.get(eventId);
        if (!ev) continue;
        const primaryActor = info.participants[0];
        if (!primaryActor || forbiddenPairs.has(pairKey(primaryActor, eventId))) continue;

        push(
          makeCandidate({
            method: "missing_links",
            method_version: "1.1.0",
            priority: 62,
            question: `Event ${ev.id} (${ev.title.it}) has documented participation/attribution (${info.relIds.join(", ")}) but lacks a documented commissioning or operational control link. Is there a missing upstream sponsor/executor link?`,
            refs: [ev.id, ...info.participants, ...info.relIds],
            evidences: info.relIds,
            alternative_explanations: [
              "Event occurred without centralized tasking or attribution remains unestablished.",
            ],
            falsifiers: [
              "Primary investigation confirming autonomous action or lack of upstream tasking.",
            ],
            estimated_cost: 2,
          }),
        );
      }

      // Pattern 2: Documented CONTROLLED/OWNED(A->B) + PARTICIPATED_IN(B->Event) without A->Event
      const controlEdges = eligible.filter(
        (i) =>
          i.mapping.canonical_predicate === "CONTROLLED" ||
          i.mapping.canonical_predicate === "OWNED",
      );
      const partEdges = eligible.filter(
        (i) =>
          i.mapping.canonical_predicate === "PARTICIPATED_IN" &&
          eventsById.has(i.relationship.object),
      );

      for (const ctrl of controlEdges) {
        for (const part of partEdges) {
          if (ctrl.relationship.object !== part.relationship.subject) continue;
          const source = ctrl.relationship.subject;
          const bridge = ctrl.relationship.object;
          const targetEvent = part.relationship.object;
          const pair = pairKey(source, targetEvent);
          if (directPairs.has(pair) || forbiddenPairs.has(pair)) continue;

          push(
            makeCandidate({
              method: "missing_links",
              method_version: "1.1.0",
              priority: 66,
              question: `${resolveNodeLabel(nodeMap, source)} controls/owns ${resolveNodeLabel(nodeMap, bridge)} (${ctrl.relationship.id}), which participated in ${targetEvent} (${part.relationship.id}): is a direct operational or awareness link for ${source} missing?`,
              refs: [source, bridge, targetEvent, ctrl.relationship.id, part.relationship.id],
              evidences: [ctrl.relationship.id, part.relationship.id],
              alternative_explanations: [
                `${bridge} acted within routine operations without specific direction from ${source} for ${targetEvent}.`,
              ],
              falsifiers: [
                `Governance or operational records showing ${source} had no involvement in ${targetEvent}.`,
              ],
              estimated_cost: 2,
            }),
          );
        }
      }

      return candidates.sort((a, b) => (a.dedup_key ?? "").localeCompare(b.dedup_key ?? ""));
    },
  };
}

export const missingLinksGenerator: DiscoveryGenerator = createMissingLinksGenerator();
