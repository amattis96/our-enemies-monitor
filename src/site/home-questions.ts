import { type Exposure, type Language, THEME_LABELS, type Theme } from "../model/index.ts";
import type { CorrectionKind, RetractionRegister } from "../retractions/register.ts";
import { formatMeasure, formatPartialDate } from "./format.ts";
import { choose, textOf } from "./i18n.ts";
import type { ReadModel } from "./read-model.ts";
import { THEME_ICON } from "./visual.ts";

/**
 * The three questions that open the home page. Every answer is read from the
 * public model and the corrections register at build time: a question without
 * data is dropped, never shown empty.
 */

/**
 * Editorial choice of what the home page shows first, with a plain sentence
 * for each figure. The numbers and years come from the records: `then` is the
 * earlier value of the same quantity, when the record has one.
 */
const LEAD_EXPOSURES: Record<
  string,
  {
    icon: string;
    say: (then: { value: string; year: string } | null, year: string) => { it: string; en: string };
  }
> = {
  "X-011": {
    icon: "th-energy",
    say: (then, year) => ({
      it: `del gas richiesto nell'UE nel ${year} era russo.${then ? ` Nel ${then.year} la quota era ${then.value}.` : ""}`,
      en: `of the gas the EU needed in ${year} was Russian.${then ? ` In ${then.year} the share was ${then.value}.` : ""}`,
    }),
  },
  "X-001": {
    icon: "th-industry_dependencies",
    say: () => ({
      it: "dei magneti richiesti nell'UE arriva dalla Cina.",
      en: "of the magnets the EU needs comes from China.",
    }),
  },
  "X-008": {
    icon: "th-society_health",
    say: () => ({
      it: "dei siti che producono principi attivi per i farmaci usati nell'UE è fuori dall'UE.",
      en: "of the sites making active ingredients for medicines used in the EU are outside the EU.",
    }),
  },
};
export const RECENT_DAYS = 30;
const DAY = 86_400_000;

export const CORRECTION_KIND_LABELS: Record<CorrectionKind, { it: string; en: string }> = {
  oem_error: { it: "Errore nostro", en: "Our mistake" },
  external_update: { it: "Aggiornamento esterno", en: "Outside update" },
  method_change: { it: "Cambio di metodo", en: "Change of method" },
};

export type HomeAnswer = {
  value: string;
  text: string;
  path: string;
  icon?: string;
  /** Percentages for a bar out of 100: today's value and, if known, the earlier one. */
  share?: { now: number; before: number | null };
};
export type HomeQuestion = {
  id: "dependencies" | "recent" | "corrections";
  question: string;
  answers: HomeAnswer[];
  /** What the answer does not say. */
  limit: string;
  more: { path: string; label: string };
};

function dependencyAnswer(exposure: Exposure, lang: Language): HomeAnswer[] {
  const lead = LEAD_EXPOSURES[exposure.id];
  const last = exposure.measures.at(-1);
  if (!lead || !last) return [];
  const first = exposure.measures[0];
  // Only an earlier value of the same quantity can be shown beside today's.
  const then =
    first && first !== last && first.label.it === last.label.it && first.period ? first : null;
  return [
    {
      value: formatMeasure(last, lang),
      text: lead.say(
        then && { value: formatMeasure(then, lang), year: then.period ?? "" },
        last.period ?? "",
      )[lang],
      path: `dependencies/#${exposure.id}`,
      icon: lead.icon,
      ...(last.unit === "percent" && last.value !== null
        ? { share: { now: last.value, before: then?.value ?? null } }
        : {}),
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
      answers: Object.keys(LEAD_EXPOSURES).flatMap((id) => {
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
        `Che cosa è successo negli ultimi ${RECENT_DAYS} giorni?`,
        `What happened in the last ${RECENT_DAYS} days?`,
      ),
      answers: topThemes(recent, 4).map(([theme, count]) => ({
        value: String(count),
        text: THEME_LABELS[theme][lang],
        path: `timeline/?tema=${theme}`,
        icon: THEME_ICON(theme),
      })),
      limit: c(
        `${recent.length} eventi pubblicati dal ${formatPartialDate(from, lang)}: ognuno può avere più temi. È ciò che abbiamo verificato, non tutto ciò che è successo.`,
        `${recent.length} events published since ${formatPartialDate(from, lang)}: each can have several themes. This is what we checked, not everything that happened.`,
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

/** Most frequent themes, ties in vocabulary order. */
function topThemes(events: readonly { themes: readonly Theme[] }[], limit: number) {
  const order = Object.keys(THEME_LABELS) as Theme[];
  return order
    .filter((theme) => theme !== "research_metadata")
    .map((theme) => [theme, events.filter((e) => e.themes.includes(theme)).length] as const)
    .filter(([, count]) => count > 0)
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, limit);
}

/** Up to the first full stop or colon followed by a space. */
const firstSentence = (text: string) => `${text.split(/[.:] /)[0]?.replace(/\.$/, "")}.`;
