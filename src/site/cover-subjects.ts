import type { Theme } from "../model/index.ts";

/**
 * What an article is about, read from its Italian title and introduction. Every
 * subject has words that name it and words that only suggest it. A word in the
 * title counts more than one in the introduction, and a repeated word counts
 * once. The body is left out: it names everything the article touches.
 *
 * Words are beginnings of Italian words, as regular expressions; `\b` closes one.
 */
type Words = { names: string; suggests?: string; themes?: Theme[] };

const SUBJECTS = {
  cables: {
    names:
      "cav[oi]\\b|cable security|baltic sentry|eagle s\\b|fitburg|estlink|dorsal[ei] sottomarin",
    suggests: "sottomarin|interconnettor|ancore\\b",
  },
  signal: {
    names: "gnss|gps\\b|jamming|spoofing|interferenz[ae] (?:gnss|radio|elettromagnet)",
    suggests: "radio\\b|frequenz|coordinate",
  },
  drone: { names: "dron[ei]\\b|uav\\b|velivol[oi] senza pilota|velivoli autonomi|shahed" },
  orbit: {
    names: "satellit|starshield|starlink|iris²|iris2|orbit|spacex|viasat",
    suggests: "spazial|lanciator",
    themes: ["infrastructure_space"],
  },
  chip: { names: "chip|semicondutt|nexperia|microprocessor|litografi|asml|nvidia|h200\\b" },
  minerals: {
    names: "terre rare|magnet|litio|gallio|germanio|miner[ai]|materie prime critiche|crma\\b",
    suggests: "materie prime",
  },
  nuclear: { names: "nuclear|uranio|reattor|vver|chornobyl|chernobyl|dukovany|zaporizhzhia npp" },
  oil: {
    names: "petroli(?!er)|greggio|gasolio|diesel|raffineri|hormuz|barili|price cap",
    suggests: "carburant",
  },
  energy: {
    names:
      "gas\\b|gnl\\b|lng\\b|gasdott|oleodott|metano|energ(?:i|etic)|elettric[aiho]+\\b|blackout|nord stream|rete elettrica",
    themes: ["energy"],
  },
  shipping: {
    names: "flotta|petrolier|nav[ei]\\b|naval[ei]|maritt|bandier[ae] (?:di comodo|false)|naviglio",
    suggests: "bandier|rotta|equipaggio",
  },
  port: { names: "port[oi]\\b|pireo|amburgo|cosco|terminal(?:e|i)? (?:contain|portual)|tollerort" },
  parcels: {
    names: "pacch[io] (?:incendiar|bomba|esplosiv)|pacco|dhl\\b|corrier[ei]\\b|logistic",
    suggests: "spedizion[ei]\\b",
  },
  depots: { names: "deposit[oi]\\b|magazzin|vrb[eě]tice|stoccagg|scort[ae]\\b" },
  arms: {
    names: "munizion|armament|missil|esplosivi\\b|arsenal|artiglieri|bundeswehr|carr[oi] armat",
    suggests: "\\barmi\\b|militar",
  },
  fire: {
    names: "incendi(?!ar)|(?:attacc[oh]i?|bott[ei]) incendiar|esplosion|sabotagg|ordign|fiamme",
    suggests: "attentat",
  },
  truce: {
    names:
      "tregu|cessate il fuoco|donbas|crimea|occupazion|guerra (?!d.informazion|commercial|ibrid)|peacekeep",
    suggests: "bombardament|front[ei]\\b|attaccano|attacchi russi|raid",
    themes: ["armed_conflict"],
  },
  border: {
    names: "confin[ei]\\b|frontier|migra|valic[oh]|ceuta|respingiment",
    suggests: "asilo\\b|transfrontalier",
    themes: ["migration_borders"],
  },
  visas: { names: "vist[oi] (?!come|che|da)|politica dei visti|passaport|schengen|cittadinanz" },
  lens: {
    names: "spyware|graphite|paragon|pegasus|predator|sorveglian|intercettazion",
    suggests: "citizen lab",
    themes: ["surveillance_spyware"],
  },
  maze: {
    names:
      "cyber|cibernetic|nis2|enisa|ransomware|malware|hacker|(?:attacc[oh]i?|intrusion[ei]|campagna) informatic|apt\\d+|ddos|intrusioni\\b",
    suggests: "informatic",
    themes: ["cyber"],
  },
  leak: {
    names:
      "dati personali|violazione (?:dei|di) dati|accesso non autorizzat|leak|esfiltr|dark web|dati sottratti",
  },
  synthetic: {
    names: "deepfake|intelligenza artificiale|modelli linguistici|xai\\b",
  },
  clones: {
    names:
      "clon[ei]\\b|clonat|doppelg|portal kombat|storm-\\d+|pseudo-media|fals[ie] (?:media|siti|identit)|paperwall|contraffa|falsa\\b|profili fittizi|siti specchio",
  },
  social: {
    names:
      "tiktok|telegram\\b|twitter|facebook|meta\\b(?! di)|dsa\\b|social\\b|piattaforme (?:social|online)|musk\\b",
    suggests: "piattaform|account\\b",
    themes: ["platforms_technology"],
  },
  voice: {
    names:
      "influenza|propagand|disinform|voice of europe|narrativ|fimi\\b|interferenz[ae] (?:informativ|stranier)|manipolazion|operazioni informative",
    suggests: "interferenz",
    themes: ["information_manipulation"],
  },
  press: {
    names: "giornalist|emittent|redazion|\\brt\\b|sputnik|testat[ae]\\b|libertà di stampa|ebu\\b",
  },
  ballot: {
    names:
      "elezion|elettoral|referendum|presidenziali|municipali|vot[oi]\\b(?! (?:del|dell.|al|in) ?(?:congresso|senato|parlamento|consiglio|camera|aula|commissione))|ballottagg|urn[ae]\\b|brexit|\\bafd\\b",
    themes: ["elections_influence"],
  },
  protest: { names: "protest[ae]\\b|manifestazion|mobilitazion|scioper|gilet gialli|piazz[ae]\\b" },
  papers: {
    names:
      "spion|dossier|agent[ei] (?:segret|russ|cines|iranian)|\\bgru\\b|\\bfsb\\b|\\bmss\\b|skripal|svr\\b",
    suggests:
      "intelligence|spionagg|servizi(?:o)? (?:di sicurezza|segret|di informazion)|agent[ei]\\b|indagini",
    themes: ["intelligence"],
  },
  court: {
    names:
      "arrest|condann|incrimin|imputat|verdett|complott|assassin|colpevol|accus[ae]\\b|omicid|mandato d.arresto|assoluz",
    suggests: "procur|giuria|processo\\b",
  },
  sanctions: {
    names: "sanzion|designazion|misure restrittive|beni congelat|ofac\\b|nuove restrizioni",
    suggests: "designa\\b|oligarc",
  },
  law: {
    names: "wto|controversi|tribunal|sentenz|cort[ei]\\b|ricors[oi]\\b|arbitrat",
    suggests: "giustizia|giudic|direttiv|procediment",
    themes: ["justice"],
  },
  money: {
    names:
      "a7\\b|pagament|prestit|finanziament|fondi\\b|crypto|criptovalut|stablecoin|token|miliard[oi] (?:di euro )?(?:per|all)|corruzion",
    suggests: "miliard|milion[ei]",
    themes: ["finance_sanctions"],
  },
  pensions: { names: "pension|previdenz(?:a|ial)|quota 10[0-4]\\b", suggests: "contributiv" },
  budget: {
    names:
      "legge di bilancio|manovra (?:di bilancio|economica|finanziaria|italiana)|cuneo fiscale|spesa pubblica|conti pubblici|sussid|debito pubblico",
  },
  banks: {
    names: "banc(?:a|he)\\b|bancari|euro digitale|rublo|swift\\b|inflazion|contant[ei]\\b|bce\\b",
  },
  shells: {
    names:
      "acquisi(?:zion|sce)|golden power|società (?:schermo|veicolo)|offshore|prestanome|strutture patrimoniali|partecipazion[ei] (?:azionari|di controllo)|investimenti (?:ester|cines|russ)",
    suggests: "azionist|investon|veicol[oi] (?:finanziar|con)",
  },
  trade: {
    names:
      "daz[io]\\b|libero scambio|esportazion|importazion|export\\b|controlli (?:export|all.export)|catene di fornitura|supply chain|diversif",
    suggests: "commercio|commercial[ei]\\b|fornitur|forniture",
  },
  diplomacy: {
    names:
      "vertice|colloqu|ambasciat|negoziat[oi]\\b|summit|g20\\b|g7\\b|osce\\b|ministerial|visita (?:di|ufficial)|consiglio (?:europeo informale|affari esteri|nato-ucraina)|dichiarazion[ei] congiunt|adesione",
    suggests: "incontr|president[ei] del consiglio europeo|cooperazion|coordinamento|accordo",
    themes: ["geopolitics_diplomacy", "eu_nato_response"],
  },
  assembly: {
    names:
      "lobb|parlament|registr[oi] (?:per la |di |della )?trasparenza|trasparenza|commissione (?:statale )?d.inchiesta",
    suggests: "mandato|eurodeputat|partit[oi]\\b|voti\\b",
  },
  pharma: { names: "farmac|medicin|insulin|antibiotic|amoxicillin|vaccin|principi attivi" },
  molecule: {
    names:
      "ospedal|sanitari[oae]?\\b|salute|pandemi|epidemi|covid|virus|oms\\b|avvelenament|biologic|chimic",
    themes: ["society_health"],
  },
  solar: { names: "inverter|solar[ei]\\b|fotovolt|eolic|rinnovabil" },
  cloud: { names: "cloud|data cent|centri dati|server\\b|gatekeeper|\\baws\\b|azure" },
  defence: {
    names:
      "difesa (?!aerea civile|sull|dell.imputat)|interoperabil|riarmo|spes[ae] (?:militar|(?:per|in|di) (?:la )?difesa)|elicotter|safe\\b|schieramento|awacs|formatori",
    suggests: "\\bnato\\b|militar|componenti",
  },
  runway: {
    names: "aeroport|aviazion|aere[io]\\b|vol[oi]\\b|spazio aereo|raf fairford|base (?:aerea|raf)",
  },
  rail: { names: "ferrovi|tren[oi]\\b|binari\\b|tunnel" },
  mast: { names: "5g\\b|telecom|antenn|ret[ei] mobil|huawei|zte\\b|servizi mobili" },
  field: { names: "gran[oi]\\b|cereal|fertilizz|agricol|aliment|supermercat" },
  water: { names: "acquedott|idric[aoihe]+\\b|dig[ah]e?\\b|inondazion|alluvion" },
  cells: { names: "automobil|automotive|batteri[ea]\\b|veicol[oi] elettric|auto elettric" },
  bearings: {
    names: "attribuzion|depist|chi c.è dietro|controinformazion",
    suggests: "attribui|piste\\b|ricostruzion",
  },
  factory: {
    names: "fabbric|acciai|stabiliment|manifattur",
    suggests: "industri|aziend|produzion",
    themes: ["industry_dependencies"],
  },
} satisfies Record<string, Words>;

export type NamedSubject = keyof typeof SUBJECTS;
/** `threads` is the subject of an article that names no other. */
export type CoverSubject = NamedSubject | "threads";
export const COVER_SUBJECTS: readonly CoverSubject[] = [
  ...(Object.keys(SUBJECTS) as NamedSubject[]),
  "threads",
];

/** The score of a word that names a subject. */
export const NAMED = 3;
const [SUGGESTS, IN_TITLE, LEADS, THEME] = [1, 2.5, 1.4, 0.8];
/** Below this a subject is only mentioned. */
const ENOUGH = 1;

const pattern = (words: string) => new RegExp(`(?<![\\p{L}\\d])(?:${words})`, "giu");
const PATTERNS = (Object.entries(SUBJECTS) as [NamedSubject, Words][]).map(([subject, words]) => ({
  subject,
  names: pattern(words.names),
  suggests: words.suggests ? pattern(words.suggests) : null,
  themes: words.themes ?? [],
}));

/** «AI» and «IA» in capitals only: in Italian «ai» is also a preposition. */
const spell = (text: string) => text.replace(/\b(?:AI|IA)\b/g, "intelligenza artificiale");

/** Different words found, by their first letters; the first ones of a text lead. */
function weigh(text: string, words: RegExp | null, weight: number): number {
  if (!words) return 0;
  const found = new Map<string, number>();
  for (const match of text.matchAll(words)) {
    const stem = match[0].toLowerCase().slice(0, 5);
    if (!found.has(stem)) found.set(stem, match.index < text.length * 0.35 ? LEADS : 1);
  }
  // The second word adds half, the third a third: many words do not outweigh the right one.
  return [...found.values()]
    .sort((a, b) => b - a)
    .reduce((sum, lead, i) => sum + (lead * weight) / (i + 1), 0);
}

export type Reading = { subject: CoverSubject; score: number };

/**
 * The subjects of a text, the first one first. `themes` are those of the public
 * events the article cites: they only help to choose between subjects it names.
 */
export function readSubjects(
  title: string,
  summary = "",
  themes: readonly Theme[] = [],
): Reading[] {
  const [head, intro] = [spell(title), spell(summary)];
  return PATTERNS.map(({ subject, names, suggests, themes: own }) => {
    const score =
      weigh(head, names, NAMED * IN_TITLE) +
      weigh(head, suggests, SUGGESTS * IN_TITLE) +
      weigh(intro, names, NAMED) +
      weigh(intro, suggests, SUGGESTS);
    return {
      subject,
      score: score > 0 && own.some((t) => themes.includes(t)) ? score + THEME : score,
    };
  })
    .filter(({ score }) => score >= ENOUGH)
    .sort((a, b) => b.score - a.score);
}

/** What a reviewer should know about the cover before the article is merged. */
export function coverNote(title: string, summary: string): { sure: boolean; text: string } {
  const [first, second] = readSubjects(title, summary);
  if (!first) return { sure: false, text: "cover without a subject: abstract drawing" };
  const show = ({ subject, score }: Reading) => `${subject} (${score.toFixed(1)})`;
  const close = second !== undefined && second.score > first.score * 0.8;
  const sure = first.score >= NAMED && !close;
  const behind = second ? `, behind it ${show(second)}` : "";
  const doubt = close ? ": two subjects almost equal" : ": only a hint, no word names it";
  return { sure, text: `cover subject ${show(first)}${behind}${sure ? "" : doubt}` };
}

/** The subject of the cover, and the second one, which draws what lies behind. */
export function coverSubjects(
  title: string,
  summary = "",
  themes: readonly Theme[] = [],
): { subject: CoverSubject; behind: CoverSubject | null } {
  const [first, second] = readSubjects(title, summary, themes);
  return { subject: first?.subject ?? "threads", behind: second?.subject ?? null };
}
