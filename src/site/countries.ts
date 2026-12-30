import { loadSourceRegistry, type SourceRegistryEntry } from "../acquisition/source-registry.ts";
import {
  type Entity,
  EVIDENCE_LEVELS,
  type Event,
  type EvidenceLevel,
  type Exposure,
  type Language,
  type LocalizedText,
  THEME_LABELS,
  type Theme,
} from "../model/index.ts";
import { EU_MEMBER_STATES, type EuMemberState } from "../pipeline/baseline/places.ts";
import { countryName, formatDateRange, formatPartialDate, REVIEW_STATUS_LABELS } from "./format.ts";
import { choose, textOf } from "./i18n.ts";
import { personNotices } from "./person-notices.ts";
import { atlasRows, type ReadModel } from "./read-model.ts";

/**
 * Pages of the 27 EU member states. Built only from the public read model and
 * the public source registry: a country whose records are all withheld reads
 * exactly like a country without records. Alphabetical order only; no score,
 * ranking or comparison of counts.
 */

type Text = { it: string; en: string };

export const COVERAGE_STATES = [
  "observed_zero",
  "not_observed",
  "insufficient_coverage",
  "source_unreachable",
] as const;
export type CoverageState = (typeof COVERAGE_STATES)[number];

export const COVERAGE_LABELS: Record<CoverageState, { label: Text; meaning: Text }> = {
  observed_zero: {
    label: { it: "Zero osservato", en: "Observed zero" },
    meaning: {
      it: "Una ricerca dedicata e documentata non ha trovato eventi. Vale solo per le fonti e il periodo di quella ricerca: non significa assenza del fenomeno.",
      en: "A dedicated, documented search found no events. It holds only for the sources and period of that search: it does not mean the phenomenon is absent.",
    },
  },
  not_observed: {
    label: { it: "Non osservato", en: "Not observed" },
    meaning: {
      it: "Nessun evento pubblico localizzato e nessuna ricerca dedicata documentata. Non è un risultato negativo: semplicemente non lo sappiamo.",
      en: "No public located event and no dedicated search on record. This is not a negative result: we simply do not know.",
    },
  },
  insufficient_coverage: {
    label: { it: "Copertura insufficiente", en: "Insufficient coverage" },
    meaning: {
      it: "Ci sono eventi pubblici localizzati, ma nessuna ricerca sistematica documentata. L'elenco può essere molto incompleto e il numero non misura il fenomeno.",
      en: "There are public located events, but no systematic search on record. The list may be very incomplete and the number does not measure the phenomenon.",
    },
  },
  source_unreachable: {
    label: { it: "Fonte irraggiungibile", en: "Source unreachable" },
    meaning: {
      it: "Una ricerca dedicata è documentata, ma la fonte non era raggiungibile. Non dice nulla sulla presenza o assenza di eventi.",
      en: "A dedicated search is on record, but the source could not be reached. It says nothing about whether events exist.",
    },
  },
};

/** A search dedicated to one country, as documented by a stored run manifest. */
export type CountrySearch = {
  country: EuMemberState;
  outcome: "no_results" | "source_unreachable";
  /** Day of the search (`YYYY-MM-DD`). */
  date: string;
  run_id: string;
};

/**
 * None today: neither the run manifests nor the discovery queue record a search
 * dedicated to one country. Add an entry only from a stored manifest that says
 * so; being listed in the source registry is not a search.
 */
export const COUNTRY_SEARCHES: readonly CountrySearch[] = [];

/** The most cautious state the documents support; the latest search prevails. */
export function coverageState(
  locatedEvents: number,
  searches: readonly CountrySearch[],
): CoverageState {
  if (locatedEvents > 0) return "insufficient_coverage";
  const latest = [...searches].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!latest) return "not_observed";
  return latest.outcome === "no_results" ? "observed_zero" : "source_unreachable";
}

const RESPONSE_THEMES: readonly Theme[] = ["eu_nato_response", "justice"];
/** Participation predicates that state an act of the State itself. */
const RESPONSE_PREDICATES = new Set(["ISSUER", "SANCTIONING_AUTHORITY"]);

export type CountryResponse = {
  event: Event;
  /** Why the event is listed: editorial themes and literal predicates of the State. */
  themes: Theme[];
  predicates: string[];
};

export type CountryPage = {
  code: EuMemberState;
  coverage: CoverageState;
  /** Public events whose geography names the country, newest first. */
  events: Event[];
  levels: { level: EvidenceLevel | null; count: number }[];
  responses: CountryResponse[];
  /** EU-wide or global values: no exposure in the data is national. */
  exposures: Exposure[];
  state: Entity | null;
  registered: Pick<SourceRegistryEntry, "source_id" | "name">[];
  searches: readonly CountrySearch[];
};

const newestFirst = (a: Event, b: Event) =>
  b.date.start.localeCompare(a.date.start) || a.id.localeCompare(b.id);

export function countryPages(
  model: ReadModel,
  registry: readonly SourceRegistryEntry[] = loadSourceRegistry().sources,
  searches: readonly CountrySearch[] = COUNTRY_SEARCHES,
): CountryPage[] {
  const rows = new Map(atlasRows(model).map((row) => [row.code, row]));
  return EU_MEMBER_STATES.map((code) => {
    const row = rows.get(code);
    const events = [...(row?.located ?? [])].sort(newestFirst);
    const own = searches.filter((s) => s.country === code);
    return {
      code,
      coverage: coverageState(events.length, own),
      events,
      levels: [...EVIDENCE_LEVELS, null].flatMap((level) => {
        const count = events.filter((e) => (e.evidence_level ?? null) === level).length;
        return count > 0 ? [{ level, count }] : [];
      }),
      responses: responsesOf(model, events, row?.state ?? null),
      exposures: model.dataset.exposures,
      state: row?.state ?? null,
      registered: registry
        .filter((s) => s.country === code)
        .map(({ source_id, name }) => ({ source_id, name })),
      searches: own,
    };
  });
}

function responsesOf(
  model: ReadModel,
  located: readonly Event[],
  state: Entity | null,
): CountryResponse[] {
  const acts = new Map<string, string[]>();
  for (const r of state ? model.relationshipsOf(state.id) : []) {
    if (r.subject !== state?.id || !RESPONSE_PREDICATES.has(r.predicate)) continue;
    if (!model.isRestricted(r)) acts.set(r.object, [...(acts.get(r.object) ?? []), r.predicate]);
  }
  const candidates = [...located, ...[...acts.keys()].flatMap((id) => model.event(id) ?? [])];
  return [...new Set(candidates)]
    .map((event) => ({
      event,
      themes: located.includes(event)
        ? event.themes.filter((theme) => RESPONSE_THEMES.includes(theme))
        : [],
      predicates: acts.get(event.id) ?? [],
    }))
    .filter((r) => r.themes.length + r.predicates.length > 0)
    .sort((a, b) => newestFirst(a.event, b.event));
}

/** Alphabetical in the page language: the only order the index offers. */
export function sortedCountries(pages: readonly CountryPage[], lang: Language): CountryPage[] {
  return [...pages].sort((a, b) =>
    countryName(a.code, lang).localeCompare(countryName(b.code, lang), lang),
  );
}

/** Status of the persons tied to an event, one line per distinct notice. */
export function countryPersonTexts(event: Event, model: ReadModel): Text[] {
  const own = [...model.relationshipsOf(event.id), ...model.relationshipsCiting(event.id)];
  const notices = own
    .filter((r) => !model.isRestricted(r))
    .flatMap((r) => personNotices(r, model))
    .map(({ it, en }) => ({ it, en }));
  return [...new Map(notices.map((n) => [n.it, n])).values()];
}

// ---------------------------------------------------------------------------
// Wording shared by the pages and their Markdown alternates

export const COUNTRY_TEXT = {
  noEvents: {
    it: "Nessun evento pubblico localizzato in questo Paese. Uno zero qui non significa assenza del fenomeno.",
    en: "No public event located in this country. A zero here does not mean the phenomenon is absent.",
  },
  events: {
    it: "Eventi la cui geografia nomina il Paese. Il luogo non indica chi è responsabile, e un evento che nomina più Paesi compare in ciascuno.",
    en: "Events whose geography names the country. The place does not say who is responsible, and an event naming several countries appears in each.",
  },
  responses: {
    it: "Eventi classificati come risposte UE e NATO o giustizia, oppure atti dello Stato registrati nelle relazioni. Il tema è un'etichetta editoriale: non dice che la decisione sia stata presa da questo Paese.",
    en: "Events classified as EU and NATO responses or justice, or acts of the State recorded in the relationships. The theme is an editorial tag: it does not say that this country took the decision.",
  },
  noResponses: {
    it: "Nessuna risposta istituzionale registrata nei dati pubblici per questo Paese. Non significa che non ce ne siano state.",
    en: "No institutional response recorded in the public data for this country. It does not mean there were none.",
  },
  dependencies: {
    it: "Nessun valore specifico per questo Paese nei dati. Le esposizioni raccolte misurano l'UE o il mondo: non vanno attribuite a questo Paese.",
    en: "No value specific to this country in the data. The recorded exposures measure the EU or the world: they must not be attributed to this country.",
  },
  noSearch: {
    it: "Nessuna ricerca dedicata a questo Paese è documentata nel repository.",
    en: "No search dedicated to this country is documented in the repository.",
  },
  registered: {
    it: "Fonti nazionali elencate nel registro di acquisizione. Il registro non dice se e quando sono state consultate.",
    en: "National sources listed in the acquisition register. The register does not say whether or when they were consulted.",
  },
  noRegistered: {
    it: "Nessuna fonte nazionale nel registro di acquisizione.",
    en: "No national source in the acquisition register.",
  },
  projection: {
    it: "La pagina usa solo i dati pubblici. I record non pubblicati non sono contati né segnalati, per nessun Paese.",
    en: "This page uses public data only. Unpublished records are neither counted nor signalled, for any country.",
  },
  noComparison: {
    it: "I Paesi sono in ordine alfabetico. Non c'è classifica: i numeri dipendono da quanto si è cercato e non sono confrontabili.",
    en: "Countries are in alphabetical order. There is no ranking: numbers depend on how much was searched and are not comparable.",
  },
  indexLead: {
    it: "Che cosa sappiamo, e che cosa no, su ciascuno dei 27 Stati UE: eventi con il loro livello di prova (E1–E4), dipendenze, risposte istituzionali e copertura della ricerca.",
    en: "What we know, and do not know, about each of the 27 EU member states: events with their evidence level (E1–E4), dependencies, institutional responses and research coverage.",
  },
  indexSearches: {
    it: "Nel repository nessuna ricerca dedicata a un singolo Paese è documentata: né nei registri delle esecuzioni, né nella coda di scoperta. Per questo oggi «Zero osservato» e «Fonte irraggiungibile» non sono assegnati a nessuno.",
    en: "No search dedicated to a single country is documented in the repository: neither in the run records nor in the discovery queue. That is why “Observed zero” and “Source unreachable” are assigned to no country today.",
  },
} satisfies Record<string, Text>;

export function levelText(level: EvidenceLevel | null, lang: Language): string {
  return level ?? choose(lang, "senza codice", "no code");
}

/** Opening summary, at most 40 words: country, period, evidence levels, coverage. */
export function countryLead(page: CountryPage, asOf: string | null, lang: Language): string {
  const name = countryName(page.code, lang);
  const coverage = COVERAGE_LABELS[page.coverage].label[lang].toLowerCase();
  const day = asOf ? formatPartialDate(asOf, lang) : null;
  const when = day ? choose(lang, ` al ${day}`, ` as of ${day}`) : "";
  const [newest, oldest] = [page.events[0], page.events.at(-1)];
  if (!newest || !oldest) {
    return choose(
      lang,
      `${name}: nessun evento pubblico localizzato${when}, quindi nessun livello di prova da indicare. Stato della ricerca: ${coverage}. Non significa assenza del fenomeno.`,
      `${name}: no public located event${when}, hence no evidence level to report. Research status: ${coverage}. It does not mean the phenomenon is absent.`,
    );
  }
  const n = page.events.length;
  const [from, to] = [oldest.date.start, newest.date.start].map((d) => formatPartialDate(d, lang));
  const span = from === to ? from : `${from} – ${to}`;
  const levels = page.levels.map((l) => `${levelText(l.level, lang)} (${l.count})`).join(", ");
  return choose(
    lang,
    `${name}: ${n} ${n === 1 ? "evento pubblico localizzato" : "eventi pubblici localizzati"}, ${span}. Livelli di prova: ${levels}. Stato della ricerca: ${coverage}.`,
    `${name}: ${n} public located ${n === 1 ? "event" : "events"}, ${span}. Evidence levels: ${levels}. Research status: ${coverage}.`,
  );
}

/** Why an event is listed among the responses. */
export function responseBasis(response: CountryResponse, lang: Language): string {
  return [
    ...response.themes.map((theme) => THEME_LABELS[theme][lang]),
    ...response.predicates.map((p) =>
      choose(lang, `Ruolo dello Stato: ${p}`, `Role of the State: ${p}`),
    ),
  ].join(" · ");
}

// ---------------------------------------------------------------------------
// JSON-LD and Markdown

export function countryJsonLd(page: CountryPage, pageUrl: string, lead: string, lang: Language) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: countryName(page.code, lang),
    description: lead,
    url: pageUrl,
    inLanguage: lang,
    about: { "@type": "Country", name: countryName(page.code, lang), identifier: page.code },
    isAccessibleForFree: true,
  };
}

export function countryIndexJsonLd(
  pages: readonly { name: string; url: string }[],
  pageUrl: string,
  lang: Language,
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: choose(lang, "I 27 Stati UE", "The 27 EU member states"),
    description: COUNTRY_TEXT.indexLead[lang],
    url: pageUrl,
    inLanguage: lang,
    hasPart: pages.map((page) => ({ "@type": "WebPage", ...page })),
    isAccessibleForFree: true,
  };
}

const LANGS = ["it", "en"] as const;
const both = (text: LocalizedText) => LANGS.map((l) => `- **${l}**: ${textOf(text, l)}`);

function eventLine(event: Event, model: ReadModel): string[] {
  const note = event.evidence_note ? ` — ${event.evidence_note.it}` : "";
  return [
    `- \`${event.id}\` (${formatDateRange(event.date.start, event.date.end, "it")}): ${event.title.it}`,
    `  - ${levelText(event.evidence_level ?? null, "it")}${note} [${REVIEW_STATUS_LABELS[event.review.status].it}]`,
    ...countryPersonTexts(event, model).map((t) => `  - Person: ${t.it} / ${t.en}`),
  ];
}

/** Bilingual Markdown alternate of a country page. */
export function countryMarkdown(page: CountryPage, model: ReadModel, asOf: string | null): string {
  const state = COVERAGE_LABELS[page.coverage];
  const lines = [
    "---",
    `code: "${page.code}"`,
    `coverage: "${page.coverage}"`,
    `located_public_events: ${page.events.length}`,
    `as_of: ${asOf ? `"${asOf}"` : "null"}`,
    'canonical_language: "it"',
    "---",
    "",
    `# ${countryName(page.code, "it")} / ${countryName(page.code, "en")}`,
    "",
    ...LANGS.map((l) => `- **${l}**: ${countryLead(page, asOf, l)}`),
    "",
    `## Coverage: ${state.label.it} / ${state.label.en}`,
    "",
    ...both(state.meaning),
    ...both(COUNTRY_TEXT.projection),
    ...(page.searches.length === 0
      ? both(COUNTRY_TEXT.noSearch)
      : page.searches.map((s) => `- ${s.date}: ${s.outcome} (\`${s.run_id}\`)`)),
    ...both(page.registered.length > 0 ? COUNTRY_TEXT.registered : COUNTRY_TEXT.noRegistered),
    ...page.registered.map((s) => `- ${s.name}`),
    "",
    "## Located public events",
    "",
    ...both(page.events.length > 0 ? COUNTRY_TEXT.events : COUNTRY_TEXT.noEvents),
    ...page.events.flatMap((e) => eventLine(e, model)),
    "",
    "## Institutional responses",
    "",
    ...both(page.responses.length > 0 ? COUNTRY_TEXT.responses : COUNTRY_TEXT.noResponses),
    ...page.responses.map(
      (r) => `- \`${r.event.id}\`: ${r.event.title.it} (${responseBasis(r, "it")})`,
    ),
    "",
    "## Dependencies",
    "",
    ...both(COUNTRY_TEXT.dependencies),
    ...page.exposures.map((x) => `- \`${x.id}\`: ${x.sector.it} (${x.scope.it})`),
  ];
  return `${lines.join("\n")}\n`;
}

/** Bilingual Markdown alternate of the index. */
export function countryIndexMarkdown(pages: readonly CountryPage[]): string {
  const lines = [
    "# I 27 Stati UE / The 27 EU member states",
    "",
    ...both(COUNTRY_TEXT.indexLead),
    ...both(COUNTRY_TEXT.noComparison),
    ...both(COUNTRY_TEXT.projection),
    "",
    "## Coverage states",
    "",
    ...COVERAGE_STATES.flatMap((s) => {
      const { label, meaning } = COVERAGE_LABELS[s];
      return LANGS.map((l) => `- **${label[l]}** (${l}): ${meaning[l]}`);
    }),
    ...(pages.every((p) => p.searches.length === 0) ? both(COUNTRY_TEXT.indexSearches) : []),
    "",
    "## Countries",
    "",
    ...sortedCountries(pages, "it").map((p) => {
      const { label } = COVERAGE_LABELS[p.coverage];
      return `- [${countryName(p.code, "it")} / ${countryName(p.code, "en")}](${p.code}.md): ${label.it} / ${label.en}`;
    }),
  ];
  return `${lines.join("\n")}\n`;
}
