import type { Episode, EpisodeRegistry } from "../editorial/episodes.ts";
import {
  EVIDENCE_LEVEL_LABELS,
  EVIDENCE_LEVELS,
  type Event,
  type EvidenceLevel,
  type Language,
  type LocalizedText,
} from "../model/index.ts";
import { textOf } from "./i18n.ts";
import { CC0_URL } from "./jsonld.ts";
import type { ReadModel } from "./read-model.ts";
import { EPISODE_PHASE_LABELS, EPISODE_PHASE_LIMITS } from "./vocabulary.ts";

/**
 * N3: public dossiers, one per episode with at least two public phases. Everything
 * comes from the registry (`src/editorial/episodes.ts`) and the public read model:
 * a statement resting on a withheld record or source is dropped, and an episode
 * whose summary rests on one has no page at all.
 */

export type DossierPhase = {
  event: Event;
  phase: Episode["phases"][number]["phase"];
  /** First day the archive held a source of this phase; null when not recorded. */
  acquired_on: string | null;
  /** Days from the fact to the acquisition; null when either day is unknown. */
  lag_days: number | null;
};

export type Dossier = Pick<
  Episode,
  "id" | "title" | "roles" | "changes" | "open_questions" | "translation_status" | "state"
> & {
  summary: Episode["summary"]["text"];
  phases: DossierPhase[];
  supporting: Episode["evidence"];
  contrary: Episode["evidence"];
  /** Evidence levels of the phases, never merged into one score. */
  levels: EvidenceLevel[];
  /** Public sources cited by the phases and the statements. */
  sources: string[];
  /** No documented outcome: the episode stays open, whatever its age. */
  open: boolean;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ARCHIVED = /^sources\/incremental\/.*_(\d{4}-\d{2}-\d{2})\.md$/;

/**
 * Earliest acquisition among the sources of an event: the date of the archived
 * corpus document that brought it in, or a receipt of the source itself. The
 * publication date of a source never stands in for it.
 */
export function acquisitionDay(event: Event, model: ReadModel): string | null {
  const days = event.sources.flatMap((id) => {
    const source = model.source(id);
    if (!source) return [];
    return [
      ...source.files.flatMap((file) => ARCHIVED.exec(file)?.[1] ?? []),
      ...(source.receipts ?? []).map((r) => r.acquired_on),
    ];
  });
  return days.sort()[0] ?? null;
}

function daysBetween(from: string, to: string): number | null {
  if (!DAY.test(from) || !DAY.test(to)) return null;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  return days >= 0 ? days : null;
}

export function buildDossiers(registry: EpisodeRegistry, model: ReadModel): Dossier[] {
  const isPublic = (statement: { records: string[]; sources: string[] }) =>
    statement.records.every((id) => model.event(id)) &&
    statement.sources.every((id) => model.source(id));

  return registry.episodes.flatMap((episode): Dossier[] => {
    const phases = episode.phases.flatMap(({ event: id, phase }): DossierPhase[] => {
      const event = model.event(id);
      if (!event) return [];
      const acquired_on = acquisitionDay(event, model);
      const lag_days = acquired_on ? daysBetween(event.date.start, acquired_on) : null;
      return [{ event, phase, acquired_on, lag_days }];
    });
    if (phases.length < 2 || !isPublic(episode.summary)) return [];
    const evidence = episode.evidence.filter(isPublic);
    const roles = episode.roles.filter(isPublic);
    const changes = episode.changes.filter(isPublic);
    const open_questions = episode.open_questions.filter(isPublic);
    const cited = new Set([
      ...phases.flatMap((p) => p.event.sources.filter((id) => model.source(id))),
      ...[...evidence, ...roles, ...changes, ...open_questions].flatMap((s) => s.sources),
    ]);
    const levels = new Set(phases.map((p) => p.event.evidence_level));
    return [
      {
        id: episode.id,
        title: episode.title,
        summary: episode.summary.text,
        phases,
        roles,
        supporting: evidence.filter((e) => e.polarity === "supporting"),
        contrary: evidence.filter((e) => e.polarity === "contrary"),
        changes,
        open_questions,
        levels: EVIDENCE_LEVELS.filter((level) => levels.has(level)),
        sources: [...cited].sort(),
        open: !phases.some((p) => p.phase === "outcome"),
        translation_status: episode.translation_status,
        state: episode.state,
      },
    ];
  });
}

/** Dossier an event is a phase of, if public: the link works in both directions. */
export const dossierOf = (dossiers: readonly Dossier[], eventId: string): Dossier | undefined =>
  dossiers.find((d) => d.phases.some((p) => p.event.id === eventId));

/** One step of "what we knew then": the phases the archive held on that day. */
export type KnowledgeStep = { on: string; known: DossierPhase[]; missing: DossierPhase[] };

/** States of the archive by acquisition date, oldest first; undated phases are left out. */
export function knowledgeSteps(dossier: Dossier): KnowledgeStep[] {
  const dated = dossier.phases.filter((p) => p.acquired_on !== null);
  const days = [...new Set(dated.map((p) => p.acquired_on as string))].sort();
  return days.map((on) => ({
    on,
    known: dated.filter((p) => (p.acquired_on as string) <= on),
    missing: dated.filter((p) => (p.acquired_on as string) > on),
  }));
}

export const DOSSIER_LIMITS: { it: string; en: string } = {
  it: "Le fasi sono fatti distinti: una non conferma l'altra e la loro successione non prova una causa. Riunirle non dimostra un coordinamento.",
  en: "The phases are separate facts: one does not confirm another and their sequence does not prove a cause. Grouping them does not show coordination.",
};

export function dossierJsonLd(input: {
  lang: Language;
  pageUrl: string;
  dossier: Dossier;
  eventUrl: (id: string) => string;
  model: ReadModel;
}) {
  const { lang, pageUrl, dossier, eventUrl, model } = input;
  return {
    "@context": "https://schema.org",
    "@type": "Report",
    identifier: dossier.id,
    name: dossier.title[lang],
    headline: dossier.title[lang],
    abstract: dossier.summary[lang],
    url: pageUrl,
    inLanguage: lang,
    creativeWorkStatus: dossier.state,
    license: CC0_URL,
    isAccessibleForFree: true,
    hasPart: dossier.phases.map(({ event }) => ({
      "@type": "CreativeWork",
      identifier: event.id,
      name: textOf(event.title, lang),
      temporalCoverage: event.date.start,
      url: eventUrl(event.id),
    })),
    citation: dossier.sources.flatMap((id) => {
      const source = model.source(id);
      if (!source) return [];
      return [
        {
          "@type": "CreativeWork",
          name: textOf(source.title, lang),
          ...(source.urls[0] ? { url: source.urls[0] } : { identifier: source.id }),
        },
      ];
    }),
  };
}

/** Text alternative of a dossier, Italian first, as the Markdown of the records. */
export function dossierMarkdown(dossier: Dossier, model: ReadModel): string {
  const both = (text: LocalizedText) => (text.en ? `${text.it} / ${text.en}` : text.it);
  const cite = (s: { records: string[]; sources: string[] }) =>
    `(${[...s.records, ...s.sources].map((id) => `\`${id}\``).join(", ")})`;
  const list = <T>(title: string, items: readonly T[], line: (item: T) => string) =>
    items.length === 0 ? [] : [`## ${title}`, "", ...items.map((i) => `- ${line(i)}`), ""];
  const phases = (items: readonly DossierPhase[]) =>
    items.map((p) => both(EPISODE_PHASE_LABELS[p.phase])).join("; ");
  const lines = [
    "---",
    `id: "${dossier.id}"`,
    'collection: "episodes"',
    `state: "${dossier.state}"`,
    `open: ${dossier.open}`,
    `evidence_levels: [${dossier.levels.map((l) => `"${l}"`).join(", ")}]`,
    `events: [${dossier.phases.map((p) => `"${p.event.id}"`).join(", ")}]`,
    "---",
    "",
    `# ${dossier.id} — ${dossier.title.it}`,
    "",
    `_English title_: ${dossier.title.en}`,
    "",
    `- **it**: ${dossier.summary.it}`,
    `- **en**: ${dossier.summary.en}`,
    "",
    "## Essential Caveat",
    "",
    `- ${both(DOSSIER_LIMITS)}`,
    ...(dossier.state === "proposta"
      ? ["- Grouping proposed by an AI agent (`proposta`), not reviewed by a person."]
      : []),
    ...(dossier.translation_status === "machine" ? ["- English text: machine translation."] : []),
    "",
    ...list("Chronology", dossier.phases, ({ event, phase, acquired_on }) => {
      const level = event.evidence_level
        ? `${event.evidence_level} ${EVIDENCE_LEVEL_LABELS[event.evidence_level].en}`
        : "no evidence level";
      return `${event.date.start} · ${both(EPISODE_PHASE_LABELS[phase])} · \`${event.id}\`: ${both(event.title)} (${level}; review status \`${event.review.status}\`; acquired ${acquired_on ?? "on an unrecorded date"}). ${both(EPISODE_PHASE_LIMITS[phase])}`;
    }),
    ...list("Roles", dossier.roles, (r) => `${both(r.actor)}: ${both(r.text)} ${cite(r)}`),
    ...list("Supporting evidence", dossier.supporting, (e) => `${both(e.text)} ${cite(e)}`),
    ...list("Contrary evidence and limits", dossier.contrary, (e) => `${both(e.text)} ${cite(e)}`),
    ...list(
      "What the archive knew then",
      knowledgeSteps(dossier),
      (s) =>
        `${s.on}: ${phases(s.known)}${s.missing.length ? `. Not yet in the archive: ${phases(s.missing)}` : ""}`,
    ),
    ...list(
      "Changes over time",
      dossier.changes,
      (c) => `${both(c.topic)}. Before: ${both(c.before)} After: ${both(c.after)} ${cite(c)}`,
    ),
    ...list("Open questions", dossier.open_questions, (q) => `${both(q.text)} ${cite(q)}`),
    ...list("Cited sources", dossier.sources, (id) => {
      const source = model.source(id);
      return `\`${id}\`: ${source?.title.it ?? id}${source?.urls[0] ? ` (${source.urls[0]})` : ""}`;
    }),
  ];
  return `${lines.join("\n").trimEnd()}\n`;
}
