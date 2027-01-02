/** Display formatting and labels per language. Pure functions shared by pages and islands. */
import type {
  ContributionRole,
  Language,
  LocalizedText,
  Measure,
  PodcastTextBasis,
  PodcastTextStatus,
  PolicyVerdict,
  PolicyVerification,
  VerificationMethod,
} from "../model/index.ts";
// Not from the index: islands import this file and must not load the schemas.
import { actorLabel, parseActor, releaseNote } from "../model/release-note.ts";

type Labels = { it: string; en: string };

const MONTHS: Record<Language, string[]> = {
  it: [
    "gennaio",
    "febbraio",
    "marzo",
    "aprile",
    "maggio",
    "giugno",
    "luglio",
    "agosto",
    "settembre",
    "ottobre",
    "novembre",
    "dicembre",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};

/** `2007` → "2007"; `2007-04` → "aprile 2007"; `2026-10-16` → "16 ottobre 2026". */
export function formatPartialDate(date: string, lang: Language = "it"): string {
  const [year, month, day] = date.split("-");
  if (!month) return year ?? date;
  const name = MONTHS[lang][Number(month) - 1] ?? month;
  return day ? `${Number(day)} ${name} ${year}` : `${name} ${year}`;
}

export function formatDateRange(start: string, end: string | null, lang: Language = "it"): string {
  return end
    ? `${formatPartialDate(start, lang)} – ${formatPartialDate(end, lang)}`
    : formatPartialDate(start, lang);
}

/** `GESTISCE_OCCULTAMENTE` → "gestisce occultamente" (the predicate stays literal, in Italian). */
export function formatPredicate(predicate: string): string {
  return predicate.toLowerCase().replaceAll("_", " ");
}

export const PRECISION_LABELS = {
  year: { it: "data nota all'anno", en: "date known to the year" },
  month: { it: "data nota al mese", en: "date known to the month" },
  day: { it: "data nota al giorno", en: "date known to the day" },
} satisfies Record<string, Labels>;

export const ENTITY_KIND_LABELS = {
  state: { it: "Stato", en: "State" },
  institution: { it: "Istituzione", en: "Institution" },
  person: { it: "Persona", en: "Person" },
  organization: { it: "Organizzazione", en: "Organisation" },
  company: { it: "Impresa", en: "Company" },
  asset: { it: "Asset / programma", en: "Asset / programme" },
  event: { it: "Evento", en: "Event" },
} satisfies Record<string, Labels>;

export const ENTITY_KIND_PLURALS = {
  state: { it: "Stati", en: "States" },
  institution: { it: "Istituzioni", en: "Institutions" },
  person: { it: "Persone", en: "People" },
  organization: { it: "Organizzazioni", en: "Organisations" },
  company: { it: "Imprese", en: "Companies" },
  asset: { it: "Asset e programmi", en: "Assets and programmes" },
} satisfies Record<string, Labels>;

export const RELATION_GROUP_LABELS = {
  participation: { it: "Partecipazione a eventi", en: "Participation in events" },
  control: { it: "Controllo e direzione", en: "Control and direction" },
  financial: { it: "Finanziamento", en: "Financing" },
  influence_information: { it: "Influenza e informazione", en: "Influence and information" },
  security_intelligence: { it: "Sicurezza e intelligence", en: "Security and intelligence" },
  economic_dependency: { it: "Economia e dipendenze", en: "Economy and dependencies" },
  institutional: { it: "Istituzionale e normativo", en: "Institutional and regulatory" },
  context: { it: "Contesto e conseguenze", en: "Context and consequences" },
} satisfies Record<string, Labels>;

export const EVIDENCE_STATUS_LABELS = {
  documented: { it: "documentato", en: "documented" },
  corroborated: { it: "corroborato", en: "corroborated" },
  institutional_attribution: { it: "attribuzione istituzionale", en: "institutional attribution" },
  allegation: { it: "denuncia non corroborata", en: "uncorroborated allegation" },
} satisfies Record<string, Labels>;

export const PRIORITY_LABELS = {
  critical: { it: "Critica", en: "Critical" },
  high: { it: "Alta", en: "High" },
  medium: { it: "Media", en: "Medium" },
  low: { it: "Bassa", en: "Low" },
} satisfies Record<string, Labels>;

export const HYPOTHESIS_STATUS_LABELS = {
  open_unproven: { it: "Aperta, non dimostrata", en: "Open, unproven" },
  under_review: { it: "In verifica", en: "Under review" },
  promoted: { it: "Promossa a relazione documentata", en: "Promoted to documented relationship" },
  refuted: { it: "Smentita", en: "Refuted" },
  closed_insufficient: {
    it: "Chiusa per prove insufficienti",
    en: "Closed, insufficient evidence",
  },
} satisfies Record<string, Labels>;

export const REVIEW_STATUS_LABELS = {
  imported_unreviewed: {
    it: "Importato dalla baseline, non ancora rivisto",
    en: "Imported from the baseline, not yet reviewed",
  },
  needs_review: { it: "Da rivedere", en: "Needs review" },
  ai_verified: { it: "Verificato da IA", en: "AI-verified (not human-reviewed)" },
  reviewed: { it: "Rivisto", en: "Reviewed" },
} satisfies Record<string, Labels>;

/** Puts the AI verification label before a text about an `ai_verified` record. */
export function withAiNotice(
  record: { review: { status: string } },
  text: LocalizedText,
): LocalizedText {
  if (record.review.status !== "ai_verified") return text;
  const label = REVIEW_STATUS_LABELS.ai_verified;
  return {
    it: `${label.it} · ${text.it}`,
    ...(text.en ? { en: `${label.en} · ${text.en}` } : {}),
  };
}

/** Who proposed and who verified an AI release, when its note names both providers. */
export function releaseActors(record: {
  id: string;
  review: { status: string; notes: readonly string[] };
}): Labels | null {
  const note = record.review.status === "ai_verified" ? releaseNote(record) : null;
  if (!note) return null;
  const [proposer, verifier] = [actorLabel(note.proposer), actorLabel(note.verifier)];
  return {
    it: `Proposta: ${proposer}. Verifica: ${verifier}.`,
    en: `Proposed by ${proposer}. Verified by ${verifier}.`,
  };
}

/** "Provider (model)" of a name such as `openai/gpt-5`, or the name as it is. */
export function modelLabel(text: string): string {
  const actor = parseActor(text);
  return actor ? actorLabel(actor) : text;
}

/** Who wrote and who verified a policy dossier, by their real names. */
export function verificationActors({ author, verifier }: PolicyVerification): Labels {
  return {
    it: `Scritto da ${modelLabel(author)}. Verificato da ${modelLabel(verifier)}.`,
    en: `Written by ${modelLabel(author)}. Verified by ${modelLabel(verifier)}.`,
  };
}

export const CONTRIBUTION_ROLE_LABELS = {
  wrote: { it: "Ha scritto", en: "Wrote" },
  reviewed: { it: "Ha controllato", en: "Reviewed" },
  added: { it: "Ha aggiunto in revisione", en: "Added in review" },
} satisfies Record<ContributionRole, Labels>;

export const TRANSLATION_STATUS_LABELS = {
  machine: { it: "traduzione automatica non rivista", en: "unreviewed machine translation" },
  reviewed: { it: "traduzione rivista", en: "reviewed translation" },
} satisfies Record<string, Labels>;

export const ARTICLE_GENERATOR_LABELS = {
  human: { it: "Redazione", en: "Editorial staff" },
  ai: { it: "Bozza prodotta con IA", en: "AI-produced draft" },
  fixture: { it: "Contenuto di prova", en: "Test content" },
} satisfies Record<string, Labels>;

/** Two families of articles: they share pages and gate, not purpose. */
export const ARTICLE_KIND_LABELS = {
  investigation: { it: "Indagine", en: "Investigation" },
  public_policy: { it: "Politiche pubbliche", en: "Public policy" },
} satisfies Record<string, Labels>;
export type ArticleKind = keyof typeof ARTICLE_KIND_LABELS;
export const articleKind = (article: { policy?: unknown }): ArticleKind =>
  article.policy ? "public_policy" : "investigation";

export const POLICY_VERDICT_LABELS = {
  proven_harm: { it: "Danno dimostrato", en: "Proven harm" },
  likely_harm: { it: "Danno probabile", en: "Likely harm" },
  mixed: { it: "Effetto misto", en: "Mixed effect" },
  likely_benefit: { it: "Beneficio probabile", en: "Likely benefit" },
  proven_benefit: { it: "Beneficio dimostrato", en: "Proven benefit" },
  not_demonstrable: { it: "Non dimostrabile", en: "Not demonstrable" },
} satisfies Record<PolicyVerdict, Labels>;

export const PODCAST_TEXT_STATUS_LABELS = {
  current: { it: "Generato dal testo attuale", en: "Made from the current text" },
  outdated: { it: "Superato: il testo è cambiato", en: "Outdated: the text changed" },
  unverifiable: {
    it: "Versione del testo non verificabile",
    en: "Text version cannot be verified",
  },
} as const satisfies Record<PodcastTextStatus, { it: string; en: string }>;

export const PODCAST_TEXT_BASIS_LABELS = {
  recorded: { it: "Registrata alla generazione", en: "Recorded when the audio was made" },
  reconstructed: {
    it: "Ricostruita dalla cronologia pubblica",
    en: "Reconstructed from the public history",
  },
} as const satisfies Record<PodcastTextBasis, { it: string; en: string }>;

export const VERIFICATION_METHOD_LABELS = {
  same_model: {
    it: "Verificato da una seconda istanza dello stesso modello",
    en: "Verified by a second instance of the same model",
  },
  same_provider: {
    it: "Verificato da un altro modello dello stesso fornitore",
    en: "Verified by another model of the same provider",
  },
  other_provider: {
    it: "Verificato da un modello di un altro fornitore",
    en: "Verified by a model of another provider",
  },
} satisfies Record<VerificationMethod, Labels>;

export const SOURCE_TYPE_LABELS = {
  corpus_document: { it: "Documento del corpus", en: "Corpus document" },
  external_reference: { it: "Riferimento esterno", en: "External reference" },
  unspecified_web: { it: "Fonte web non specificata", en: "Unspecified web source" },
} satisfies Record<string, Labels>;

export const ORIGIN_TYPE_LABELS = {
  primary_document: { it: "Documento primario", en: "Primary document" },
  official_statement: { it: "Dichiarazione ufficiale", en: "Official statement" },
  wire: { it: "Agenzia di stampa", en: "News agency wire" },
  original_reporting: { it: "Inchiesta o cronaca originale", en: "Original reporting" },
  republication: { it: "Ripubblicazione", en: "Republication" },
  synthesis: { it: "Sintesi di terzi", en: "Third-party synthesis" },
  corpus_synthesis: { it: "Sintesi del corpus", en: "Corpus synthesis" },
} satisfies Record<string, Labels>;

const QUALIFIERS = {
  exact: { it: "", en: "" },
  approx: { it: "circa ", en: "about " },
  more_than: { it: "oltre ", en: "over " },
  less_than: { it: "meno di ", en: "less than " },
  nearly: { it: "quasi ", en: "almost " },
} satisfies Record<Measure["qualifier"], Labels>;

/** "circa 85%", "oltre €43,6 mld", "19 su 20", "2029". */
export function formatMeasure(measure: Measure, lang: Language): string {
  const number = new Intl.NumberFormat(lang === "it" ? "it-IT" : "en-GB").format(measure.value);
  const value =
    measure.unit === "percent"
      ? `${number}%`
      : measure.unit === "eur_billion"
        ? lang === "it"
          ? `€${number} mld`
          : `€${number} bn`
        : measure.unit === "year"
          ? String(measure.value)
          : measure.out_of !== null
            ? `${number} ${lang === "it" ? "su" : "of"} ${measure.out_of}`
            : number;
  return `${QUALIFIERS[measure.qualifier][lang]}${value}`;
}

/** Country name from an ISO code, in the page language. */
export function countryName(code: string, lang: Language): string {
  return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code;
}

/**
 * The whole sentences that fit the 40-word lead of AGENTS.md (Item 92), and what follows.
 * Nothing is cut or reworded: a longer first sentence stays whole.
 */
export function splitLead(text: string, lang: Language, maxWords = 40): [string, string] {
  const sentences = [...new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text)];
  let end = 0;
  for (const { segment, index } of sentences) {
    const next = index + segment.length;
    const words = text.slice(0, next).split(/\s+/).filter(Boolean).length;
    if (end > 0 && words > maxWords) break;
    end = next;
  }
  return [text.slice(0, end).trim(), text.slice(end).trim()];
}
