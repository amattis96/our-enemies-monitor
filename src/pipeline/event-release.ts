import { isDeepStrictEqual } from "node:util";
import {
  Entity,
  Event,
  Hypothesis,
  Relationship,
  releaseNote,
  type Source,
} from "../model/index.ts";
import { type PersonIndex, possibleNames } from "../persons/signals.ts";
import { releaseBatch } from "./batch-release.ts";
import type { Flag } from "./diff.ts";
import type { DataFile } from "./load.ts";
import { editorialRelation, independentSources } from "./source-independence.ts";
import { localizedTexts, translationProblem } from "./translations.ts";

const marker =
  /^AI-Event: Task C; reviewed_head=([a-f0-9]{40}); date=(\d{4}-\d{2}-\d{2}); primary=(WEB-EXT-\d{3}); crosscheck=(WEB-EXT-\d{3}); risk=ordinary; basis=(.{30,}); limits=(.{20,})$/;

/** Last Fonte_09 event. EXT-001 to EXT-034 are open to batches only, since the person guard (docs/automation/PERSON_GUARD.md). */
const LAST_PROTECTED_EVENT = 34;

type EventReceipt = { head: string; primary: string; other: string };

/** The two-provider note of a batch release. */
export function batchEventReceipt(e: Event): EventReceipt | null {
  const note = releaseNote(e);
  if (!note || note.date < e.date.start) return null;
  return { head: note.head, primary: note.primary, other: note.crosscheck };
}

/** The single-event note of Task C. */
export function eventReceipt(e: Event): EventReceipt | null {
  const notes = e.review.notes.filter((n) => n.startsWith("AI-Event:"));
  const m = notes.length === 1 ? marker.exec(notes[0] ?? "") : null;
  if (!m?.[1] || !m[2] || !m[3] || !m[4] || m[3] === m[4]) return null;
  const date = Date.parse(m[2]);
  if (
    !Number.isFinite(date) ||
    new Date(date).toISOString().slice(0, 10) !== m[2] ||
    date > Date.now() ||
    m[2] < e.date.start
  )
    return null;
  return { head: m[1], primary: m[3], other: m[4] };
}

export function aiEventEligible(e: Event, sources: readonly Source[]): boolean {
  const batch = batchEventReceipt(e);
  const receipt = batch ?? eventReceipt(e);
  if (
    !receipt ||
    e.review.status !== "ai_verified" ||
    !/^EXT-\d{3}$/.test(e.id) ||
    (Number(e.id.slice(4)) <= LAST_PROTECTED_EVENT && !batch) ||
    e.timeline_status !== "integrated" ||
    e.record_type !== "event" ||
    e.provenance.length ||
    e.known_issues.length ||
    !e.evidence_note?.it.trim() ||
    !e.url?.startsWith("https://") ||
    e.date.precision !== "day" ||
    !["E1", "E2"].includes(e.evidence_level ?? "")
  )
    return false;
  const cited = sources.filter((s) => e.sources.includes(s.id));
  if (new Set(e.sources).size !== cited.length) return false;
  const primary = cited.find((s) => s.id === receipt.primary);
  const other = cited.find((s) => s.id === receipt.other);
  if (
    !primary ||
    !other ||
    primary.type !== "external_reference" ||
    other.type !== "external_reference" ||
    !primary.publisher ||
    !other.publisher ||
    primary.publisher === other.publisher ||
    !primary.urls.includes(e.url)
  )
    return false;
  if (batch && !independentSources(primary, other, e.url, new Map(sources.map((s) => [s.id, s]))))
    return false;
  const url = new URL(e.url);
  return (
    other.urls.some((u) => u.startsWith("https://") && new URL(u).hostname !== url.hostname) &&
    cited.some(
      (s) =>
        s.type === "corpus_document" &&
        s.files.some((f) => f.startsWith("sources/incremental/")) &&
        primary.cited_in.includes(s.id) &&
        other.cited_in.includes(s.id),
    )
  );
}

/**
 * The only edit allowed on a published AI-verified record: a first, complete
 * machine English translation. Everything else must stay identical.
 */
export function onlyAddsMachineEnglish(
  before: string,
  after: string,
  schema: typeof Event | typeof Relationship | typeof Entity | typeof Hypothesis = Event,
): boolean {
  const old = schema.parse(JSON.parse(before));
  const next = schema.parse(JSON.parse(after));
  if (old.review.translations || localizedTexts(old).some((text) => text.en !== undefined)) {
    return false;
  }
  if (next.review.translations?.en?.status !== "machine" || translationProblem(next) !== null) {
    return false;
  }
  const stripped = structuredClone(next);
  for (const text of localizedTexts(stripped)) delete text.en;
  delete stripped.review.translations;
  return isDeepStrictEqual(stripped, old);
}

const TRANSLATED = {
  events: Event,
  entities: Entity,
  relationships: Relationship,
  hypotheses: Hypothesis,
} as const;

/** A translation branch adds first machine English texts to existing records and nothing else. */
export function translationFlags(
  branch: string,
  before: readonly DataFile[],
  after: readonly DataFile[],
): Flag[] {
  if (!branch.startsWith("agent/translate-")) return [];
  return after.flatMap((file) => {
    const old = before.find((f) => f.path === file.path);
    const schema = TRANSLATED[file.collection as keyof typeof TRANSLATED];
    if (old && schema && onlyAddsMachineEnglish(old.text, file.text, schema)) return [];
    return [
      {
        id: file.path,
        message: "A translation branch may only add a first, complete machine English text",
        severity: "error" as const,
        waivable: false,
      },
    ];
  });
}

/** Any natural person in an event: linked by a relationship, or named in its texts. */
function reachesPerson(e: Event, persons: PersonIndex): boolean {
  return (
    persons.touchesPerson(e.id) ||
    [...localizedTexts(e).flatMap((t) => [t.it, t.en]), ...e.review.notes].some(
      (text) => text !== undefined && persons.names(text),
    )
  );
}

export const GROUP_PROBLEMS = {
  same: "The two sources belong to one editorial group: they count once",
  unknown:
    "The editorial group of a source is unknown: it is not an independent confirmation (docs/audit/programme-2026-12/editori/)",
} as const;

/** Relation between the groups of the two sources of the note. */
function sourceGroups(e: Event, sources: ReadonlyMap<string, Source>, batch: boolean) {
  const receipt = batch ? batchEventReceipt(e) : eventReceipt(e);
  const [primary, other] = [receipt?.primary, receipt?.other].map((id) => sources.get(id ?? ""));
  return primary && other ? editorialRelation(primary, other) : "unknown";
}

export type EventReleaseContext = {
  persons: PersonIndex;
  /** Reasons why the released record is still not public. */
  withheld: (id: string) => readonly string[];
};

/**
 * Transition rules, checked on the diff. A batch branch needs `context`.
 * `before` and `after` hold changed records only; `allSources` is the whole register.
 */
export function releaseFlags(
  branch: string,
  touched: string[],
  before: DataFile[],
  after: DataFile[],
  allSources: readonly Source[],
  at: (sha: string, path: string) => string | null,
  context?: EventReleaseContext,
): Flag[] {
  const blocked = (id: string, message: string): Flag => ({
    id,
    message,
    severity: "error",
    waivable: false,
  });
  const batch = releaseBatch(branch);
  const settled = new Set<string>();
  for (const file of before) {
    if (file.collection === "events" && JSON.parse(file.text).review?.status === "ai_verified") {
      const now = after.find((f) => f.path === file.path);
      if (now && onlyAddsMachineEnglish(file.text, now.text)) {
        settled.add(file.path);
        continue;
      }
      return [
        blocked(
          file.path,
          "AI-verified event is frozen, except for a first machine English translation. Use the retraction register for suspension.",
        ),
      ];
    }
  }

  /** Why this event cannot be released on this branch, or null. */
  const problem = (file: DataFile, next: Event): string | null => {
    const path = `data/events/${next.id}.json`;
    const prior = before.find((f) => f.path === file.path);
    const receipt = batch ? batchEventReceipt(next) : eventReceipt(next);
    const inScope = batch
      ? batch.accepts(next.id)
      : branch === `agent/publish-${next.id}` && touched.length === 1 && touched[0] === path;
    if (!prior || !receipt || !inScope || at(receipt.head, path) !== prior.text)
      return batch
        ? "Batch event release requires a two-provider note, a record of this branch's list and the reviewed base blob"
        : "Event release requires a dedicated branch and reviewed base blob";
    const old = Event.parse(JSON.parse(prior.text));
    if (old.review.status !== "needs_review" || old.timeline_status !== "pending_integration")
      return "Only pending candidates may be released";
    const note = next.review.notes.at(-1);
    if (!note?.startsWith(batch ? "AI-Release:" : "AI-Event:")) return "Missing appended receipt";
    const expected = {
      ...old,
      timeline_status: "integrated",
      review: { ...old.review, status: "ai_verified", notes: [...old.review.notes, note] },
    };
    if (!isDeepStrictEqual(next, expected)) return "Substantive change during event release";
    if (!batch) return null;
    if (!context || reachesPerson(next, context.persons))
      return "The event concerns a natural person: excluded from batch release";
    const reasons = context.withheld(next.id);
    return reasons.length > 0
      ? `The released event would stay withheld: ${reasons.join(", ")}`
      : null;
  };

  const sources = new Map(allSources.map((s) => [s.id, s]));
  const flags: Flag[] = [];
  let released = false;
  for (const file of after) {
    if (file.collection !== "events" || settled.has(file.path)) continue;
    const raw = JSON.parse(file.text);
    if (raw.review?.status !== "ai_verified") continue;
    released = true;
    const next = Event.parse(raw);
    const message = problem(file, next);
    if (message) flags.push(blocked(next.id, message));
    const groups = message ? "distinct" : sourceGroups(next, sources, batch !== null);
    if (groups === "same" || (groups === "unknown" && batch))
      flags.push(blocked(next.id, GROUP_PROBLEMS[groups]));
    else if (groups === "unknown")
      flags.push({ id: next.id, severity: "attention", message: GROUP_PROBLEMS[groups] });
    // Persons absent from the graph: only a reader can tell them from places and bodies.
    const texts = [next.title.it, next.description.it, next.evidence_note?.it ?? ""];
    const names = batch ? [...new Set(texts.flatMap(possibleNames))] : [];
    if (names.length > 0)
      flags.push({
        id: next.id,
        severity: "attention",
        message: `possible personal names, exclude the event if any is a natural person: ${names.join(", ")}`,
      });
  }
  if (branch.startsWith("agent/publish-EXT-") && !released)
    flags.push(blocked(branch, "Missing AI event release"));
  return flags;
}
