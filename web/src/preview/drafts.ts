import type { Article } from "../../../src/model/index.ts";
import { hiddenPersons } from "../../../src/persons/gate.ts";
import { readArticleFiles, validateArticleFiles } from "../../../src/pipeline/articles.ts";
import { withheldReasons } from "../../../src/site/articles.ts";
import { type ArticleCover, articleCovers } from "../../../src/site/cover-choice.ts";
import { publishedDataset } from "../../../src/site/publication.ts";
import { loadReadModel } from "../../../src/site/read-model.ts";
import { getArticles, getPublication } from "../lib/model.ts";

// Only the preview page imports this file (tested).

const idOf = (path: string) => /([^/]+)\.it\.md$/.exec(path)?.[1];

/** IDs of the articles on disk that the site does not publish, even if they have errors. */
export function draftIds(): string[] {
  const shown = new Set(getArticles().map((a) => a.id));
  return readArticleFiles().flatMap(({ path }) => {
    const id = idOf(path);
    return id && !shown.has(id) ? [id] : [];
  });
}

export type Draft = {
  article: Article | undefined;
  /** What keeps it off the site and what the validator says. */
  problems: string[];
};

/** Read from disk at every request, so that a reload shows the last edit. */
export function readDraft(id: string): Draft {
  const { dataset } = loadReadModel();
  const files = readArticleFiles().filter((f) => f.path.includes(`/${id}.`));
  const { articles, issues } = validateArticleFiles(files, dataset);
  const article = articles.find((a) => a.id === id);
  const published = publishedDataset(dataset);
  const reasons = article
    ? withheldReasons(article, published, hiddenPersons(dataset, published))
    : [];
  return { article, problems: [...new Set([...reasons, ...issues.map((i) => i.message)])] };
}

const covers = new Map<string, Promise<ArticleCover | undefined>>();

/** The cover it would take today; drawn again only when its title or summary changes. */
export function draftCover(article: Article): Promise<ArticleCover | undefined> {
  const key = JSON.stringify([article.id, article.date, article.title.it, article.summary.it]);
  const known = covers.get(key);
  if (known) return known;
  const cover = articleCovers([...getArticles(), article], getPublication().dataset.events).then(
    (all) => all.get(article.id),
  );
  covers.set(key, cover);
  return cover;
}
