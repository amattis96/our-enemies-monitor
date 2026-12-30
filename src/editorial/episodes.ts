import { readFileSync } from "node:fs";
import { z } from "zod";
import { type Dataset, EPISODE_PHASES, TRANSLATION_STATUSES } from "../model/index.ts";
import { EPISODE_ID, EVENT_ID, SOURCE_ID } from "../model/schemas.ts";
import { namesAny } from "../persons/gate.ts";
import { repoPath } from "../pipeline/paths.ts";
import type { Issue } from "../pipeline/validate.ts";

/**
 * Registry of episodes: the documented phases of one fact (announcement,
 * implementation, outcome, correction). A versioned editorial file, like the
 * inference registry: it links events that are already published and frozen
 * without editing them. `src/site/episodes.ts` projects it publicly.
 *
 * An episode exists only when a record already declares the link, or when every
 * phase names the same numbered official act. Two similar
 * records are not an episode, and a recurrence is not coordination.
 */

export const EPISODE_REGISTRY_PATH = "docs/audit/episodes/registry.v1.json";
/** AGENTS.md, Item 92: the opening summary of a public page. */
export const SUMMARY_MAX_WORDS = 40;

const Text = z.strictObject({ it: z.string().min(3), en: z.string().min(3) });
/** What a statement rests on: it is shown only when all of it is public. */
const basis = {
  records: z.array(z.string().regex(EVENT_ID)).min(1),
  sources: z.array(z.string().regex(SOURCE_ID)),
};

export const Episode = z.strictObject({
  id: z.string().regex(EPISODE_ID),
  title: Text,
  summary: z.strictObject({ text: Text, ...basis }),
  phases: z
    .array(z.strictObject({ event: z.string().regex(EVENT_ID), phase: z.enum(EPISODE_PHASES) }))
    .min(2),
  /** The record that already declares the link, with its literal words. */
  declared_by: z.strictObject({ record: z.string().regex(EVENT_ID), text: z.string().min(10) }),
  /** Official act named in the same words by every phase: one act, not a resemblance. */
  shared_act: z.string().min(10).optional(),
  /** Bodies and what they did in the episode. Never a natural person. */
  roles: z.array(z.strictObject({ actor: Text, text: Text, ...basis })),
  evidence: z.array(
    z.strictObject({ polarity: z.enum(["supporting", "contrary"]), text: Text, ...basis }),
  ),
  /** What the archive said before and what it says after a later phase. */
  changes: z.array(z.strictObject({ topic: Text, before: Text, after: Text, ...basis })),
  open_questions: z.array(z.strictObject({ text: Text, ...basis })).min(1),
  translation_status: z.enum(TRANSLATION_STATUSES),
  state: z.enum(["proposta", "revisionata"]),
  proposed_by: z.string().min(3),
  reviewer: z.string().nullable(),
  reviewed_on: z.iso.date().nullable(),
});
export type Episode = z.infer<typeof Episode>;

export const EpisodeRegistry = z.strictObject({
  registry: z.literal("episodes"),
  version: z.literal(1),
  as_of_commit: z.string().regex(/^[a-f0-9]{7,40}$/),
  notes: z.array(z.string().min(10)),
  episodes: z.array(Episode),
});
export type EpisodeRegistry = z.infer<typeof EpisodeRegistry>;

export function readEpisodeRegistry(): EpisodeRegistry {
  return EpisodeRegistry.parse(JSON.parse(readFileSync(repoPath(EPISODE_REGISTRY_PATH), "utf8")));
}

/** Every localized text of an episode, for the checks on wording. */
function textsOf(episode: Episode): string[] {
  return [
    episode.title,
    episode.summary.text,
    ...episode.roles.flatMap((r) => [r.actor, r.text]),
    ...episode.evidence.map((e) => e.text),
    ...episode.changes.flatMap((c) => [c.topic, c.before, c.after]),
    ...episode.open_questions.map((q) => q.text),
  ].flatMap((text) => [text.it, text.en]);
}

const RECORD_ID = /\b(?:TL-\d{4}|(?:WEB-)?EXT-\d{3}|G-\d{4}|H\d{2,3})\b/;
export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** Referential and policy checks against the canonical dataset; all are errors. */
export function validateEpisodeRegistry(registry: EpisodeRegistry, dataset: Dataset): Issue[] {
  const errors: string[] = [];
  const events = new Map(dataset.events.map((e) => [e.id, e]));
  const sources = new Set(dataset.sources.map((s) => s.id));
  const namesPerson = namesAny(dataset.entities.filter((e) => e.kind === "person"));
  const ids = new Set<string>();
  const phaseOf = new Map<string, string>();

  for (const episode of registry.episodes) {
    const fail = (message: string) => errors.push(`${episode.id}: ${message}`);
    if (ids.has(episode.id)) fail("duplicate episode");
    ids.add(episode.id);

    const members = episode.phases.map((p) => p.event);
    for (const { event, phase } of episode.phases) {
      if (!events.has(event)) fail(`unknown event ${event}`);
      if (phaseOf.has(event)) fail(`event ${event} is already a phase of an episode`);
      phaseOf.set(event, `${episode.id} ${phase}`);
    }
    const starts = members.map((id) => events.get(id)?.date.start ?? "");
    if (starts.some((start, i) => i > 0 && start < (starts[i - 1] ?? "")))
      fail("phases must follow the dates of their events");

    const { record, text } = episode.declared_by;
    const declaring = members.includes(record) ? events.get(record) : undefined;
    if (!declaring) fail(`declared_by must be one of its phases, not ${record}`);
    else if (![...declaring.review.notes, declaring.description.it].some((n) => n.includes(text)))
      fail(`${record} does not say "${text}"`);
    const act = episode.shared_act;
    if (act !== undefined) {
      if (!text.includes(act)) fail("declared_by.text must name the shared act");
      for (const id of members)
        if (!events.get(id)?.description.it.includes(act)) fail(`${id} does not name "${act}"`);
    } else if (!members.some((id) => id !== record && text.includes(id)))
      fail("declared_by.text must name another phase");

    const statements = [
      episode.summary,
      ...episode.roles,
      ...episode.evidence,
      ...episode.changes,
      ...episode.open_questions,
    ];
    for (const statement of statements) {
      for (const id of statement.records)
        if (!members.includes(id)) fail(`record ${id} is not a phase of the episode`);
      for (const id of statement.sources) {
        if (!sources.has(id)) fail(`unknown source ${id}`);
        else if (!statement.records.some((r) => events.get(r)?.sources.includes(id)))
          fail(`source ${id} is not cited by ${statement.records.join(", ")}`);
      }
    }
    // The summary describes the whole episode: with one phase withheld it cannot be shown.
    if (members.some((id) => !episode.summary.records.includes(id)))
      fail("the summary must list every phase");
    for (const lang of ["it", "en"] as const)
      if (wordCount(episode.summary.text[lang]) > SUMMARY_MAX_WORDS)
        fail(`summary.${lang} exceeds ${SUMMARY_MAX_WORDS} words`);
    for (const value of textsOf(episode)) {
      if (RECORD_ID.test(value)) fail(`a text names a record ID: "${value}"`);
      if (namesPerson(value)) fail("a text names a person");
    }

    const reviewed = Boolean(episode.reviewer && episode.reviewed_on);
    if (episode.state === "revisionata" && !reviewed)
      fail("revisionata requires reviewer and reviewed_on");
    if (episode.state === "proposta" && (episode.reviewer || episode.reviewed_on))
      fail("proposta must not carry reviewer or reviewed_on");
  }

  for (const event of dataset.events) {
    if (!event.episode) continue;
    if (phaseOf.get(event.id) !== `${event.episode.id} ${event.episode.phase}`)
      errors.push(`${event.id}: its episode field does not match the registry`);
  }
  return errors.map((message) => ({ severity: "error", file: EPISODE_REGISTRY_PATH, message }));
}
