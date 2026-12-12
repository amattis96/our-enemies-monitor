import { ArticleFrontMatterEn, ArticleFrontMatterIt, type Dataset } from "../model/index.ts";
import {
  type ArticleFile,
  articleSourceHash,
  articleTargetHash,
  splitFrontMatter,
  validateArticleFiles,
} from "../pipeline/articles.ts";
import { updateTranslationYaml } from "../pipeline/translation-yaml.ts";
import { digest } from "./contracts.ts";
import type { EditorialPorts } from "./delivery.ts";

type Artifact = Parameters<EditorialPorts["validatePair"]>[0];

// Data and the existing file inventory must be loaded from an exact, trusted
// checkout of the intended base. No arbitrary path or command is evaluated.
export function validateEditorialFiles(
  raw: Artifact,
  dataset: Dataset,
  existing: ArticleFile[],
  base: string,
) {
  if (raw.base !== base) throw new Error("VALIDATOR_BASE_MISMATCH");
  const byLang = (lang: string) =>
    raw.files.find((f) => f.path === `content/articles/${raw.articleId}.${lang}.md`);
  const it = byLang("it");
  const en = byLang("en");
  if (!it || !en || raw.files.length !== 2) throw new Error("PAIR_MISSING");
  if (existing.some(({ path }) => path === it.path || path === en.path))
    throw new Error("ARTICLE_ID_ALREADY_USED");
  const left = splitFrontMatter(it.content);
  const right = splitFrontMatter(en.content);
  if (!left || !right) throw new Error("FRONT_MATTER_MISSING");
  const italian = ArticleFrontMatterIt.parse(left.data);
  const english = ArticleFrontMatterEn.parse(right.data);
  if (
    italian.id !== raw.articleId ||
    english.id !== raw.articleId ||
    italian.review.status !== "needs_review" ||
    english.translation.status !== "machine"
  )
    throw new Error("EDITORIAL_STATUS_DENIED");
  const englishText = updateTranslationYaml(en.content, {
    source_hash: articleSourceHash({ ...italian, body: left.body }),
    target_hash: articleTargetHash({ ...english, body: right.body }),
  });
  const result = validateArticleFiles(
    [...existing, { path: it.path, text: it.content }, { path: en.path, text: englishText }],
    dataset,
  );
  if (
    result.issues.some((issue) => issue.severity === "error") ||
    !result.articles.some((article) => article.id === raw.articleId && !article.fixture)
  )
    throw new Error("EDITORIAL_VALIDATION_FAILED");
  return {
    ...raw,
    files: [
      { ...it, sha256: digest(it.content) },
      { ...en, content: englishText, sha256: digest(englishText) },
    ],
  };
}
