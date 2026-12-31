import { micromark } from "micromark";
import { gfm, gfmHtml } from "micromark-extension-gfm";
import type { Article, ArticleReference, Dataset, Entity, Language } from "../model/index.ts";
import { hiddenPersons, namesAny } from "../persons/gate.ts";
import { aiArticleVerified } from "../pipeline/article-verification.ts";
import { type ArticleFile, readArticleFiles, validateArticleFiles } from "../pipeline/articles.ts";
import type { Issue } from "../pipeline/validate.ts";
import { formatPredicate, REVIEW_STATUS_LABELS, releaseActors } from "./format.ts";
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
  const texts = [article.title, article.summary, article.body].flatMap((t) => [t.it, t.en ?? ""]);
  if (namesAny(hidden)(texts.join("\n"))) reasons.push("names a person who is not public");
  if (!article.fixture && !["reviewed", "ai_verified"].includes(article.review.status)) {
    reasons.push(`review status ${article.review.status}`);
  }
  if (article.review.status === "ai_verified" && !aiArticleVerified(article, published.sources)) {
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
      ? actors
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
    text(article.body),
    `## ${t.references}\n\n${references.join("\n")}`,
    ...(linked.length > 0 ? [`## ${t.linked}\n\n${linked.join("\n")}`] : []),
  ];
  return `${sections.join("\n\n")}\n`;
}
