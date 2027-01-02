import { existsSync } from "node:fs";
import {
  INVESTIGATION_UPDATES_OPEN,
  type InvestigationUpdate,
  readInvestigationUpdates,
  statementsOf,
  textsOf,
  verificationProblems,
} from "../editorial/investigation-updates.ts";
import { readM5References } from "../editorial/m5.ts";
import {
  COLLECTION_NAMES,
  type Dataset,
  type Entity,
  HYPOTHESIS_PRIORITY_FROM_BASELINE,
  type Hypothesis,
  type LocalizedText,
  releaseNote,
} from "../model/index.ts";
import {
  checkPersons,
  hiddenPersons,
  isBlocked,
  isGraphDerived,
  mentionsAny,
  namesAny,
  publicationDay,
} from "../persons/gate.ts";
import { BASELINE_FILES } from "../pipeline/baseline/files.ts";
import { aiEventEligible } from "../pipeline/event-release.ts";
import {
  type M5References,
  personReference,
  publicationEligible,
} from "../pipeline/evidence-policy.ts";
import { recordReleaseCheck } from "../pipeline/record-release.ts";
import { relationshipReleaseCheck } from "../pipeline/relationship-release.ts";
import { DEFAULT_REGISTER_PATH, suspendedRecordIds } from "../retractions/register.ts";
import { withCountries } from "./event-places.ts";

function defaultSuspendedRecordIds(): ReadonlySet<string> {
  return existsSync(DEFAULT_REGISTER_PATH) ? suspendedRecordIds() : new Set();
}

export type WithheldReason =
  | "needs_review"
  | "missing_original_provenance"
  | "ai_release_unavailable"
  | "ai_release_ineligible"
  | "person_lane_closed"
  | "pending_integration"
  | "withheld_endpoint"
  | "withheld_event"
  | "invalid_source"
  | "person_primary_missing"
  | "person_primary_unregistered"
  | "person_check_incomplete"
  | "person_check_suspended"
  | "names_withheld_person"
  | "legacy_hypothesis_changed"
  | "uncited_source_metadata"
  | "retraction_suspended";
export type Withheld = { id: string; collection: keyof Dataset; reasons: WithheldReason[] };
export type PublicationReport = {
  kind: "publication_report";
  dataset: Dataset;
  withheld: Withheld[];
  counts: Record<keyof Dataset, number>;
  projections: {
    id: string;
    omitted_events: string[];
    omitted_sources: string[];
    omitted_notes: number;
  }[];
  /**
   * IDs of published records whose public form differs from the canonical file
   * (filtered fields or references), sorted. The canonical record in Git is then
   * not the content that was exported.
   */
  transformed: string[];
  /** Persons of the canonical data that are not public, for leak checks. Never exported. */
  hidden_persons: Entity[];
  /** Reviews of public hypotheses that passed their gate, newest first. */
  investigation_updates: InvestigationUpdate[];
  /** Day the person guard was evaluated on. */
  evaluated_on: string;
};

/** Reviews on file and whether their release route is open. */
export type UpdatesInput = { open: boolean; records: readonly InvestigationUpdate[] };
const defaultUpdates = (): UpdatesInput => ({
  open: INVESTIGATION_UPDATES_OPEN,
  records: INVESTIGATION_UPDATES_OPEN ? readInvestigationUpdates() : [],
});

const OMITTED_TITLE: LocalizedText = {
  it: "Titolo omesso: nomina una persona non pubblicata",
  en: "Title omitted: it names a person who is not published",
};

function originalHypothesis(h: Hypothesis) {
  const entry = h.provenance.find(
    (p) => p.file === BASELINE_FILES.hypothesesCsv && "row" in p && p.original.id === h.id,
  );
  if (!entry || !("row" in entry)) return undefined;
  const o = entry.original;
  const node = (id: string | undefined) => (id?.startsWith("EV_") ? id.slice(3) : id);
  const same =
    node(o.subject) === h.subject &&
    node(o.object) === h.object &&
    o.hypothesis_type === h.hypothesis_type &&
    o.verification_question === h.question.it &&
    o.current_limit === h.current_limit.it &&
    o.evidence_needed === h.evidence_needed.it &&
    HYPOTHESIS_PRIORITY_FROM_BASELINE[o.priority ?? ""] === h.priority &&
    o.status === h.status &&
    (o.external_url?.trim() ? o.external_url : null) === h.external_url &&
    typeof o.source_docs === "string";
  return {
    same,
    events: (o.timeline_ids ?? "")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean),
    sources: (o.source_docs ?? "")
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

/**
 * Derive the public dataset and a minimal accounting of every withheld record.
 *
 * A person left without any public statement by the person guard is withheld
 * too, with the events that tell the same statement. That can withdraw other
 * relationships, so the projection repeats until no further person is hidden.
 */
export function publicationReport(
  canonical: Dataset,
  references: M5References = readM5References(),
  suspendedIds: ReadonlySet<string> = defaultSuspendedRecordIds(),
  today: string = publicationDay(),
  updates: UpdatesInput = defaultUpdates(),
): PublicationReport {
  const kinds = new Map(canonical.entities.map((e) => [e.id, e.kind]));
  const isPerson = (id: string) => kinds.get(id) === "person";
  const blocked = canonical.relationships.filter((r) =>
    isBlocked(checkPersons(r, isPerson, today)),
  );
  // A link deduced from the graph is a lead: it is neither published nor counted.
  const dataset = {
    ...canonical,
    relationships: canonical.relationships.filter((r) => !isGraphDerived(r)),
  };
  const candidates = new Set(blocked.flatMap((r) => [r.subject, r.object].filter(isPerson)));
  let hidden: ReadonlySet<string> = new Set();
  while (true) {
    const report = project(dataset, references, suspendedIds, today, blocked, hidden, updates);
    const shown = new Set(report.dataset.relationships.flatMap((r) => [r.subject, r.object]));
    const next = new Set([...hidden, ...[...candidates].filter((id) => !shown.has(id))]);
    if (next.size === hidden.size) return report;
    hidden = next;
  }
}

function project(
  dataset: Dataset,
  references: M5References,
  suspendedIds: ReadonlySet<string>,
  today: string,
  blocked: Dataset["relationships"],
  hidden: ReadonlySet<string>,
  updates: UpdatesInput,
): PublicationReport {
  const reasons = new Map<string, WithheldReason[]>();
  const add = (id: string, reason: WithheldReason) => {
    const list = reasons.get(id) ?? [];
    if (!list.includes(reason)) list.push(reason);
    reasons.set(id, list);
  };
  const isSuspended = (id: string) => {
    if (!suspendedIds.has(id)) return false;
    add(id, "retraction_suspended");
    return true;
  };
  const eligible = (r: {
    id: string;
    review: Parameters<typeof publicationEligible>[0]["review"];
    provenance: Parameters<typeof publicationEligible>[0]["provenance"];
  }) => {
    if (publicationEligible(r)) return true;
    if (r.review.status === "needs_review") add(r.id, "needs_review");
    else if (r.review.status === "ai_verified") add(r.id, "ai_release_unavailable");
    else add(r.id, "missing_original_provenance");
    return false;
  };
  let releaseCheck: ReturnType<typeof relationshipReleaseCheck> | undefined;
  /** An AI-verified relationship is admitted by its own protocol only, never by the other statuses' rules. */
  const relationshipEligible = (r: Dataset["relationships"][number]) => {
    if (r.review.status !== "ai_verified") return eligible(r);
    releaseCheck ??= relationshipReleaseCheck(dataset);
    const problems = releaseCheck(r);
    if (problems.includes("person")) add(r.id, "person_lane_closed");
    if (problems.some((p) => p !== "person")) add(r.id, "ai_release_ineligible");
    return problems.length === 0;
  };
  let nodeCheck: ReturnType<typeof recordReleaseCheck> | undefined;
  /** Entities and hypotheses: an AI-verified one passes its own protocol only. */
  const nodeEligible = (r: Dataset["entities"][number] | Dataset["hypotheses"][number]) => {
    if (r.review.status !== "ai_verified") return eligible(r);
    nodeCheck ??= recordReleaseCheck(dataset);
    if (nodeCheck(r).length === 0) return true;
    add(r.id, "ai_release_ineligible");
    return false;
  };
  const allSourceIds = new Set(dataset.sources.map((s) => s.id));
  const invalidSources = new Set(
    dataset.sources
      .filter(
        (s) =>
          suspendedIds.has(s.id) ||
          (s.review.status === "imported_unreviewed" && !publicationEligible(s)),
      )
      .map((s) => s.id),
  );
  const sourcesValid = (r: { id: string; sources: string[] }) => {
    if (r.sources.some((id) => invalidSources.has(id))) {
      add(r.id, "invalid_source");
      return false;
    }
    return true;
  };
  const persons = new Map(
    dataset.entities.filter((e) => e.kind === "person").map((e) => [e.id, e]),
  );
  const isPerson = (id: string) => persons.has(id);
  const suspends = (r: Dataset["relationships"][number]) =>
    checkPersons(r, isPerson, today)?.outcome === "suspend";
  const personReason = (r: Dataset["relationships"][number]) =>
    suspends(r) ? "person_check_suspended" : "person_check_incomplete";
  const unpublished = [...persons.values()].filter(
    (p) => hidden.has(p.id) || !publicationEligible(p),
  );
  const namesUnpublished = namesAny(unpublished);
  /** Event → persons whose blocked statement it would still tell. */
  const tied = new Map<string, Entity[]>();
  for (const r of blocked) {
    const people = [r.subject, r.object].flatMap((id) => {
      const person = persons.get(id);
      return person && (hidden.has(id) || suspends(r)) ? [person] : [];
    });
    for (const id of [r.subject, r.object, ...r.events])
      tied.set(id, [...(tied.get(id) ?? []), ...people]);
  }
  const textOf = (texts: (LocalizedText | null | undefined)[]) =>
    texts.map((t) => `${t?.it ?? ""}\n${t?.en ?? ""}`).join("\n");
  /** A record that names a person who is not public would tell what is withheld. */
  const silent = (id: string, text: string) => {
    if (!namesUnpublished(text) && !mentionsAny(tied.get(id) ?? [])(text)) return true;
    add(id, "names_withheld_person");
    return false;
  };
  const events = dataset.events.filter((e) => {
    const a = aiEventEligible(e, dataset.sources) || eligible(e);
    const b = sourcesValid(e);
    const s = !isSuspended(e.id);
    if (e.timeline_status !== "integrated") add(e.id, "pending_integration");
    const n = silent(
      e.id,
      textOf([
        e.title,
        e.description,
        e.category,
        e.geography,
        e.evidence_note,
        ...e.known_issues.map((k) => k.note),
      ]),
    );
    return a && b && s && n && e.timeline_status === "integrated";
  });
  const entities = dataset.entities.filter((e) => {
    const a = nodeEligible(e);
    const s = !isSuspended(e.id);
    if (hidden.has(e.id))
      for (const r of blocked)
        if (r.subject === e.id || r.object === e.id) add(e.id, personReason(r));
    return a && s && !hidden.has(e.id);
  });
  const eventIds = new Set(events.map((e) => e.id));
  const allEventIds = new Set(dataset.events.map((e) => e.id));
  const nodeIds = new Set([...eventIds, ...entities.map((e) => e.id)]);
  const endpoints = (r: { id: string; subject: string; object: string }) => {
    const ok = nodeIds.has(r.subject) && nodeIds.has(r.object);
    if (!ok) add(r.id, "withheld_endpoint");
    return ok;
  };
  const blockedIds = new Set(blocked.map((r) => r.id));
  const relationships = dataset.relationships.filter((r) => {
    const a = relationshipEligible(r),
      b = sourcesValid(r),
      c = endpoints(r),
      d = r.events.every((id) => eventIds.has(id)),
      s = !isSuspended(r.id);
    if (!d) add(r.id, "withheld_event");
    const ref =
      isPerson(r.subject) || isPerson(r.object)
        ? personReference(r, dataset.sources, references)
        : "direct";
    if (ref === "missing") add(r.id, "person_primary_missing");
    if (ref === "unregistered") add(r.id, "person_primary_unregistered");
    const p = !blockedIds.has(r.id);
    if (!p) add(r.id, personReason(r));
    const n = silent(r.id, textOf([r.caveat]));
    return a && b && c && d && s && p && n && ref !== "missing" && ref !== "unregistered";
  });
  const projections: PublicationReport["projections"] = [];
  const hypotheses = dataset.hypotheses.flatMap((h) => {
    const a = nodeEligible(h),
      b = sourcesValid(h),
      c = endpoints(h),
      s = !isSuspended(h.id),
      n = silent(h.id, textOf([h.question, h.current_limit, h.evidence_needed]));
    const original = h.review.status === "imported_unreviewed" ? originalHypothesis(h) : undefined;
    if (h.review.status === "imported_unreviewed" && !original?.same)
      add(h.id, "legacy_hypothesis_changed");
    // Unknown references are not silently projected away; validation must reject them.
    // A projected legacy hypothesis keeps only events that are public and in its original row.
    const events = h.events.filter(
      (id) =>
        !allEventIds.has(id) || (eventIds.has(id) && (!original || original.events.includes(id))),
    );
    const validEvents = events.every((id) => eventIds.has(id));
    if (!validEvents) add(h.id, "withheld_event");
    if (
      !a ||
      !b ||
      !c ||
      !s ||
      !n ||
      !validEvents ||
      (h.review.status === "imported_unreviewed" && !original?.same)
    )
      return [];
    const sources = original
      ? h.sources.filter((id) => original.sources.includes(id) || !allSourceIds.has(id))
      : h.sources;
    const notes = original ? [] : h.review.notes;
    const omitted_events = h.events.filter((id) => !events.includes(id));
    const omitted_sources = h.sources.filter((id) => !sources.includes(id));
    const omitted_notes = h.review.notes.length - notes.length;
    if (omitted_events.length || omitted_sources.length || omitted_notes)
      projections.push({ id: h.id, omitted_events, omitted_sources, omitted_notes });
    return [{ ...h, events, sources, review: { ...h.review, notes } }];
  });
  const exposures = dataset.exposures.filter((r) => {
    const a = eligible(r),
      b = sourcesValid(r),
      s = !isSuspended(r.id);
    return a && b && s;
  });
  // A review is shown whole or not at all: dropping one statement could drop the contrary evidence.
  const hypothesisIds = new Set(hypotheses.map((h) => h.id));
  const namesPerson = namesAny([...persons.values()]);
  const investigation_updates = updates.records
    .filter(
      (u) =>
        updates.open &&
        verificationProblems(u).length === 0 &&
        u.date <= today &&
        !isSuspended(u.id) &&
        hypothesisIds.has(u.hypothesis) &&
        statementsOf(u).every(
          (s) =>
            s.events.every((id) => eventIds.has(id)) &&
            s.sources.every((id) => allSourceIds.has(id) && !invalidSources.has(id)),
        ) &&
        !textsOf(u).some(namesPerson),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  // An entity has no `sources` field: a released one rests on the two sources of its note.
  const entitySources = entities.flatMap((e) => {
    const note = e.review.status === "ai_verified" ? releaseNote(e) : undefined;
    return note ? [note.primary, note.crosscheck] : [];
  });
  const cited = new Set([
    ...[...events, ...relationships, ...hypotheses, ...exposures].flatMap((r) => r.sources),
    ...entitySources,
    ...investigation_updates.flatMap((u) => statementsOf(u).flatMap((s) => s.sources)),
  ]);
  const selected = dataset.sources.filter((s) => {
    if (isSuspended(s.id)) return false;
    if (publicationEligible(s)) return true;
    if (s.review.status === "needs_review" && cited.has(s.id)) return true;
    if (s.review.status === "needs_review") add(s.id, "uncited_source_metadata");
    else eligible(s);
    return false;
  });
  const sourceIds = new Set(selected.map((s) => s.id));
  const sources = selected.map((s) => {
    const cited_in = s.cited_in.filter((id) => sourceIds.has(id));
    // A source stays citable by its ID when its title names a person who is not public.
    return namesUnpublished(textOf([s.title]))
      ? { ...s, title: OMITTED_TITLE, cited_in }
      : { ...s, cited_in };
  });
  const visible: Dataset = {
    events: events.map(withCountries),
    entities,
    relationships,
    hypotheses,
    sources,
    exposures,
  };
  const withheld: Withheld[] = COLLECTION_NAMES.flatMap((collection) => {
    const ids = new Set(visible[collection].map((r) => r.id));
    return dataset[collection]
      .filter((r) => !ids.has(r.id))
      .map((r) => {
        const why = reasons.get(r.id);
        if (!why?.length) throw new Error(`Missing publication reason for ${r.id}`);
        return { id: r.id, collection, reasons: [...why].sort() };
      });
  }).sort((a, b) => a.collection.localeCompare(b.collection) || a.id.localeCompare(b.id));
  const counts = Object.fromEntries(
    COLLECTION_NAMES.map((c) => [c, withheld.filter((r) => r.collection === c).length]),
  ) as Record<keyof Dataset, number>;
  const transformed = COLLECTION_NAMES.flatMap((collection) => {
    const canonical = new Map<string, unknown>(dataset[collection].map((r) => [r.id, r]));
    return visible[collection]
      .filter((r) => JSON.stringify(r) !== JSON.stringify(canonical.get(r.id)))
      .map((r) => r.id);
  }).sort();
  return {
    kind: "publication_report",
    hidden_persons: hiddenPersons(dataset, visible),
    investigation_updates,
    evaluated_on: today,
    dataset: visible,
    withheld,
    counts,
    projections,
    transformed,
  };
}

/**
 * The registry that may be published. A person's ID is made from the name, so
 * withheld persons are only counted, never listed.
 */
export function publicRegistry(report: PublicationReport): Withheld[] {
  const persons = new Set(report.hidden_persons.map((p) => p.id));
  return report.withheld.filter((w) => !persons.has(w.id));
}

export function publishedDataset(
  dataset: Dataset,
  references?: M5References,
  suspendedIds?: ReadonlySet<string>,
  today?: string,
): Dataset {
  return publicationReport(dataset, references, suspendedIds, today).dataset;
}
