import { hiddenPersons } from "../persons/gate.ts";
import { readArticleFiles, validateArticleFiles } from "../pipeline/articles.ts";
import { readDataFiles } from "../pipeline/load.ts";
import { readPodcastFiles, validatePodcastFiles } from "../pipeline/podcasts.ts";
import { validateDataFiles } from "../pipeline/validate.ts";
import { publicationIssues, withheldReasons } from "../site/articles.ts";
import { coverSubjects } from "../site/cover-subjects.ts";
import { publishedDataset } from "../site/publication.ts";

// Validate content/articles/ and content/podcasts/ against their schemas and
// the canonical data, then report which articles the publication gate withholds.
const { dataset } = validateDataFiles(readDataFiles());
const published = publishedDataset(dataset);
const hidden = hiddenPersons(dataset, published);
const { articles, issues } = validateArticleFiles(readArticleFiles(), dataset);
const { podcasts, issues: podcastIssues } = validatePodcastFiles(readPodcastFiles(), articles);
const all = [...issues, ...podcastIssues, ...publicationIssues(articles, published)];
const errors = all.filter((i) => i.severity === "error");

for (const issue of all)
  console.error(`${issue.severity.padEnd(8)} ${issue.file}: ${issue.message}`);
for (const article of articles) {
  const reasons = withheldReasons(article, published, hidden);
  const state = reasons.length === 0 ? "public " : "withheld";
  const kind = article.fixture ? " (fixture)" : "";
  console.log(
    `${state} ${article.id}${kind}${reasons.length > 0 ? `: ${reasons.join("; ")}` : ""}`,
  );
  // Not an error: the cover is still one of its own, only not about the topic.
  if (coverSubjects(article.title.it, article.summary.it).subject === "threads")
    console.log(`note     ${article.id}: no cover subject in the title or summary, abstract cover`);
}
console.log(
  `\n${articles.length} article(s), ${podcasts.length} podcast(s), ${errors.length} error(s), ${all.filter((i) => i.severity === "warning").length} warning(s)`,
);
process.exit(errors.length > 0 ? 1 : 0);
