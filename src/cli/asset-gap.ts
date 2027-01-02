import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { type AssetRow, articleReason, assetRow } from "../audit/asset-gap.ts";
import { readInvestigationUpdates, UPDATES_DIR } from "../editorial/investigation-updates.ts";
import { COLLECTION_NAMES } from "../model/index.ts";
import { readArticleFiles, validateArticleFiles } from "../pipeline/articles.ts";
import { REPO_ROOT } from "../pipeline/paths.ts";
import { loadPublishedArticles, withheldReasons } from "../site/articles.ts";
import { publicationReport } from "../site/publication.ts";
import { loadReadModel } from "../site/read-model.ts";

// Read-only count of the records between the archive and the public site.
//
//   pnpm audit:assets [--export <folder or https address of data/v1>]
//
// Without --export nothing is said about publication: a record the gate lets
// through is publishable, not published. Branches are the refs already fetched.

const { values } = parseArgs({ options: { export: { type: "string" } } });
const git = (...args: string[]) =>
  execFileSync("git", ["-C", REPO_ROOT, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });

async function readExport(name: string): Promise<unknown> {
  const base = values.export;
  if (!base) return null;
  if (!/^https:\/\//.test(base)) {
    const file = path.join(base, name);
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  }
  const answer = await fetch(`${base.replace(/\/$/, "")}/${name}`, {
    signal: AbortSignal.timeout(20_000),
  });
  if (answer.status === 404) return null;
  if (!answer.ok) throw new Error(`${name}: HTTP ${answer.status}`);
  return answer.json();
}
const idsIn = (list: unknown): string[] | null =>
  Array.isArray(list) ? list.map((r: { id: string }) => r.id) : null;

/** Record IDs by folder on every fetched branch, from the file names. */
function branchIds(): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  const refs = git("for-each-ref", "--format=%(objectname)", "refs/remotes/origin");
  for (const commit of new Set(refs.split("\n").filter(Boolean)))
    for (const file of git(
      "ls-tree",
      "-r",
      "--name-only",
      commit,
      "--",
      "data",
      "content/articles",
      UPDATES_DIR,
    ).split("\n")) {
      const name = path.posix.basename(file).replace(/(\.(it|en))?\.(json|md)$/, "");
      if (!/^[A-Z]/.test(name) || name === "README") continue;
      const folder = path.posix.dirname(file);
      found.set(folder, (found.get(folder) ?? new Set()).add(name));
    }
  return found;
}

const { dataset } = loadReadModel();
const report = publicationReport(dataset);
const reasons = new Map(report.withheld.map((w) => [w.id, w.reasons]));
const branches = branchIds();
const onBranches = (folder: string) => [...(branches.get(folder) ?? [])];

const rows: Record<string, AssetRow> = {};
for (const name of COLLECTION_NAMES)
  rows[name] = assetRow({
    canonical: dataset[name].map((r) => r.id),
    publishable: report.dataset[name].map((r) => r.id),
    reasons,
    branches: onBranches(`data/${name}`),
    exported: idsIn(await readExport(`${name}.json`)),
  });

// Demo fixtures are not articles.
const articles = validateArticleFiles(readArticleFiles(), dataset).articles.filter(
  (a) => !a.fixture,
);
const index = (await readExport("articles.json")) as { articles?: unknown } | null;
rows.articles = assetRow({
  canonical: articles.map((a) => a.id),
  publishable: loadPublishedArticles(dataset).flatMap((a) => (a.fixture ? [] : [a.id])),
  reasons: new Map(
    articles.map((a) => [
      a.id,
      withheldReasons(a, report.dataset, report.hidden_persons).map(articleReason),
    ]),
  ),
  branches: onBranches("content/articles").filter((id) => !id.startsWith("ART-DEMO")),
  exported: idsIn(index?.articles),
});

// A candidate waits for its second provider; a verified one waits for the route to open.
const updates = readInvestigationUpdates();
rows.investigation_updates = assetRow({
  canonical: updates.map((u) => u.id),
  publishable: report.investigation_updates.map((u) => u.id),
  reasons: new Map(
    updates.map((u) => [
      u.id,
      [u.state === "candidate" ? "needs_review" : "ai_release_unavailable"],
    ]),
  ),
  branches: onBranches(UPDATES_DIR),
  exported: null,
});

const manifest = (await readExport("manifest.json")) as { commit?: string } | null;
console.log(
  JSON.stringify(
    {
      commit: git("rev-parse", "HEAD").trim(),
      uncommitted_changes: git("status", "--porcelain").trim() !== "",
      evaluated_on: report.evaluated_on,
      export: values.export ? { read_from: values.export, commit: manifest?.commit ?? null } : null,
      rows,
    },
    null,
    2,
  ),
);
