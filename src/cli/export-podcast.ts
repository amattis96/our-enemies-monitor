import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readDataFiles } from "../pipeline/load.ts";
import { validateDataFiles } from "../pipeline/validate.ts";
import { loadPublishedArticles } from "../site/articles.ts";
import { podcastFiles } from "../site/podcast.ts";

// Usage: pnpm export:podcast [output-dir]
const out = path.resolve(process.argv[2] ?? "podcast-export");
const { dataset, issues } = validateDataFiles(readDataFiles());
if (issues.some((i) => i.severity === "error")) {
  throw new Error("Invalid data, run pnpm validate");
}
mkdirSync(out, { recursive: true });
for (const file of podcastFiles(loadPublishedArticles(dataset))) {
  writeFileSync(path.join(out, file.name), file.text);
  console.log(`${path.join(out, file.name)}: ${file.count} article(s)`);
}
