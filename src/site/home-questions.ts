import type { Exposure, Language } from "../model/index.ts";
import type { CorrectionKind, RetractionRegister } from "../retractions/register.ts";
import { formatMeasure, formatPartialDate } from "./format.ts";
import { choose, textOf } from "./i18n.ts";
import type { ReadModel } from "./read-model.ts";

/**
 * The three questions that open the home page. Every answer is read from the
 * public model and the corrections register at build time: a question without
 * data is dropped, never shown empty.
 */

/** Editorial choice of what the home page shows first; the values come from the records. */
const LEAD_EXPOSURES = ["X-011", "X-001", "X-008"] as const;
export const RECENT_DAYS = 30;
const DAY = 86_400_000;

export const CORRECTION_KIND_LABELS: Record<CorrectionKind, { it: string; en: string }> = {
  oem_error: { it: "Errore nostro", en: "Our mistake" },
  external_update: { it: "Aggiornamento esterno", en: "Outside update" },
  method_change: { it: "Cambio di metodo", en: "Change of method" },
};

export type HomeAnswer = { value: string; text: string; path: string };
export type HomeQuestion = {
  id: "dependencies" | "recent" | "corrections";
  question: string;
  answers: HomeAnswer[];
  /** What the answer does not say. */
  limit: string;
  more: { path: string; label: string };
};

function dependencyAnswer(exposure: Exposure, lang: Language): HomeAnswer[] {
  const measures = exposure.measures.map((m) => ({ m, value: formatMeasure(m, lang) }));
  const last = measures.at(-1);
  if (!last) return [];
  const first = measures[0];
  // Two values of the same quantity are shown together, never as a difference.
  const pair = first && first !== last && first.m.label.it === last.m.label.it;
  return [
    {
      value: pair ? `${first.value} → ${last.value}` : last.value,
      text: [
        textOf(last.m.label, lang),
        pair && first.m.period && last.m.period
          ? `${first.m.period} → ${last.m.period}`
          : last.m.period,
      ]
        .filter(Boolean)
        .join(", "),
      path: `dependencies/#${exposure.id}`,
    },
  ];
}

export function homeQuestions(
  model: ReadModel,
  register: RetractionRegister,
  today: string,
  lang: Language,
): HomeQuestion[] {
  const c = (it: string, en: string) => choose(lang, it, en);
  const from = new Date(Date.parse(today) - RECENT_DAYS * DAY).toISOString().slice(0, 10);
  const recent = model.events
    .filter(
      (e) =>
        e.record_type === "event" &&
        e.timeline_status === "integrated" &&
        e.date.precision === "day" &&
        e.date.start >= from &&
        e.date.start <= today,
    )
    .toSorted((a, b) => b.date.start.localeCompare(a.date.start) || a.id.localeCompare(b.id));
  const notices = register.entries
    .filter((e) => e.public_notice !== null)
    .toSorted((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id.localeCompare(a.id));

  const questions: HomeQuestion[] = [
    {
      id: "dependencies",
      question: c("Da chi dipende l'Europa?", "Who does Europe depend on?"),
      answers: LEAD_EXPOSURES.flatMap((id) => {
        const exposure = model.dataset.exposures.find((x) => x.id === id);
        return exposure ? dependencyAnswer(exposure, lang) : [];
      }),
      limit: c(
        "Una dipendenza commerciale non è un atto ostile.",
        "A commercial dependency is not a hostile act.",
      ),
      more: { path: "dependencies/", label: c("Tutte le dipendenze", "All dependencies") },
    },
    {
      id: "recent",
      question: c(
        `Che cosa è cambiato negli ultimi ${RECENT_DAYS} giorni?`,
        `What changed in the last ${RECENT_DAYS} days?`,
      ),
      answers: recent.slice(0, 3).map((e) => ({
        value: formatPartialDate(e.date.start, lang),
        text: textOf(e.title, lang),
        path: `events/${e.id}/`,
      })),
      limit: c(
        `${recent.length} eventi pubblicati dal ${formatPartialDate(from, lang)}: è ciò che abbiamo verificato, non tutto ciò che è successo.`,
        `${recent.length} events published since ${formatPartialDate(from, lang)}: this is what we checked, not everything that happened.`,
      ),
      more: { path: "timeline/", label: c("Tutta la cronologia", "Full timeline") },
    },
    {
      id: "corrections",
      question: c("Che cosa abbiamo corretto?", "What have we corrected?"),
      answers: notices.slice(0, 2).map((e) => ({
        value: CORRECTION_KIND_LABELS[e.kind][lang],
        text: firstSentence(textOf(e.public_notice as { it: string; en?: string }, lang)),
        path: `rettifiche/#${e.id}`,
      })),
      limit: c(
        "Le copie già scaricate o citate altrove non si possono richiamare.",
        "Copies already downloaded or cited elsewhere cannot be recalled.",
      ),
      more: { path: "rettifiche/", label: c("Tutte le rettifiche", "All corrections") },
    },
  ];
  return questions.filter((q) => q.answers.length > 0);
}

/** Up to the first full stop or colon followed by a space. */
const firstSentence = (text: string) => `${text.split(/[.:] /)[0]?.replace(/\.$/, "")}.`;
