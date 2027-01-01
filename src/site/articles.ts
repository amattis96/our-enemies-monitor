import { micromark } from "micromark";
import { gfm, gfmHtml } from "micromark-extension-gfm";
import type {
  Article,
  ArticleReference,
  Dataset,
  Entity,
  Language,
  Policy,
} from "../model/index.ts";
import { hiddenPersons, namesAny } from "../persons/gate.ts";
import { aiArticleVerified } from "../pipeline/article-verification.ts";
import { type ArticleFile, readArticleFiles, validateArticleFiles } from "../pipeline/articles.ts";
import { type Figure, figureRows, replaceFigures } from "../pipeline/figures.ts";
import { dossierProblems, verificationMethod } from "../pipeline/policy-dossier.ts";
import { localizedTexts } from "../pipeline/translations.ts";
import type { Issue } from "../pipeline/validate.ts";
import { toCsv } from "./csv.ts";
import { escapeHtml, figureHtml, figureMarkdown, figureWords } from "./figures.ts";
import {
  articleKind,
  CONTRIBUTION_ROLE_LABELS,
  formatPartialDate,
  formatPredicate,
  modelLabel,
  POLICY_VERDICT_LABELS,
  REVIEW_STATUS_LABELS,
  releaseActors,
  VERIFICATION_METHOD_LABELS,
  verificationActors,
} from "./format.ts";
import { pick, textOf } from "./i18n.ts";
import { publishedDataset } from "./publication.ts";
import type { ReadModel } from "./read-model.ts";

/**
 * Public rules for editorial articles (M6). An article is published when
 * human reviewed OR AI-verified with a traceable C handoff note, and every record or source it links is public,
 * so an article can never surface a withheld record. Demo fixtures are the
 * one exception to the review rule: they are shown with a test banner, and
 * they may link only public records (a validation error otherwise).
 */

const LINK_COLLECTIONS = ["events", "entities", "relationships", "hypotheses"] as const;

/** Reasons an article is withheld from the public site; empty = published. */
export function withheldReasons(
  article: Article,
  published: Dataset,
  hidden: readonly Entity[] = [],
): string[] {
  const reasons: string[] = [];
  // Title, summary, body and the whole policy block: all of them are on the page.
  const texts = localizedTexts(article).flatMap((t) => [t.it, t.en ?? ""]);
  if (namesAny(hidden)(texts.join("\n"))) reasons.push("names a person who is not public");
  if (!article.fixture && !["reviewed", "ai_verified"].includes(article.review.status)) {
    reasons.push(`review status ${article.review.status}`);
  }
  if (article.policy) {
    const problems = dossierProblems(article, published.sources);
    if (problems.length > 0) reasons.push(`dossier: ${problems.join(", ")}`);
  } else if (
    article.review.status === "ai_verified" &&
    !aiArticleVerified(article, published.sources)
  ) {
    reasons.push("missing structured AI verification provenance");
  }
  for (const collection of LINK_COLLECTIONS) {
    const ids = new Set(published[collection].map((record) => record.id));
    for (const id of article.links[collection]) {
      if (!ids.has(id)) reasons.push(`links.${collection}: ${id} is withheld from the public site`);
    }
  }
  const sources = new Set(published.sources.map((source) => source.id));
  for (const reference of article.references) {
    if ("source" in reference && !sources.has(reference.source)) {
      reasons.push(`references: ${reference.source} is withheld from the public site`);
    }
  }
  return reasons;
}

/** Errors of the publication rules: a fixture must be publishable as it stands. */
export function publicationIssues(articles: Article[], published: Dataset): Issue[] {
  return articles.flatMap((article) =>
    article.fixture
      ? withheldReasons(article, published).map((reason) => ({
          severity: "error" as const,
          file: `content/articles/${article.id}.it.md`,
          message: `fixture links a withheld record (${reason})`,
        }))
      : [],
  );
}

/** Newest first, then by ID. */
export function compareArticles(a: Article, b: Article): number {
  return b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
}

const CODE = "`?(?:WEB-EXT-\\d+|EXT-\\d+|TL-\\d+|G-\\d+|H\\d{2,})`?";
const CODES_ASIDE = new RegExp(`\\s*\\(${CODE}(?:(?:, | e | and |/)${CODE})*\\)`, "g");

/**
 * An introduction is shown as plain text on cards, link previews and feeds:
 * record codes in brackets and Markdown marks are noise there. The archived
 * text and its hashes stay as they are.
 */
export function plainSummary(text: string): string {
  return text
    .replace(CODES_ASIDE, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*?([^*]+)\*\*?/g, "$1");
}

export function publishedArticles(
  articles: Article[],
  published: Dataset,
  hidden: readonly Entity[] = [],
): Article[] {
  return articles
    .filter((article) => withheldReasons(article, published, hidden).length === 0)
    .map((article) => ({
      ...article,
      summary: {
        it: plainSummary(article.summary.it),
        ...(article.summary.en !== undefined && { en: plainSummary(article.summary.en) }),
      },
    }))
    .sort(compareArticles);
}

/**
 * Validate the article files against the canonical dataset and return the
 * public articles. Throws on any error so an invalid article never builds.
 */
export function loadPublishedArticles(
  dataset: Dataset,
  files: ArticleFile[] = readArticleFiles(),
): Article[] {
  const published = publishedDataset(dataset);
  const { articles, issues } = validateArticleFiles(files, dataset);
  const errors = [...issues, ...publicationIssues(articles, published)].filter(
    (issue) => issue.severity === "error",
  );
  if (errors.length > 0) {
    const details = errors.slice(0, 10).map((e) => `${e.file}: ${e.message}`);
    throw new Error(`Invalid articles, run pnpm validate:articles:\n${details.join("\n")}`);
  }
  return publishedArticles(articles, published, hiddenPersons(dataset, published));
}

/** Record ID → public articles that link it (events, entities, relationships, hypotheses). */
export function articleBacklinks(articles: Article[]): Map<string, Article[]> {
  const map = new Map<string, Article[]>();
  for (const article of articles) {
    for (const collection of LINK_COLLECTIONS) {
      for (const id of article.links[collection]) map.set(id, [...(map.get(id) ?? []), article]);
    }
  }
  return map;
}

/** Languages with a complete text (Italian always; English when translated). */
export function articleLanguages(article: Article): Language[] {
  return article.body.en === undefined ? ["it"] : ["it", "en"];
}

/**
 * Markdown → HTML. micromark is safe by default: raw HTML is escaped and
 * dangerous URL schemes are dropped, so article text cannot inject markup.
 */
export function renderArticleHtml(markdown: string): string {
  return micromark(markdown, { extensions: [gfm()], htmlExtensions: [gfmHtml()] });
}

/**
 * `[R3]` as a link to the third reference of the page. For HTML that is already escaped.
 * The first code of a group never starts a line: it stays with the word it supports.
 */
export const linkCitations = (html: string) =>
  html
    .replace(/(?<=[^\s\]])\s(?=\[R[1-9]\d?\])/g, "\u00a0")
    .replace(/\[R([1-9]\d?)\]/g, '<a class="cite" href="#ref-$1">R$1</a>');

/** Path of the CSV of a figure, without the site base. */
export const figureCsvPath = (id: string, index: number, lang: Language) =>
  `articles/${id}-figure-${index + 1}.${lang}.csv`;

export type ArticleSection = { id: string; title: string };

export type RenderedDossier = {
  /** First section, the answer in short: shown before the verdicts. Empty with one section only. */
  lead: string;
  html: string;
  sections: ArticleSection[];
  /** Minutes to read what is open, and what the closed details add. */
  minutes: number;
  detailMinutes: number;
};

const plainText = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(
      /&(amp|lt|gt|quot);/g,
      (_e, n) => ({ amp: "&", lt: "<", gt: ">", quot: '"' })[n as "amp"],
    );
const wordsIn = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
const minutesOf = (words: number) => Math.round(words / 220);

/** A cell with more text than this is prose: three such columns do not fit a phone. */
const LONG_CELL = 48;

/**
 * Tables scroll on their own and may leave the text column. A table of prose with
 * three or more columns becomes a list of cards on a phone, each value under its heading.
 */
function dossierTable(table: string): string {
  const cells = (row: string) =>
    [...row.matchAll(/<t[hd]([^>]*)>([\s\S]*?)<\/t[hd]>/g)].map(
      ([, attributes = "", html = ""]) => ({ attributes, html }),
    );
  const [head = "", ...rows] = table.match(/<tr>[\s\S]*?<\/tr>/g) ?? [];
  const names = cells(head).map((cell) => plainText(cell.html));
  // A long name in the first column wraps: only the values decide.
  const long = rows.some((row) =>
    cells(row)
      .slice(1)
      .some((c) => plainText(c.html).length > LONG_CELL),
  );
  if (names.length < 3 || !long) return `<div class="table-wrap card dossier-table">${table}</div>`;
  const body = rows
    .map((row) => {
      const [first, ...rest] = cells(row);
      const others = rest.map(
        (cell, i) =>
          `<td${cell.attributes} data-label="${escapeHtml(names[i + 1] ?? "")}">${cell.html}</td>`,
      );
      return `<tr><th scope="row">${first?.html ?? ""}</th>${others.join("")}</tr>`;
    })
    .join("");
  return `<div class="table-wrap card dossier-table"><table class="stack"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

/**
 * Body of a policy dossier: figures drawn, citations linked, sections with an anchor.
 * A `####` heading opens a detail that stays closed until the next heading, so the
 * open text is what a decision maker needs and nothing is lost.
 */
export function renderDossier(
  markdown: string,
  lang: Language,
  csvHref: (index: number) => string,
): RenderedDossier {
  const figures: string[] = [];
  const text = replaceFigures(markdown, (figure, i) => {
    figures.push(figureHtml(figure, i, lang, csvHref(i)));
    return `\n\nOEMFIGURE${i}\n\n`;
  });
  const sections: ArticleSection[] = [];
  let details = 0;
  let detailWords = 0;
  let words = 0;
  let nested = false;
  const chunks = renderArticleHtml(text)
    .split(/^(?=<h[2-4]>)/m)
    .map((chunk) => {
      const [, level, title = "", rest = ""] =
        /^<h([2-4])>(.*?)<\/h\1>([\s\S]*)$/.exec(chunk) ?? [];
      const count = wordsIn(chunk);
      if (level === "4") {
        detailWords += count;
        // The heading keeps its place in the outline: one step below the one above it.
        const h = nested ? "h4" : "h3";
        return `<details class="detail card" id="detail-${++details}"><summary><${h}>${title}</${h}></summary><div class="detail-body">${rest}</div></details>\n`;
      }
      words += count;
      nested = level === "3";
      if (level !== "2") return chunk;
      const id = `section-${sections.length + 1}`;
      // Shown through a template, which escapes it again.
      sections.push({ id, title: plainText(title) });
      return `<h2 id="${id}">${title}</h2>${rest}`;
    });
  const finish = (html: string) =>
    linkCitations(
      html
        .replace(/<table>[\s\S]*?<\/table>/g, dossierTable)
        .replace(/<p>OEMFIGURE(\d+)<\/p>/g, (_, i) => figures[Number(i)] ?? ""),
    );
  const second = chunks.findIndex((chunk) => chunk.startsWith('<h2 id="section-2"'));
  const split = Math.max(0, second);
  return {
    lead: finish(chunks.slice(0, split).join("")),
    html: finish(chunks.slice(split).join("")),
    sections,
    minutes: Math.max(1, minutesOf(words)),
    detailMinutes: details > 0 ? Math.max(1, minutesOf(detailWords)) : 0,
  };
}

/** Data of one figure as CSV. */
export function figureCsv(figure: Figure, lang: Language): string {
  const [head = [], ...rows] = figureRows(figure, figureWords(lang));
  const columns = head.map((name, k) => ({
    name: String(name ?? ""),
    value: (row: (string | number | null)[]) => row[k],
  }));
  return toCsv(columns, rows);
}

// ---------------------------------------------------------------------------
// Markdown export: one self-contained file per article and language

/** Absolute URL of a site page (`path` without base, e.g. `events/TL-0001/`). */
export type PageUrl = (path: string, lang: Language) => string;

export type LinkedRecord = {
  collection: (typeof LINK_COLLECTIONS)[number];
  id: string;
  label: string;
  path: string;
};

/** Linked records with labels and page paths, in a stable order. */
export function linkedRecords(article: Article, model: ReadModel, lang: Language): LinkedRecord[] {
  const { links } = article;
  return [
    ...links.events.map((id) => ({
      collection: "events" as const,
      id,
      label: model.nodeLabel(id, lang),
      path: `events/${id}/`,
    })),
    ...links.entities.map((id) => ({
      collection: "entities" as const,
      id,
      label: model.nodeLabel(id, lang),
      path: `entities/${id}/`,
    })),
    ...links.relationships.flatMap((id) => {
      const relation = model.dataset.relationships.find((r) => r.id === id);
      if (!relation) return [];
      return [
        {
          collection: "relationships" as const,
          id,
          label: `${model.nodeLabel(relation.subject, lang)} — ${formatPredicate(relation.predicate)} — ${model.nodeLabel(relation.object, lang)}${relation.review.status === "ai_verified" ? ` · ${REVIEW_STATUS_LABELS.ai_verified[lang]}` : ""}`,
          path: `entities/${model.nodeKind(relation.subject) === "event" ? relation.object : relation.subject}/`,
        },
      ];
    }),
    ...links.hypotheses.flatMap((id) => {
      const hypothesis = model.hypothesis(id);
      return hypothesis
        ? [
            {
              collection: "hypotheses" as const,
              id,
              label: textOf(hypothesis.question, lang),
              path: `hypotheses/${id}/`,
            },
          ]
        : [];
    }),
  ];
}

/** One address for the same document: scheme, www, page anchor and final slash do not count. */
const documentKey = (url: string) =>
  url
    .replace(/^https?:\/\/(?:www\.)?/, "")
    .replace(/#.*$/, "")
    .replace(/\/$/, "");

/**
 * Public records that cite a document of the article and are not linked by it.
 * A shared document is a fact about sources, not a relationship between facts.
 */
export function sharedDocumentRecords(
  article: Article,
  model: ReadModel,
  lang: Language,
): LinkedRecord[] {
  const documents = new Set(
    article.references.flatMap((r) => ("url" in r ? [documentKey(r.url)] : [])),
  );
  const cites = (url: string | null | undefined) => !!url && documents.has(documentKey(url));
  const sources = new Set(model.dataset.sources.filter((s) => s.urls.some(cites)).map((s) => s.id));
  const found = (
    records: readonly { id: string; sources: string[]; [url: string]: unknown }[],
    key: "url" | "primary_url" | null,
    own: readonly string[],
  ) =>
    records
      .filter((r) => !own.includes(r.id))
      .filter(
        (r) => r.sources.some((id) => sources.has(id)) || (key && cites(r[key] as string | null)),
      )
      .map((r) => r.id);
  const { events, relationships, hypotheses } = model.dataset;
  const links = {
    events: found(events, "url", article.links.events),
    entities: [],
    relationships: found(relationships, "primary_url", article.links.relationships),
    hypotheses: found(hypotheses, null, article.links.hypotheses),
  };
  return linkedRecords({ ...article, links }, model, lang);
}

/** One line of the reference list, as Markdown. */
export function referenceMarkdown(
  reference: ArticleReference,
  model: ReadModel,
  lang: Language,
  url: PageUrl,
): string {
  if ("source" in reference) {
    const source = model.source(reference.source);
    const title = source ? textOf(source.title, lang) : reference.source;
    const note = reference.note ? ` — ${reference.note}` : "";
    return `[${reference.source}] ${title}. ${url(`sources/${reference.source}/`, lang)}${note}`;
  }
  const parts = [
    reference.title,
    reference.publisher,
    reference.published,
    reference.url,
    `${STRINGS[lang].accessed} ${reference.accessed}`,
  ].filter((part) => part !== null);
  return parts.join(". ");
}

const STRINGS = {
  it: {
    fixture:
      "DEMO / TEST — Contenuto di prova generato per verificare la sezione articoli. Non è un'analisi reale e non aggiunge fatti alla base di conoscenza.",
    review: "Bozza in attesa di revisione editoriale.",
    ai_verified:
      "Indagine prodotta o verificata con sistemi di IA: controllo editoriale automatizzato C/D, non approvazione umana. Le attribuzioni e le accuse restano circoscritte alle fonti citate; eventuali correzioni sono tracciate nel repository.",
    ai_two_providers:
      "Indagine verificata da sistemi di IA di due fornitori diversi, senza approvazione umana. Le attribuzioni e le accuse restano circoscritte alle fonti citate; eventuali correzioni sono tracciate nel repository.",
    machine: "Traduzione automatica dall'italiano, non ancora rivista.",
    references: "Riferimenti",
    linked: "Record collegati",
    accessed: "consultato il",
    collections: {
      events: "Evento",
      entities: "Entità",
      relationships: "Relazione",
      hypotheses: "Ipotesi (non accertata)",
    },
  },
  en: {
    fixture:
      "DEMO / TEST — Test content generated to exercise the articles section. It is not a real analysis and adds no facts to the knowledge base.",
    review: "Draft awaiting editorial review.",
    ai_verified:
      "Investigation produced or verified using AI systems: automated editorial checks by C/D, not human editorial approval. Attributions and allegations remain limited to cited sources; corrections are tracked in the repository.",
    ai_two_providers:
      "Investigation verified by AI systems of two different providers, without human approval. Attributions and allegations remain limited to cited sources; corrections are tracked in the repository.",
    machine: "Machine translation from Italian, not yet reviewed.",
    references: "References",
    linked: "Linked records",
    accessed: "accessed",
    collections: {
      events: "Event",
      entities: "Entity",
      relationships: "Relationship",
      hypotheses: "Hypothesis (not established)",
    },
  },
} as const;

/** The notice of a published dossier: what the second reading was and who did it. */
export function policyNotice(article: Article, lang: Language): string {
  const method = verificationMethod(article);
  const verification = article.policy?.verification;
  if (!method || !verification) return "";
  // Text added by a reviewer is said at once, with the model that checked it.
  const added = (article.policy?.contributors ?? []).some((c) => c.role === "added")
    ? ` ${POLICY_TEXT[lang].added}`
    : "";
  return `${VERIFICATION_METHOD_LABELS[method][lang]}. ${verificationActors(verification)[lang]}${added} ${POLICY_TEXT[lang].notHuman}`;
}

type Contribution = NonNullable<NonNullable<Article["policy"]>["contributors"]>[number];

/** One line per contribution: what was done and, for added text, who checked it. */
export function contributionText(c: Contribution, lang: Language) {
  const t = POLICY_TEXT[lang];
  return {
    model: modelLabel(c.model),
    role: CONTRIBUTION_ROLE_LABELS[c.role][lang],
    check:
      c.role !== "added"
        ? null
        : c.checked_by
          ? `${t.checkedBy} ${modelLabel(c.checked_by)}`
          : t.unchecked,
  };
}

/** When the figures should be checked again, as one sentence. */
export function recheckText(policy: Policy, lang: Language): string | null {
  const { recheck } = policy;
  if (!recheck) return null;
  const t = POLICY_TEXT[lang];
  const event = textOf(recheck.event, lang);
  return recheck.date
    ? `${t.recheckAfter} ${formatPartialDate(recheck.date, lang)}: ${event}`
    : `${t.recheckWhen}: ${event}`;
}

export const POLICY_TEXT = {
  it: {
    notHuman: "Nessuna persona ha approvato il testo.",
    summary: "Verdetti in sintesi",
    goal: "Obiettivo",
    alternative: "Alternativa",
    objection: "Obiezione più forte",
    evidence: "Fonti",
    mandate: "Come è nato questo dossier",
    request: "La richiesta, così come è stata fatta",
    question: "La domanda",
    refutation: "Che cosa avrebbe smentito la tesi",
    foreign: "Chi ci guadagna fuori",
    limits: "Limiti della verifica",
    basis: "Che cosa è stato controllato",
    how: "Come è stato verificato",
    updated: "aggiornato il",
    howTo: "Il metodo dei dossier",
    toc: "Indice",
    minutes: "min di lettura",
    reason: "Perché",
    effects: "Effetto per effetto",
    details: "min di approfondimenti da aprire",
    openAll: "Apri tutti gli approfondimenti",
    closeAll: "Chiudi gli approfondimenti",
    contributors: "Chi ha fatto che cosa",
    checkedBy: "Controllato da",
    unchecked: "Non ancora controllato da un altro modello",
    added: "Alcune parti sono state aggiunte in revisione e controllate da un altro modello.",
    recheck: "Quando ricontrollare le cifre",
    recheckAfter: "Dopo il",
    recheckWhen: "In attesa di",
  },
  en: {
    notHuman: "No person has approved the text.",
    summary: "Verdicts at a glance",
    goal: "Goal",
    alternative: "Alternative",
    objection: "Strongest objection",
    evidence: "Sources",
    mandate: "How this dossier was made",
    request: "The request, as it was made",
    question: "The question",
    refutation: "What would have disproved the thesis",
    foreign: "Who gains abroad",
    limits: "Limits of the verification",
    basis: "What was checked",
    how: "How it was verified",
    updated: "updated",
    howTo: "The method of the dossiers",
    toc: "Contents",
    minutes: "min read",
    reason: "Why",
    effects: "Effect by effect",
    details: "min of details to open",
    openAll: "Open all details",
    closeAll: "Close the details",
    contributors: "Who did what",
    checkedBy: "Checked by",
    unchecked: "Not yet checked by another model",
    added: "Some parts were added in review and checked by another model.",
    recheck: "When to check the figures again",
    recheckAfter: "After",
    recheckWhen: "Waiting for",
  },
} as const;

function policySections(policy: NonNullable<Article["policy"]>, lang: Language): string[] {
  const t = POLICY_TEXT[lang];
  return [
    `## ${t.summary}\n\n${policy.measures
      .map((m) =>
        [
          `- **${POLICY_VERDICT_LABELS[m.verdict][lang]}: ${textOf(m.measure, lang)}**`,
          `${t.goal}: ${textOf(m.goal, lang)}${m.goal_source ? ` ${m.goal_source.map((code) => `[${code}]`).join(" ")}` : ""}`,
          textOf(m.reason, lang),
          ...(m.effects ?? []).map(
            (e) =>
              `- ${textOf(e.effect, lang)}: ${POLICY_VERDICT_LABELS[e.verdict][lang]}. ${textOf(e.reason, lang)} ${e.evidence.map((code) => `[${code}]`).join(" ")}`,
          ),
          `${t.objection}: ${textOf(m.objection, lang)}`,
          ...(m.alternative ? [`${t.alternative}: ${textOf(m.alternative, lang)}`] : []),
          `${t.evidence}: ${m.evidence.map((code) => `[${code}]`).join(" ")}`,
        ].join("\n  "),
      )
      .join("\n")}`,
    `## ${t.mandate}\n\n${t.request}: ${textOf(policy.request, lang)}\n\n${t.question}: ${textOf(policy.question, lang)}\n\n${t.refutation}:\n\n${policy.refutation.map((r) => `- ${textOf(r, lang)}`).join("\n")}`,
    ...(policy.contributors
      ? [
          `## ${t.contributors}\n\n${policy.contributors
            .map((c) => {
              const { model, role, check } = contributionText(c, lang);
              return `- ${model}. ${role}: ${textOf(c.part, lang)}.${check ? ` ${check}.` : ""}`;
            })
            .join("\n")}`,
        ]
      : []),
    ...(policy.recheck ? [`## ${t.recheck}\n\n${recheckText(policy, lang)}`] : []),
    ...(policy.foreign_gain ? [`## ${t.foreign}\n\n${textOf(policy.foreign_gain, lang)}`] : []),
  ];
}

/**
 * Standalone Markdown of an article in one language: front matter, notices,
 * body, references and linked records with absolute URLs. Language must be
 * one of `articleLanguages(article)`.
 */
export function articleMarkdown(
  article: Article,
  lang: Language,
  model: ReadModel,
  url: PageUrl,
): string {
  const t = STRINGS[lang];
  const text = (value: Article["title"]) => {
    const chosen = pick(value, lang);
    if (chosen.fallback) throw new Error(`${article.id} has no ${lang} text`);
    return chosen.value;
  };
  const translation = lang === "it" ? null : article.review.translations?.[lang];
  const frontMatter = [
    `id: ${article.id}`,
    `lang: ${lang}`,
    `title: ${JSON.stringify(text(article.title))}`,
    `kind: ${articleKind(article)}`,
    `date: ${article.date}`,
    `updated: ${article.updated ?? "null"}`,
    `fixture: ${article.fixture}`,
    `review_status: ${article.review.status}`,
    ...(translation ? [`translation_status: ${translation.status}`] : []),
    `canonical_url: ${url(`articles/${article.id}/`, lang)}`,
  ];
  const actors = releaseActors(article);
  const notices = [
    article.fixture ? t.fixture : null,
    article.review.status === "ai_verified"
      ? article.policy
        ? policyNotice(article, lang)
        : actors
          ? `${t.ai_two_providers} ${actors[lang]}`
          : t.ai_verified
      : article.review.status === "reviewed" || article.fixture
        ? null
        : t.review,
    translation?.status === "machine" ? t.machine : null,
  ].filter((notice) => notice !== null);
  const references = article.references.map(
    (reference, index) => `${index + 1}. ${referenceMarkdown(reference, model, lang, url)}`,
  );
  const linked = linkedRecords(article, model, lang).map(
    (record) =>
      `- ${t.collections[record.collection]} ${record.id}: ${record.label}. ${url(record.path, lang)}`,
  );
  const sections = [
    `---\n${frontMatter.join("\n")}\n---`,
    ...notices.map((notice) => `> **${notice}**`),
    `# ${text(article.title)}`,
    `*${text(article.summary)}*`,
    ...(article.policy ? policySections(article.policy, lang) : []),
    article.policy
      ? replaceFigures(text(article.body), (figure) => figureMarkdown(figure, lang))
      : text(article.body),
    `## ${t.references}\n\n${references.join("\n")}`,
    ...(linked.length > 0 ? [`## ${t.linked}\n\n${linked.join("\n")}`] : []),
  ];
  return `${sections.join("\n\n")}\n`;
}
