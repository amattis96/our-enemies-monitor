import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ArticleFrontMatterEn, ArticleFrontMatterIt, isPolicyId } from "../model/index.ts";
import {
  ARTICLES_DIR,
  articleHashes,
  readArticleFiles,
  splitFrontMatter,
  validateArticleFiles,
} from "../pipeline/articles.ts";
import { readDataFiles } from "../pipeline/load.ts";
import { podcastTextHash } from "../pipeline/podcasts.ts";
import { dossierFingerprint } from "../pipeline/policy-dossier.ts";
import { updateTranslationYaml } from "../pipeline/translation-yaml.ts";
import { validateDataFiles } from "../pipeline/validate.ts";

const args = process.argv.slice(2);
const write = args.includes("--write");
const ids = args.filter((arg) => arg !== "--write");
if (args.some((arg) => arg.startsWith("--") && arg !== "--write") || (write && !ids.length))
  throw new Error("usage: articles:hash [--write ID ...] [ID ...]");
const available = readdirSync(ARTICLES_DIR)
  .filter((n) => n.endsWith(".en.md"))
  .map((n) => n.slice(0, -6))
  .sort();
const selected = ids.length ? [...new Set(ids)] : available;
const plan: { file: string; text: string }[] = [];
for (const id of selected) {
  if (!available.includes(id)) throw new Error(`${id}: article not found`);
  const it = splitFrontMatter(readFileSync(path.join(ARTICLES_DIR, `${id}.it.md`), "utf8"));
  const file = path.join(ARTICLES_DIR, `${id}.en.md`);
  const original = readFileSync(file, "utf8");
  const en = splitFrontMatter(original);
  const italian = ArticleFrontMatterIt.parse(it?.data);
  const english = ArticleFrontMatterEn.parse(en?.data);
  if (!it || !en) throw new Error(`${id}: invalid front matter`);
  const { source_hash: source, target_hash: target } = articleHashes(
    { ...italian, body: it.body },
    { ...english, body: en.body },
  );
  const stale =
    source !== english.translation.source_hash || target !== english.translation.target_hash;
  if (write && stale && english.translation.status === "reviewed")
    throw new Error(`${id}: stale reviewed translation requires human review`);
  if (write && stale) {
    const text = updateTranslationYaml(original, { source_hash: source, target_hash: target });
    ArticleFrontMatterEn.parse(splitFrontMatter(text)?.data);
    plan.push({ file, text });
  }
  console.log(`${id} source_hash=${source} target_hash=${target}${stale ? " (stale)" : ""}`);
}
for (const item of plan) writeFileSync(item.file, item.text);

// Printed only: whoever verifies a dossier copies it into policy.verification.
// The podcast line is for `source_text` of an episode made from this very text.
const shown = selected.filter((id) => isPolicyId(id) || ids.length > 0);
if (shown.length > 0) {
  const { dataset } = validateDataFiles(readDataFiles());
  const { articles } = validateArticleFiles(
    readArticleFiles().filter((f) => shown.some((id) => f.path.includes(id))),
    dataset,
  );
  for (const article of articles) {
    if (isPolicyId(article.id))
      console.log(`${article.id} fingerprint=${dossierFingerprint(article)}`);
    if (ids.length > 0)
      console.log(
        `${article.id} podcast_text it=${podcastTextHash(article, "it")} en=${podcastTextHash(article, "en")}`,
      );
  }
}
