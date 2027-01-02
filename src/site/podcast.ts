import type { Article, Language } from "../model/index.ts";
import { replaceFigures } from "../pipeline/figures.ts";
import { articleLanguages, policySections } from "./articles.ts";
import { figureMarkdown } from "./figures.ts";
import { textOf } from "./i18n.ts";

/**
 * Podcast sources: the published articles merged into one Markdown file per
 * kind and language, to upload to a notebook tool. The input is the output of
 * the publication gate (`loadPublishedArticles`), never the raw files.
 */

const TEXT = {
  it: {
    inchieste: "Inchieste",
    dossier: "Dossier di politiche pubbliche",
    intro: (count: number, date: string) => `${count} articoli, il più recente del ${date}.`,
    brief: "In breve",
    ai_verified: "verificato da IA, non da una persona",
    reviewed: "rivisto da una persona",
    machine: "traduzione automatica",
  },
  en: {
    inchieste: "Investigations",
    dossier: "Public policy dossiers",
    intro: (count: number, date: string) => `${count} articles, the latest dated ${date}.`,
    brief: "In short",
    ai_verified: "AI verified, not checked by a person",
    reviewed: "reviewed by a person",
    machine: "machine translation",
  },
} as const;

const KINDS = [
  { name: "inchieste", file: "oem-inchieste", policy: false },
  { name: "dossier", file: "oem-politiche", policy: true },
] as const;

/** Move headings one level down, leaving fenced blocks alone. */
export function demoteHeadings(markdown: string): string {
  let fenced = false;
  return markdown
    .split("\n")
    .map((line) => {
      if (line.startsWith("```")) fenced = !fenced;
      return !fenced && /^#{1,5} /.test(line) ? `#${line}` : line;
    })
    .join("\n");
}

function section(article: Article, lang: Language): string {
  const t = TEXT[lang];
  const label = [
    article.id,
    article.date,
    article.review.status === "ai_verified" ? t.ai_verified : t.reviewed,
    ...(lang === "en" && article.review.translations?.en?.status === "machine" ? [t.machine] : []),
  ].join(" · ");
  const body = textOf(article.body, lang);
  const content = article.policy
    ? [
        ...policySections(article.policy, lang),
        replaceFigures(body, (figure) => figureMarkdown(figure, lang)),
      ].join("\n\n")
    : body;
  return [
    `## ${textOf(article.title, lang)}`,
    `*${label}*`,
    `**${t.brief}:** ${textOf(article.summary, lang)}`,
    demoteHeadings(content),
  ].join("\n\n");
}

/** One file per kind and language; demo fixtures never enter. */
export function podcastFiles(articles: Article[]): { name: string; text: string; count: number }[] {
  return (["it", "en"] as const).flatMap((lang) =>
    KINDS.map((kind) => {
      const chosen = articles
        .filter((a) => !a.fixture && Boolean(a.policy) === kind.policy)
        .filter((a) => articleLanguages(a).includes(lang))
        .sort((a, b) => a.id.localeCompare(b.id));
      const latest =
        chosen
          .map((a) => a.date)
          .sort()
          .at(-1) ?? "-";
      const t = TEXT[lang];
      const head = `# ${t[kind.name]}\n\nOur Enemies Monitor · ${t.intro(chosen.length, latest)}`;
      return {
        name: `${kind.file}.${lang}.md`,
        text: `${[head, ...chosen.map((a) => section(a, lang))].join("\n\n---\n\n")}\n`,
        count: chosen.length,
      };
    }),
  );
}
