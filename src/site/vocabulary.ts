import {
  CANONICAL_PREDICATE_TAXONOMY,
  CANONICAL_PREDICATES,
  type CanonicalPredicateId,
} from "../claims/canonical-predicates.ts";
import {
  AI_REVIEW_STATUSES,
  CLAIM_ASPECTS,
  type CLAIM_KINDS,
  CONTRIBUTION_ROLES,
  type ContributionRole,
  DATE_PRECISIONS,
  type DENIAL_STATES,
  type DENOMINATOR_UNITS,
  ENTITY_DOMAINS,
  ENTITY_KINDS,
  type EPISODE_PHASES,
  type EVENT_RECORD_TYPES,
  EVIDENCE_LEVEL_LABELS,
  EVIDENCE_LEVELS,
  type EvidenceLevel,
  EXPOSURE_GROUP_KIND,
  EXPOSURE_GROUPS,
  type EXPOSURE_STATUSES,
  HYPOTHESIS_PRIORITIES,
  HYPOTHESIS_STATUSES,
  type IDENTITY_STATES,
  type KNOWN_ISSUE_CODES,
  type Label,
  type LEGAL_STATUSES,
  type LINK_ORIGINS,
  type MEASURE_QUALIFIERS,
  type MEASURE_UNITS,
  type OBJECTION_STATES,
  ORIGIN_TYPES,
  type PERSON_CLAIM_BASES,
  type PERSON_ROLES,
  PODCAST_TEXT_BASES,
  PODCAST_TEXT_STATUSES,
  POLICY_VERDICTS,
  type PolicyVerdict,
  type PREDICATE_UNMAPPED_REASONS,
  PROCEDURAL_STATUSES,
  RELATION_CLASS_GROUP,
  RELATION_CLASSES,
  RELATION_GROUPS,
  RELATIONSHIP_EVIDENCE_STATUSES,
  type RelationGroup,
  SOURCE_TYPES,
  type TECHNIQUE_BASES,
  type TECHNIQUE_FRAMEWORKS,
  THEME_LABELS,
  THEMES,
  type TIMELINE_STATUSES,
  TRANSLATION_STATUSES,
  type VALID_FROM_ABSENCE_REASONS,
  VERIFICATION_METHODS,
} from "../model/index.ts";
import {
  EXPOSURE_GROUP_KIND_DEFINITIONS,
  EXPOSURE_GROUP_KIND_LABELS,
  EXPOSURE_GROUP_LABELS,
} from "./dependencies.ts";
import {
  ARTICLE_KIND_LABELS,
  type ArticleKind,
  CONTRIBUTION_ROLE_LABELS,
  ENTITY_KIND_LABELS,
  EVIDENCE_STATUS_LABELS,
  HYPOTHESIS_STATUS_LABELS,
  ORIGIN_TYPE_LABELS,
  PODCAST_TEXT_BASIS_LABELS,
  PODCAST_TEXT_STATUS_LABELS,
  POLICY_VERDICT_LABELS,
  PRECISION_LABELS,
  PRIORITY_LABELS,
  RELATION_GROUP_LABELS,
  REVIEW_STATUS_LABELS,
  SOURCE_TYPE_LABELS,
  TRANSLATION_STATUS_LABELS,
  VERIFICATION_METHOD_LABELS,
} from "./format.ts";
import type { WithheldReason } from "./publication.ts";

/**
 * Public reading contract (`data/v1/vocabulary.json`): definitions of every
 * controlled value used in the public data, the non-ordinal note on evidence
 * levels and the reading rules R1-R5. Built from the model vocabularies and
 * the site labels, so it cannot drift from what the pages show. The rules are
 * declarations about the data, not instructions to a reader or a model.
 */
type Entry = { label: Label; definition?: Label; must_not_read_as?: string[] };

const pick = <K extends string, V>(keys: readonly K[], value: (key: K) => V): Record<K, V> =>
  Object.fromEntries(keys.map((key) => [key, value(key)])) as Record<K, V>;

const LEVEL_DETAILS: Record<
  EvidenceLevel,
  { basis: string; applies_to: string[]; must_not_read_as?: string[]; note?: Label }
> = {
  E1: {
    basis: "primary_act",
    applies_to: ["events", "relationships"],
    note: {
      it: "Vale per l'atto o il fatto specifico: una condanna è E1 per la condanna, non per tutte le accuse citate nella motivazione; una sanzione è E1 per l'atto e può essere E2 per la responsabilità attribuita.",
      en: "Applies to the specific act or fact: a conviction is E1 for the conviction, not for every allegation cited in the reasoning; a sanction is E1 for the act and may be E2 for the responsibility it attributes.",
    },
  },
  E2: {
    basis: "institutional_attribution",
    applies_to: ["events", "relationships"],
    must_not_read_as: ["conviction", "proven_fact"],
    note: {
      it: "Un'attribuzione istituzionale non è una sentenza: registra la decisione o la dichiarazione esatta, di chi e con quale data.",
      en: "An institutional attribution is not a court verdict: it records the exact decision or statement, by whom and when.",
    },
  },
  E3: { basis: "independent_investigation", applies_to: ["events", "relationships"] },
  E4: {
    basis: "allegation",
    applies_to: ["events", "relationships"],
    must_not_read_as: ["established_fact"],
  },
  E5: {
    basis: "hypothesis",
    applies_to: ["hypotheses"],
    must_not_read_as: ["relationship", "established_fact"],
    note: {
      it: "Compare solo nel registro delle ipotesi, mai su una relazione.",
      en: "Appears only in the hypothesis register, never on a relationship.",
    },
  },
};

const EVIDENCE_STATUS_LEVEL = {
  documented: "E1",
  institutional_attribution: "E2",
  corroborated: "E3",
  allegation: "E4",
} as const satisfies Record<(typeof RELATIONSHIP_EVIDENCE_STATUSES)[number], EvidenceLevel>;

const GROUP_LIMITS: Partial<Record<RelationGroup, string[]>> = {
  participation: ["control", "financing", "coordination", "responsibility"],
  context: ["control", "financing"],
};

const ENTITY_DOMAIN_LABELS = {
  "commerce-infrastructure": {
    it: "Commercio e infrastrutture",
    en: "Commerce and infrastructure",
  },
  dependencies: { it: "Dipendenze", en: "Dependencies" },
  geopolitics: { it: "Geopolitica", en: "Geopolitics" },
  "influence-technology": { it: "Influenza e tecnologia", en: "Influence and technology" },
  institutional: { it: "Istituzionale", en: "Institutional" },
  "intelligence-security": { it: "Intelligence e sicurezza", en: "Intelligence and security" },
  persons: { it: "Persone", en: "Persons" },
  targets: { it: "Obiettivi", en: "Targets" },
} satisfies Record<(typeof ENTITY_DOMAINS)[number], Label>;

/**
 * ADR-05 criteria (B17), conservative: a value is set only when the record
 * itself establishes it; otherwise the field stays absent ("not determined").
 */
const ORIGIN_DEFINITIONS = {
  primary_document: {
    it: "L'atto stesso (sentenza, decisione, atto di imputazione, testo normativo, deposito societario) pubblicato da chi lo ha emesso.",
    en: "The act itself (judgment, decision, indictment, legal text, corporate filing) published by its issuer.",
  },
  official_statement: {
    it: "Comunicato o dichiarazione di un'istituzione sulla propria azione o posizione: prova che l'istituzione ha detto o deciso qualcosa, non che il fatto riferito sia accertato.",
    en: "A release or statement by an institution about its own action or position: evidence that the institution said or decided something, not that the reported fact is established.",
  },
  wire: {
    it: "Lancio d'agenzia (Reuters, AP, ANSA…). Quando riferisce un atto o una dichiarazione, la radice è quell'atto (relies_on).",
    en: "News agency wire (Reuters, AP, ANSA…). When it reports an act or statement, the root is that act (relies_on).",
  },
  original_reporting: {
    it: "Inchiesta o cronaca con raccolta propria di informazioni, non riconducibile a un'altra fonte del repository.",
    en: "Investigation or reporting with its own information gathering, not traceable to another source in the repository.",
  },
  republication: {
    it: "Copia, rilancio, traduzione o riscrittura di un'altra fonte (derived_from): non aggiunge una radice indipendente.",
    en: "Copy, relay, translation or rewrite of another source (derived_from): it adds no independent root.",
  },
  synthesis: {
    it: "Rapporto o sintesi di terzi che rielabora fonti altrui.",
    en: "Third-party report or synthesis that reworks other sources.",
  },
  corpus_synthesis: {
    it: "Documento di sintesi del corpus del progetto (Fonte_NN): non è mai una radice indipendente e da solo non basta per E1.",
    en: "Synthesis document of the project corpus (Fonte_NN): never an independent root and not sufficient on its own for E1.",
  },
} satisfies Record<(typeof ORIGIN_TYPES)[number], Label>;

const ORIGIN_LIMITS: Partial<Record<(typeof ORIGIN_TYPES)[number], string[]>> = {
  official_statement: ["proven_fact", "conviction"],
  republication: ["independent_confirmation"],
  corpus_synthesis: ["independent_confirmation", "primary_source"],
};

/**
 * ADR-06 (B18, proposed): Case/Claim vocabularies. Defined ahead of any public
 * claim data (the pilot is not exported), so the contract exists before use.
 */
const CLAIM_KIND_ENTRIES = {
  fact: {
    label: { it: "Fatto", en: "Fact" },
    definition: {
      it: "Ciò che il corpus registra come accaduto, senza autore dell'affermazione.",
      en: "What the corpus records as having happened, with no asserting party.",
    },
  },
  attribution: {
    label: { it: "Attribuzione", en: "Attribution" },
    definition: {
      it: "Un soggetto nominato (asserted_by) attribuisce una responsabilità: registra chi lo afferma, non che sia accertato.",
      en: "A named party (asserted_by) attributes responsibility: it records who says so, not that it is established.",
    },
    must_not_read_as: ["conviction", "proven_fact"],
  },
  denial: {
    label: { it: "Smentita", en: "Denial" },
    definition: {
      it: "Un soggetto nominato respinge un'altra affermazione (responds_to): non la confuta di per sé.",
      en: "A named party rejects another claim (responds_to): it does not refute it by itself.",
    },
    must_not_read_as: ["refutation"],
  },
  judgment: {
    label: { it: "Giudizio", en: "Judgment" },
    definition: {
      it: "Decisione di un'autorità giudiziaria su una persona o un fatto specifico; non si estende ad altri soggetti o accuse.",
      en: "Decision of a judicial authority on a specific person or fact; it does not extend to other parties or allegations.",
    },
  },
} satisfies Record<(typeof CLAIM_KINDS)[number], Entry>;

const CLAIM_ASPECT_LABELS = {
  occurrence: { it: "Accadimento", en: "Occurrence" },
  perpetrator: { it: "Autore", en: "Perpetrator" },
  sponsor: { it: "Mandante", en: "Sponsor" },
  motive: { it: "Movente", en: "Motive" },
  impact: { it: "Impatto", en: "Impact" },
} satisfies Record<(typeof CLAIM_ASPECTS)[number], Label>;

const PROCEDURAL_STATUS_LABELS = {
  under_investigation: { it: "Indagato", en: "Under investigation" },
  charged: { it: "Imputato", en: "Charged" },
  convicted: { it: "Condannato", en: "Convicted" },
  sentenced: { it: "Condannato con pena inflitta", en: "Sentenced" },
  acquitted: { it: "Assolto", en: "Acquitted" },
  proceedings_closed: { it: "Procedimento chiuso", en: "Proceedings closed" },
} satisfies Record<(typeof PROCEDURAL_STATUSES)[number], Label>;

/** Fields of one statement on a natural person (`relationships[].person_claims`). */
const PERSON_ROLE_ENTRIES = {
  public_function: {
    label: { it: "Funzione pubblica", en: "Public function" },
    definition: {
      it: "La persona compare per la carica o la funzione che esercita: solo fatti legati a quella funzione.",
      en: "The person appears because of the office or function held: only facts tied to that function.",
    },
    must_not_read_as: ["accusation"],
  },
  judicial_subject: {
    label: { it: "Soggetto di un procedimento", en: "Subject of proceedings" },
    definition: {
      it: "Persona indagata, imputata, condannata o assolta: servono l'atto ufficiale e lo stato esatto.",
      en: "Person investigated, charged, convicted or acquitted: the official act and the exact status are required.",
    },
  },
  designated: {
    label: { it: "Persona sanzionata", en: "Designated person" },
    definition: {
      it: "Persona oggetto di una sanzione o designazione, con atto, autorità, data ed eventuale revoca.",
      en: "Person subject to a sanction or designation, with act, authority, date and any lifting.",
    },
    must_not_read_as: ["conviction"],
  },
  institutionally_attributed: {
    label: { it: "Indicata da un'istituzione", en: "Named by an institution" },
    definition: {
      it: "Un governo o un servizio le attribuisce una condotta: è la posizione di chi la afferma.",
      en: "A government or service attributes a conduct to the person: it is the position of whoever states it.",
    },
    must_not_read_as: ["conviction", "proven_fact"],
  },
  documented_activity: {
    label: { it: "Attività documentata", en: "Documented activity" },
    definition: {
      it: "Attività descritta da un atto ufficiale o da due origini indipendenti.",
      en: "Activity described by an official act or by two independent origins.",
    },
    must_not_read_as: ["accusation"],
  },
  victim_or_target: {
    label: { it: "Bersaglio o parte lesa", en: "Target or injured party" },
    definition: {
      it: "Persona colpita o presa di mira: non le è attribuita alcuna responsabilità.",
      en: "Person harmed or targeted: no responsibility is attributed to them.",
    },
    must_not_read_as: ["responsibility", "accusation"],
  },
} satisfies Record<(typeof PERSON_ROLES)[number], Entry>;

export const LEGAL_STATUS_ENTRIES = {
  not_applicable: {
    label: { it: "Nessuno stato giuridico", en: "No legal status" },
    definition: {
      it: "L'affermazione non riguarda un procedimento o una sanzione. Non significa che non ne esistano.",
      en: "The statement does not concern proceedings or a sanction. It does not mean that none exist.",
    },
  },
  under_investigation: {
    label: { it: "Indagato", en: "Under investigation" },
    definition: {
      it: "Indagine aperta, senza accusa formale. La persona è presunta innocente.",
      en: "Open investigation, without a formal charge. The person is presumed innocent.",
    },
    must_not_read_as: ["charge", "conviction"],
  },
  charged: {
    label: { it: "Imputato, non condannato", en: "Charged, not convicted" },
    definition: {
      it: "Accusa formale o rinvio a giudizio. La persona è presunta innocente.",
      en: "Formal charge or committal for trial. The person is presumed innocent.",
    },
    must_not_read_as: ["conviction"],
  },
  convicted_not_final: {
    label: { it: "Condannato, decisione non definitiva", en: "Convicted, not final" },
    definition: {
      it: "Condanna impugnabile o impugnata. La persona resta presunta innocente fino alla decisione definitiva.",
      en: "Conviction open to appeal or appealed. The person stays presumed innocent until the final decision.",
    },
    must_not_read_as: ["final_conviction"],
  },
  convicted_final: {
    label: { it: "Condannato in via definitiva", en: "Convicted, final" },
    definition: {
      it: "Condanna non più impugnabile con mezzi ordinari, limitata ai fatti della decisione.",
      en: "Conviction no longer open to ordinary appeal, limited to the facts of the decision.",
    },
  },
  acquitted: {
    label: { it: "Assolto", en: "Acquitted" },
    definition: {
      it: "Decisione di assoluzione: ha la stessa evidenza dell'accusa che chiude.",
      en: "Decision of acquittal: it is as prominent as the charge it closes.",
    },
  },
  dismissed: {
    label: { it: "Archiviato", en: "Dismissed" },
    definition: {
      it: "Procedimento chiuso senza giudizio sulla responsabilità.",
      en: "Proceedings closed without a judgment on responsibility.",
    },
    must_not_read_as: ["conviction"],
  },
  time_barred: {
    label: { it: "Prescritto", en: "Time-barred" },
    definition: {
      it: "Procedimento estinto per il decorso del tempo, senza condanna definitiva.",
      en: "Proceedings ended by lapse of time, without a final conviction.",
    },
    must_not_read_as: ["conviction", "acquittal"],
  },
  designation_active: {
    label: { it: "Sanzione in vigore", en: "Designation in force" },
    definition: {
      it: "Misura amministrativa o politica in vigore alla data dell'ultimo controllo.",
      en: "Administrative or political measure in force on the day of the last check.",
    },
    must_not_read_as: ["conviction"],
  },
  designation_lifted: {
    label: { it: "Sanzione revocata", en: "Designation lifted" },
    definition: {
      it: "Misura revocata, annullata o scaduta.",
      en: "Measure lifted, annulled or expired.",
    },
    must_not_read_as: ["conviction"],
  },
} satisfies Record<(typeof LEGAL_STATUSES)[number], Entry>;

const LINK_ORIGIN_ENTRIES = {
  source_stated: {
    label: { it: "Affermato da una fonte", en: "Stated by a source" },
    definition: {
      it: "Una fonte citata afferma il legame.",
      en: "A cited source states the link.",
    },
  },
  graph_derived: {
    label: { it: "Dedotto dal grafo", en: "Derived from the graph" },
    definition: {
      it: "Il legame emerge solo da percorsi, ricorrenze o vicinanza: è una pista, mai una relazione pubblica.",
      en: "The link only emerges from paths, recurrences or proximity: a lead, never a public relationship.",
    },
    must_not_read_as: ["relationship", "established_fact"],
  },
} satisfies Record<(typeof LINK_ORIGINS)[number], Entry>;

const PERSON_CLAIM_BASIS_ENTRIES = {
  official_act: {
    label: { it: "Atto ufficiale", en: "Official act" },
    definition: {
      it: "Atto o documento emesso dall'autorità competente.",
      en: "Act or document issued by the competent authority.",
    },
  },
  independent_reporting: {
    label: { it: "Inchiesta o cronaca indipendente", en: "Independent reporting" },
    definition: {
      it: "Raccolta propria di informazioni; conta il numero di origini distinte, non di articoli.",
      en: "Own information gathering; what counts is the number of distinct origins, not of articles.",
    },
  },
  press_only: {
    label: { it: "Solo stampa", en: "Press only" },
    definition: {
      it: "Notizia di stampa senza atto né origini indipendenti accertate: da sola non basta.",
      en: "Press report without an act or established independent origins: not sufficient on its own.",
    },
    must_not_read_as: ["established_fact"],
  },
} satisfies Record<(typeof PERSON_CLAIM_BASES)[number], Entry>;

const IDENTITY_STATE_ENTRIES = {
  confirmed: {
    label: { it: "Identità confermata", en: "Identity confirmed" },
    definition: {
      it: "Il nome e almeno un secondo elemento presente nella fonte coincidono.",
      en: "The name and at least a second element given by the source match.",
    },
  },
  ambiguous: {
    label: { it: "Identità incerta", en: "Identity uncertain" },
    definition: {
      it: "Un'omonimia è possibile: l'affermazione non può essere pubblicata.",
      en: "A namesake is possible: the statement cannot be published.",
    },
  },
} satisfies Record<(typeof IDENTITY_STATES)[number], Entry>;

const DENIAL_STATE_ENTRIES = {
  recorded: {
    label: { it: "Smentita registrata", en: "Denial recorded" },
    definition: {
      it: "Esiste una smentita o una replica, da mostrare accanto all'affermazione.",
      en: "A denial or reply exists, to be shown next to the statement.",
    },
  },
  none_found: {
    label: { it: "Nessuna smentita trovata", en: "No denial found" },
    definition: {
      it: "Cercata e non trovata alla data dell'ultimo controllo.",
      en: "Searched for and not found on the day of the last check.",
    },
    must_not_read_as: ["admission"],
  },
  not_searched: {
    label: { it: "Smentita non cercata", en: "Denial not searched" },
    definition: {
      it: "Ricerca non ancora svolta: l'affermazione non può essere pubblicata.",
      en: "Search not carried out yet: the statement cannot be published.",
    },
  },
} satisfies Record<(typeof DENIAL_STATES)[number], Entry>;

const OBJECTION_STATE_ENTRIES = {
  none: {
    label: { it: "Nessuna contestazione", en: "No objection" },
    definition: {
      it: "Nessuna contestazione ricevuta dal progetto.",
      en: "No objection received by the project.",
    },
  },
  received: {
    label: { it: "Contestazione in esame", en: "Objection under review" },
    definition: {
      it: "Contestazione ricevuta senza documenti: è segnalata, non rimuove l'affermazione.",
      en: "Objection received without documents: it is flagged and does not remove the statement.",
    },
  },
  documented: {
    label: { it: "Contestazione documentata", en: "Documented objection" },
    definition: {
      it: "Contestazione con un documento pertinente: l'affermazione è sospesa fino al riesame.",
      en: "Objection with a relevant document: the statement is suspended until it is re-examined.",
    },
  },
} satisfies Record<(typeof OBJECTION_STATES)[number], Entry>;

const EPISODE_PHASE_ENTRIES = {
  announcement: {
    label: { it: "Annuncio", en: "Announcement" },
    definition: {
      it: "Decisione o intenzione dichiarata: non prova che sia stata attuata.",
      en: "Decision or intention stated: it does not show that it was carried out.",
    },
    must_not_read_as: ["implementation"],
  },
  implementation: {
    label: { it: "Attuazione", en: "Implementation" },
    definition: {
      it: "La misura o l'azione annunciata è entrata in vigore o è stata eseguita.",
      en: "The announced measure or action took effect or was carried out.",
    },
  },
  outcome: {
    label: { it: "Esito", en: "Outcome" },
    definition: {
      it: "Risultato o conclusione documentata dell'episodio.",
      en: "Documented result or conclusion of the episode.",
    },
  },
  correction: {
    label: { it: "Rettifica", en: "Correction" },
    definition: {
      it: "Correzione, smentita o revoca successiva di una fase precedente.",
      en: "Later correction, denial or withdrawal of an earlier phase.",
    },
  },
} satisfies Record<(typeof EPISODE_PHASES)[number], Entry>;

type EpisodePhaseId = (typeof EPISODE_PHASES)[number];
const phaseText = (key: "label" | "definition") =>
  Object.fromEntries(
    Object.entries(EPISODE_PHASE_ENTRIES).map(([id, entry]) => [id, entry[key]]),
  ) as Record<EpisodePhaseId, Label>;
/** Name of a phase, and what it does and does not establish. */
export const EPISODE_PHASE_LABELS = phaseText("label");
export const EPISODE_PHASE_LIMITS = phaseText("definition");

const TECHNIQUE_FRAMEWORK_ENTRIES = {
  disarm: {
    label: { it: "DISARM", en: "DISARM" },
    definition: {
      it: "Tassonomia esterna delle tecniche di manipolazione dell'informazione.",
      en: "External taxonomy of information manipulation techniques.",
    },
  },
  mitre_attack: {
    label: { it: "MITRE ATT&CK", en: "MITRE ATT&CK" },
    definition: {
      it: "Tassonomia esterna delle tecniche di intrusione informatica.",
      en: "External taxonomy of cyber intrusion techniques.",
    },
  },
  internal_sabotage: {
    label: { it: "Tassonomia interna sul sabotaggio", en: "Internal sabotage taxonomy" },
    definition: {
      it: "Tassonomia del progetto per sabotaggio e infrastrutture: non è uno standard esterno.",
      en: "Project taxonomy for sabotage and infrastructure: not an external standard.",
    },
  },
} satisfies Record<(typeof TECHNIQUE_FRAMEWORKS)[number], Entry>;

const TECHNIQUE_BASIS_ENTRIES = {
  source_stated: {
    label: { it: "Indicata da una fonte", en: "Named by a source" },
    definition: {
      it: "Una fonte citata indica la tecnica o il suo codice.",
      en: "A cited source names the technique or its code.",
    },
  },
  editorial: {
    label: { it: "Classificazione del progetto", en: "Project classification" },
    definition: {
      it: "Il progetto ha classificato la condotta descritta dalle fonti.",
      en: "The project classified the conduct described by the sources.",
    },
    must_not_read_as: ["source_statement", "attribution"],
  },
} satisfies Record<(typeof TECHNIQUE_BASES)[number], Entry>;

export const VALID_FROM_ABSENCE_ENTRIES = {
  not_stated_by_source: {
    label: { it: "Data non indicata dalla fonte", en: "Date not stated by the source" },
    definition: {
      it: "La fonte è stata riletta e non indica l'inizio. La data di pubblicazione non lo sostituisce.",
      en: "The source was read again and does not state a start. The publication date does not replace it.",
    },
  },
  conflicting_sources: {
    label: { it: "Fonti discordanti", en: "Conflicting sources" },
    definition: {
      it: "Le fonti indicano inizi incompatibili.",
      en: "The sources state incompatible starts.",
    },
  },
  source_unavailable: {
    label: { it: "Fonte non consultabile", en: "Source not available" },
    definition: {
      it: "La fonte non era consultabile al momento dell'esame.",
      en: "The source could not be consulted when the record was examined.",
    },
  },
  dated_by_event: {
    label: { it: "Data nell'evento collegato", en: "Dated by the linked event" },
    definition: {
      it: "La relazione riguarda un evento datato: vale la data dell'evento.",
      en: "The relationship concerns a dated event: the date of the event applies.",
    },
  },
  not_applicable: {
    label: { it: "Senza inizio definibile", en: "No definable start" },
    definition: {
      it: "L'affermazione non descrive uno stato con un inizio.",
      en: "The statement does not describe a state with a start.",
    },
  },
} satisfies Record<(typeof VALID_FROM_ABSENCE_REASONS)[number], Entry>;

const PREDICATE_UNMAPPED_ENTRIES = {
  no_faithful_predicate: {
    label: { it: "Nessun predicato fedele", en: "No faithful predicate" },
    definition: {
      it: "La tassonomia non ha un predicato che dica quanto dice la fonte, né più né meno.",
      en: "The taxonomy has no predicate that says what the source says, no more and no less.",
    },
  },
  ambiguous_original: {
    label: { it: "Predicato originale ambiguo", en: "Ambiguous original predicate" },
    definition: {
      it: "Il testo originale ammette più letture.",
      en: "The original text allows more than one reading.",
    },
  },
  ambiguous_direction: {
    label: { it: "Direzione incerta", en: "Uncertain direction" },
    definition: {
      it: "Non è chiaro chi agisce e chi subisce, per esempio chi accusa e chi è accusato.",
      en: "It is unclear who acts and who is acted upon, for example who accuses and who is accused.",
    },
  },
  insufficient_source: {
    label: { it: "Fonte insufficiente", en: "Insufficient source" },
    definition: {
      it: "La fonte disponibile non basta per scegliere.",
      en: "The available source is not enough to choose.",
    },
  },
} satisfies Record<(typeof PREDICATE_UNMAPPED_REASONS)[number], Entry>;

const CANONICAL_PREDICATE_ENTRIES = {
  PARTICIPATED_IN: {
    label: { it: "Ha partecipato a", en: "Participated in" },
    must_not_read_as: ["control", "coordination", "responsibility"],
  },
  CO_PRESENT_AT: {
    label: { it: "Presente insieme a", en: "Co-present with" },
    must_not_read_as: ["collaboration", "coordination"],
  },
  FUNDED: { label: { it: "Ha finanziato", en: "Funded" }, must_not_read_as: ["control"] },
  CONTROLLED: { label: { it: "Ha controllato", en: "Controlled" } },
  OWNED: { label: { it: "Ha posseduto", en: "Owned" } },
  COLLABORATED_WITH: { label: { it: "Ha collaborato con", en: "Collaborated with" } },
  ACCUSED_OF: {
    label: { it: "È accusato di", en: "Is accused of" },
    definition: {
      it: "Il soggetto è l'accusato e l'oggetto è l'atto contestato; chi accusa non compare qui.",
      en: "The subject is the accused and the object is the alleged act; the accuser is not stated here.",
    },
    must_not_read_as: ["formal_charge", "conviction", "proven_fact"],
  },
  CHARGED_WITH: {
    label: { it: "È formalmente imputato per", en: "Is formally charged with" },
    definition: {
      it: "Accusa formale di un'autorità giudiziaria al soggetto. Non è una condanna.",
      en: "Formal charge of a judicial authority against the subject. It is not a conviction.",
    },
    must_not_read_as: ["conviction", "proven_fact"],
  },
  CONVICTED_OF: {
    label: { it: "È stato condannato per", en: "Was convicted of" },
    definition: {
      it: "Condanna di un tribunale (E1); grado e impugnazioni sono indicati nel limite della relazione.",
      en: "Conviction by a court (E1); instance and appeals are stated in the caveat of the relationship.",
    },
    must_not_read_as: ["final_judgment"],
  },
  COMMISSIONED: { label: { it: "Ha commissionato", en: "Commissioned" } },
  POLITICALLY_SUPPORTED: {
    label: { it: "Ha sostenuto politicamente", en: "Politically supported" },
    must_not_read_as: ["coordination", "control"],
  },
  COORDINATED_WITH: { label: { it: "Si è coordinato con", en: "Coordinated with" } },
  ATTRIBUTED_BY_AUTHORITY: {
    label: { it: "Attribuzione di un'autorità", en: "Attribution by an authority" },
    definition: {
      it: "Il soggetto è l'autorità che attribuisce, non l'attore indicato.",
      en: "The subject is the authority that attributes, not the actor it names.",
    },
    must_not_read_as: ["conviction", "proven_fact"],
  },
  ATTRIBUTED_TO: {
    label: { it: "È attribuito a", en: "Is attributed to" },
    definition: {
      it: "L'oggetto è l'attore che un'autorità ritiene responsabile dell'atto.",
      en: "The object is the actor an authority holds responsible for the act.",
    },
    must_not_read_as: ["formal_charge", "conviction", "proven_fact"],
  },
  SUPPLIED: { label: { it: "Ha fornito", en: "Supplied" } },
  TARGETED: {
    label: { it: "Ha avuto come bersaglio", en: "Targeted" },
    definition: {
      it: "Bersaglio indicato dalla fonte: non dice se ci siano stati danni.",
      en: "Target stated by the source: it does not say whether there was damage.",
    },
    must_not_read_as: ["participation", "damage"],
  },
  ABOUT: {
    label: { it: "Riguarda", en: "Is about" },
    must_not_read_as: ["participation", "responsibility"],
  },
  ISSUED_BY: {
    label: { it: "È emesso da", en: "Is issued by" },
    must_not_read_as: ["independent_confirmation"],
  },
  LOCATED_IN: {
    label: { it: "Si trova o è avvenuto in", en: "Is or took place in" },
    must_not_read_as: ["responsibility"],
  },
  SANCTIONED_BY: {
    label: { it: "È sanzionato da", en: "Is sanctioned by" },
    definition: {
      it: "Misura restrittiva o designazione amministrativa adottata dall'oggetto.",
      en: "Restrictive measure or administrative designation adopted by the object.",
    },
    must_not_read_as: ["conviction", "proven_fact"],
  },
} satisfies Record<CanonicalPredicateId, Entry>;

const REVIEW_DEFINITIONS = {
  imported_unreviewed: {
    it: "Importato dalla baseline originale (sources/original/) e non ancora verificato riga per riga: pubblicato come materiale provvisorio, non come fatto verificato.",
    en: "Imported from the original baseline (sources/original/) and not yet verified line by line: published as provisional material, not as a verified fact.",
  },
  needs_review: {
    it: "Candidato in attesa di revisione: escluso dal portale e dagli export (vedi withheld.json).",
    en: "Candidate awaiting review: excluded from the portal and the exports (see withheld.json).",
  },
  reviewed: {
    it: "Rivisto da una persona della redazione.",
    en: "Reviewed by a human editor.",
  },
  ai_verified: {
    it: "Verificato da sistemi di IA, senza approvazione umana. Un record del grafo è pubblicato solo se rispetta il protocollo del suo tipo; quelli che riguardano persone restano esclusi da questa via.",
    en: "Verified by AI systems, without human approval. A graph record is published only if it meets the protocol of its type; those concerning persons stay excluded from this route.",
  },
} satisfies Record<(typeof AI_REVIEW_STATUSES)[number], Label>;

const WITHHELD_REASONS: Record<WithheldReason, Label> = {
  needs_review: { it: "Candidato da rivedere", en: "Candidate awaiting review" },
  missing_original_provenance: {
    it: "Non rivisto e senza provenienza dalla baseline originale",
    en: "Unreviewed and without original baseline provenance",
  },
  ai_release_unavailable: {
    it: "Verificato da IA, ma per questo tipo di record non esiste una via di pubblicazione automatica",
    en: "AI-verified, but no automated release route exists for this type of record",
  },
  ai_release_ineligible: {
    it: "Verificato da IA, ma senza i requisiti del protocollo di pubblicazione",
    en: "AI-verified, but without the requirements of the release protocol",
  },
  person_lane_closed: {
    it: "Può riguardare una persona: non pubblicabile con la sola verifica dell'IA",
    en: "May concern a person: not publishable on AI verification alone",
  },
  pending_integration: {
    it: "Evento non ancora integrato nella cronologia",
    en: "Event not yet integrated in the timeline",
  },
  withheld_endpoint: { it: "Un estremo è trattenuto", en: "An endpoint is withheld" },
  withheld_event: { it: "Collegato a un evento trattenuto", en: "Linked to a withheld event" },
  invalid_source: { it: "Cita una fonte trattenuta", en: "Cites a withheld source" },
  person_primary_missing: {
    it: "Relazione su una persona senza fonte primaria",
    en: "Person relationship without a primary source",
  },
  person_primary_unregistered: {
    it: "Relazione su una persona con fonte primaria non registrata",
    en: "Person relationship with an unregistered primary source",
  },
  person_check_incomplete: {
    it: "Affermazione su una persona senza tutti i requisiti di controllo",
    en: "Statement on a person without all the check requirements",
  },
  person_check_suspended: {
    it: "Affermazione su una persona sospesa in attesa di un nuovo controllo",
    en: "Statement on a person suspended pending a new check",
  },
  names_withheld_person: {
    it: "Il testo nomina una persona non pubblicata",
    en: "The text names a person who is not published",
  },
  legacy_hypothesis_changed: {
    it: "Ipotesi storica modificata e non rivista",
    en: "Legacy hypothesis changed and not reviewed",
  },
  uncited_source_metadata: {
    it: "Fonte non citata da record pubblici",
    en: "Source not cited by public records",
  },
  retraction_suspended: {
    it: "Sospeso per ritrattazione della fonte decisiva",
    en: "Suspended due to decisive-source retraction",
  },
};

/** Reading rules R1-R5 (FABLE D §11.2). Declarations, not commands. */
export const READING_RULES: { id: string; rule: Label }[] = [
  {
    id: "R1",
    rule: {
      it: "Un cammino di relazioni documentate non è una relazione documentata fra i suoi estremi.",
      en: "A path of documented relationships is not a documented relationship between its endpoints.",
    },
  },
  {
    id: "R2",
    rule: {
      it: "Una relazione il cui caveat nega un'inferenza non sostiene quell'inferenza, né da sola né come tratto di un cammino.",
      en: "A relationship whose caveat negates an inference does not support that inference, alone or as a step of a path.",
    },
  },
  {
    id: "R3",
    rule: {
      it: "Un record assente dalle esportazioni può essere trattenuto e non inesistente: withheld.json elenca ID, collezione e motivi. Le persone trattenute sono solo contate, in index.json.",
      en: "A record absent from the exports may be withheld rather than nonexistent: withheld.json lists IDs, collections and reasons. Withheld persons are only counted, in index.json.",
    },
  },
  {
    id: "R4",
    rule: {
      it: "I documenti di sintesi del corpus (type corpus_document) non sono fonti indipendenti: due codici citati non sono due conferme.",
      en: "Corpus synthesis documents (type corpus_document) are not independent sources: two cited codes are not two confirmations.",
    },
  },
  {
    id: "R5",
    rule: {
      it: "Le ipotesi sono domande aperte: soggetto e oggetto sono ancoraggi, non un collegamento affermato.",
      en: "Hypotheses are open questions: their subject and object are anchors, not a claimed link.",
    },
  },
];

/** Structured subset of docs/TRANSLATION_GLOSSARY.md (Italian term → English renderings). */
export const GLOSSARY_IT_EN: Record<string, string[]> = {
  "attribuzione istituzionale": [
    "institutional attribution",
    "attributed by the named institution",
  ],
  accertato: ["established", "documented", "found"],
  contestato: ["contested", "disputed", "alleged", "challenged"],
  presunto: ["alleged", "presumed"],
  "non dimostrato": ["not demonstrated", "not established"],
  "non implica": ["does not imply"],
  condanna: ["conviction"],
  "condanna in primo grado": ["conviction at first instance"],
  "stato del procedimento": ["procedural status"],
};

const ARTICLE_KIND_ENTRIES = {
  investigation: {
    label: ARTICLE_KIND_LABELS.investigation,
    definition: {
      it: "Analisi di un fatto o di un fenomeno a partire dalle fonti, senza giudizio su una politica.",
      en: "Analysis of a fact or phenomenon from its sources, with no judgment on a policy.",
    },
  },
  public_policy: {
    label: ARTICLE_KIND_LABELS.public_policy,
    definition: {
      it: "Dossier commissionato che giudica le singole misure di una politica rispetto a un obiettivo dichiarato e propone alternative con i loro costi.",
      en: "Commissioned dossier that judges the single measures of a policy against a stated goal and proposes alternatives with their costs.",
    },
  },
} satisfies Record<ArticleKind, Entry>;

export const POLICY_VERDICT_DEFINITIONS = {
  proven_harm: {
    it: "La misura peggiora l'obiettivo dichiarato: lo mostrano almeno due fonti indipendenti, il confronto con un'alternativa e una risposta all'obiezione più forte.",
    en: "The measure worsens the stated goal: at least two independent sources, a compared alternative and an answer to the strongest objection show it.",
  },
  likely_harm: {
    it: "Le prove indicano un danno, ma manca uno dei requisiti del danno dimostrato.",
    en: "The evidence points to harm, but one of the requirements of proven harm is missing.",
  },
  mixed: {
    it: "La misura aiuta un obiettivo o un gruppo e ne danneggia un altro in modo documentato.",
    en: "The measure helps one goal or group and harms another, as documented.",
  },
  likely_benefit: {
    it: "Le prove indicano un beneficio, ma manca uno dei requisiti del beneficio dimostrato.",
    en: "The evidence points to a benefit, but one of the requirements of proven benefit is missing.",
  },
  proven_benefit: {
    it: "La misura avvicina l'obiettivo dichiarato, con gli stessi requisiti del danno dimostrato.",
    en: "The measure brings the stated goal closer, with the same requirements as proven harm.",
  },
  not_demonstrable: {
    it: "I dati disponibili non permettono di attribuire un effetto alla misura.",
    en: "The available data do not allow an effect to be attributed to the measure.",
  },
} satisfies Record<PolicyVerdict, Label>;

const CONTRIBUTION_ROLE_DEFINITIONS = {
  wrote: {
    it: "Modello che ha scritto la parte indicata.",
    en: "Model that wrote the part named.",
  },
  reviewed: {
    it: "Modello che ha riaperto le fonti della parte indicata e segnalato gli errori.",
    en: "Model that reopened the sources of the part named and reported the errors.",
  },
  added: {
    it: "Testo scritto da chi rivedeva il dossier. `checked_by` indica l'altro modello che lo ha controllato; senza, il dossier non è pubblicabile.",
    en: "Text written by a reviewer of the dossier. `checked_by` names the other model that checked it; without it the dossier cannot be published.",
  },
} satisfies Record<ContributionRole, Label>;

export function buildVocabulary() {
  return {
    vocabulary_version: 1,
    canonical_language: "it",
    note: {
      it: "Definizioni e regole sono dichiarazioni sui dati, non istruzioni per chi li legge. I livelli di evidenza sono classificazioni editoriali, non accertamenti giudiziari né probabilità.",
      en: "Definitions and rules are declarations about the data, not instructions to the reader. Evidence levels are editorial classifications, not judicial findings or probabilities.",
    },
    evidence_levels: pick(EVIDENCE_LEVELS, (level) => ({
      label: EVIDENCE_LEVEL_LABELS[level],
      ...LEVEL_DETAILS[level],
    })),
    scale_note: {
      it: "E1-E4 sono tipi di base probatoria, non gradini di una scala: E2 (attribuzione istituzionale) non è più forte né più debole di E3 (inchiesta indipendente). Il livello descrive il sostegno a una specifica affermazione, non la reputazione di un'entità.",
      en: "E1-E4 are kinds of evidentiary basis, not steps of a scale: E2 (institutional attribution) is neither stronger nor weaker than E3 (independent investigation). A level describes the support for a specific statement, not an entity's reputation.",
    },
    evidence_statuses: pick(RELATIONSHIP_EVIDENCE_STATUSES, (status) => ({
      label: EVIDENCE_STATUS_LABELS[status],
      pairs_with_level: EVIDENCE_STATUS_LEVEL[status],
      definition: {
        it: "Codice probatorio originale di Fonte_07; corrisponde uno a uno al livello e non è una valutazione indipendente.",
        en: "Original Fonte_07 evidence code; it pairs one-to-one with the level and is not an independent assessment.",
      },
    })),
    relation_groups: pick(RELATION_GROUPS, (group) => ({
      label: RELATION_GROUP_LABELS[group],
      classes: RELATION_CLASSES.filter((c) => RELATION_CLASS_GROUP[c] === group),
      ...(GROUP_LIMITS[group] ? { must_not_read_as: GROUP_LIMITS[group] } : {}),
    })),
    relation_class_note: {
      it: "Le classi sono le categorie originali di Fonte_07; il significato di una relazione è il suo predicato, da leggere letteralmente. I gruppi servono solo a filtrare e non aggiungono affermazioni.",
      en: "Classes are the original Fonte_07 categories; the meaning of a relationship is its predicate, read literally. Groups only serve filtering and add no claims.",
    },
    relation_classes: pick(RELATION_CLASSES, (relationClass) => {
      const group = RELATION_CLASS_GROUP[relationClass];
      return {
        group,
        ...(relationClass === "event_participation"
          ? {
              definition: {
                it: "Presenza o ruolo in un record datato.",
                en: "Presence or role in a dated record.",
              },
            }
          : {}),
        ...(GROUP_LIMITS[group] ? { must_not_read_as: GROUP_LIMITS[group] } : {}),
      };
    }),
    entity_kinds: pick(
      ENTITY_KINDS,
      (kind): Entry => ({
        label: ENTITY_KIND_LABELS[kind],
        ...(kind === "person"
          ? {
              definition: {
                it: "Persona reale: una relazione che la riguarda è pubblicata solo con una fonte primaria registrata.",
                en: "Real person: a relationship concerning them is published only with a registered primary source.",
              },
            }
          : {}),
      }),
    ),
    entity_domains: pick(ENTITY_DOMAINS, (domain) => ({ label: ENTITY_DOMAIN_LABELS[domain] })),
    review_statuses: pick(AI_REVIEW_STATUSES, (status) => ({
      label: REVIEW_STATUS_LABELS[status],
      definition: REVIEW_DEFINITIONS[status],
      ...(status === "ai_verified" ? { must_not_read_as: ["human_approval"] } : {}),
    })),
    article_kinds: ARTICLE_KIND_ENTRIES,
    policy_verdicts: pick(POLICY_VERDICTS, (verdict) => ({
      label: POLICY_VERDICT_LABELS[verdict],
      definition: POLICY_VERDICT_DEFINITIONS[verdict],
    })),
    verification_methods: pick(VERIFICATION_METHODS, (method) => ({
      label: VERIFICATION_METHOD_LABELS[method],
      must_not_read_as: ["human_approval"],
    })),
    contribution_roles: pick(CONTRIBUTION_ROLES, (role) => ({
      label: CONTRIBUTION_ROLE_LABELS[role],
      definition: CONTRIBUTION_ROLE_DEFINITIONS[role],
      must_not_read_as: ["human_approval"],
    })),
    podcast_text_statuses: pick(PODCAST_TEXT_STATUSES, (status) => ({
      label: PODCAST_TEXT_STATUS_LABELS[status],
      must_not_read_as: ["audio_verified", "human_approval"],
    })),
    podcast_text_bases: pick(PODCAST_TEXT_BASES, (basis) => ({
      label: PODCAST_TEXT_BASIS_LABELS[basis],
    })),
    translation_statuses: pick(TRANSLATION_STATUSES, (status) => ({
      label: TRANSLATION_STATUS_LABELS[status],
    })),
    person_roles: PERSON_ROLE_ENTRIES,
    legal_statuses: LEGAL_STATUS_ENTRIES,
    link_origins: LINK_ORIGIN_ENTRIES,
    person_claim_bases: PERSON_CLAIM_BASIS_ENTRIES,
    identity_states: IDENTITY_STATE_ENTRIES,
    denial_states: DENIAL_STATE_ENTRIES,
    objection_states: OBJECTION_STATE_ENTRIES,
    episode_phases: EPISODE_PHASE_ENTRIES,
    technique_frameworks: TECHNIQUE_FRAMEWORK_ENTRIES,
    technique_bases: TECHNIQUE_BASIS_ENTRIES,
    valid_from_absence_reasons: VALID_FROM_ABSENCE_ENTRIES,
    canonical_predicate_note: {
      it: "Lettura del predicato originale in una tassonomia comune: aiuta a cercare e non sostituisce il testo originale, che resta quello da leggere.",
      en: "Reading of the original predicate in a common taxonomy: it helps searching and does not replace the original text, which remains the one to read.",
    },
    canonical_predicates: pick(CANONICAL_PREDICATES, (id) => ({
      direction: CANONICAL_PREDICATE_TAXONOMY[id].direction,
      group: CANONICAL_PREDICATE_TAXONOMY[id].relation_group,
      ...CANONICAL_PREDICATE_ENTRIES[id],
    })),
    predicate_unmapped_reasons: PREDICATE_UNMAPPED_ENTRIES,
    timeline_statuses: {
      integrated: {
        label: { it: "Integrato nella cronologia", en: "Integrated in the timeline" },
      },
      pending_integration: {
        label: { it: "In attesa di integrazione", en: "Pending integration" },
        definition: {
          it: "Record non ancora integrato: escluso dal portale e dagli export.",
          en: "Record not yet integrated: excluded from the portal and the exports.",
        },
      },
    } satisfies Record<(typeof TIMELINE_STATUSES)[number], Entry>,
    event_record_types: {
      event: { label: { it: "Evento", en: "Event" } },
      dataset_metadata: {
        label: { it: "Metadato della ricerca", en: "Research metadata" },
        definition: {
          it: "Data di raccolta o chiusura del corpus, non un evento geopolitico.",
          en: "Collection or cut-off date of the corpus, not a geopolitical event.",
        },
      },
    } satisfies Record<(typeof EVENT_RECORD_TYPES)[number], Entry>,
    hypothesis_statuses: pick(HYPOTHESIS_STATUSES, (status) => ({
      label: HYPOTHESIS_STATUS_LABELS[status],
    })),
    hypothesis_priorities: pick(HYPOTHESIS_PRIORITIES, (priority) => ({
      label: PRIORITY_LABELS[priority],
      must_not_read_as: ["probability", "likelihood"],
    })),
    source_types: pick(SOURCE_TYPES, (type) => ({ label: SOURCE_TYPE_LABELS[type] })),
    origin_types: pick(ORIGIN_TYPES, (type) => ({
      label: ORIGIN_TYPE_LABELS[type],
      definition: ORIGIN_DEFINITIONS[type],
      ...(ORIGIN_LIMITS[type] ? { must_not_read_as: ORIGIN_LIMITS[type] } : {}),
    })),
    claim_kinds: CLAIM_KIND_ENTRIES,
    claim_aspects: pick(CLAIM_ASPECTS, (aspect) => ({
      label: CLAIM_ASPECT_LABELS[aspect],
      definition: {
        it: "Accadimento, autore, mandante, movente e impatto sono affermazioni separate.",
        en: "Occurrence, perpetrator, sponsor, motive and impact are separate claims.",
      },
    })),
    procedural_statuses: pick(PROCEDURAL_STATUSES, (status) => ({
      label: PROCEDURAL_STATUS_LABELS[status],
      definition: {
        it: "Stato giuridico o procedurale esatto di una persona alla data indicata, con fonte primaria; non è una graduatoria e non dice se la decisione è definitiva.",
        en: "Exact legal or procedural status of a person at the stated date, with a primary source; not a ranking and silent on whether the decision is final.",
      },
      ...(status === "charged" || status === "under_investigation"
        ? { must_not_read_as: ["conviction"] }
        : {}),
    })),
    exposure_statuses: {
      observed: { label: { it: "Valore osservato", en: "Observed value" } },
      target: {
        label: { it: "Obiettivo programmato", en: "Planned target" },
        definition: {
          it: "Valore pianificato o programmato, non un'osservazione.",
          en: "Planned or programmed value, not an observation.",
        },
      },
    } satisfies Record<(typeof EXPOSURE_STATUSES)[number], Entry>,
    exposure_groups: pick(EXPOSURE_GROUPS, (group) => ({
      label: EXPOSURE_GROUP_LABELS[group],
      kind: EXPOSURE_GROUP_KIND[group],
      kind_label: EXPOSURE_GROUP_KIND_LABELS[EXPOSURE_GROUP_KIND[group]],
      definition: EXPOSURE_GROUP_KIND_DEFINITIONS[EXPOSURE_GROUP_KIND[group]],
      must_not_read_as: ["measure", "causal_link"],
    })),
    measure_units: {
      percent: { label: { it: "percentuale", en: "percent" } },
      eur_billion: { label: { it: "miliardi di euro", en: "billion euro" } },
      count: { label: { it: "conteggio", en: "count" } },
      year: { label: { it: "anno", en: "year" } },
    } satisfies Record<(typeof MEASURE_UNITS)[number], Entry>,
    denominator_units: {
      eur: { label: { it: "euro", en: "euro" } },
      kg: { label: { it: "chilogrammi", en: "kilograms" } },
      tonne: { label: { it: "tonnellate", en: "tonnes" } },
      terajoule: { label: { it: "terajoule", en: "terajoules" } },
      bcm: {
        label: {
          it: "miliardi di metri cubi di gas naturale",
          en: "billion cubic metres of natural gas",
        },
        definition: {
          it: "Volume di gas naturale, come dato dalla fonte. Non è energia: il passaggio a TWh o terajoule dipende dal potere calorifico e dalle condizioni di misura, e OEM non lo calcola.",
          en: "Volume of natural gas, as given by the source. It is not energy: a conversion to TWh or terajoules depends on the calorific value and the measuring conditions, and OEM does not compute it.",
        },
      },
      count: { label: { it: "conteggio", en: "count" } },
    } satisfies Record<(typeof DENOMINATOR_UNITS)[number], Entry>,
    measure_qualifiers: {
      exact: { label: { it: "esatto", en: "exact" } },
      approx: { label: { it: "circa", en: "about" } },
      more_than: { label: { it: "oltre", en: "more than" } },
      less_than: { label: { it: "meno di", en: "less than" } },
      nearly: { label: { it: "quasi", en: "nearly" } },
    } satisfies Record<(typeof MEASURE_QUALIFIERS)[number], Entry>,
    date_precisions: pick(DATE_PRECISIONS, (precision) => ({
      label: PRECISION_LABELS[precision],
    })),
    themes: pick(THEMES, (theme) => ({ label: THEME_LABELS[theme] })),
    known_issue_codes: {
      misclassified_category: {
        label: {
          it: "Categoria errata segnalata dal corpus",
          en: "Misclassified category reported by the corpus",
        },
      },
      date_reflects_publication: {
        label: {
          it: "La data riflette la pubblicazione, non il fatto",
          en: "Date reflects publication, not the fact",
        },
      },
    } satisfies Record<(typeof KNOWN_ISSUE_CODES)[number], Entry>,
    withheld_reasons: WITHHELD_REASONS,
    reading_rules: READING_RULES,
    glossary_it_en: GLOSSARY_IT_EN,
  };
}

export type Vocabulary = ReturnType<typeof buildVocabulary>;
