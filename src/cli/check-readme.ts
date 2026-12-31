import { readFileSync, writeFileSync } from "node:fs";
import { librariesBlock } from "../audit/libraries.ts";
import { checkReadme, countsAt, renderCounts, renderTasks, writeBlock } from "../audit/readme.ts";
import { readEngineManifest } from "../engine/manifest.ts";
import { git, mergeBase } from "../pipeline/changes.ts";
import { REPO_ROOT, repoPath } from "../pipeline/paths.ts";
import { readTaskCadences } from "../runs/cadences.ts";

// pnpm check:readme [--write [--base <ref>]]
//
// The generated blocks of README.md must match their registers: the record
// counts match data/ at the revision they state, the task table matches
// docs/automation/TASKS.md, the library table matches package.json.
// --write regenerates them, with the counts of the
// commit this branch shares with main (default base: origin/main).
const args = process.argv.slice(2);
const file = repoPath("README.md");
const labels = new Map(readEngineManifest().roles.map((role) => [role.id, role.label.en]));
const tasks = renderTasks(readTaskCadences(), labels);
const libraries = librariesBlock(REPO_ROOT);

if (args.includes("--write")) {
  const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : "origin/main";
  const revision = mergeBase(REPO_ROOT, base ?? "origin/main");
  const committed = git(REPO_ROOT, "log", "-1", "--format=%cI", revision).trim();
  const counts = renderCounts(revision, committed, countsAt(REPO_ROOT, revision));
  const text = writeBlock(readFileSync(file, "utf8"), "counts", counts, revision);
  writeFileSync(file, writeBlock(writeBlock(text, "tasks", tasks), "libraries", libraries));
}

const { errors, revision } = checkReadme(readFileSync(file, "utf8"), REPO_ROOT, tasks, libraries);
for (const error of errors) console.error(`error  README.md: ${error}`);
if (revision && errors.length === 0) {
  const later = git(REPO_ROOT, "rev-list", "--count", `${revision}..HEAD`, "--", "data/").trim();
  if (later !== "0") {
    console.log(`notice  README.md: ${later} later commit(s) changed data/; refresh with --write`);
  }
}
console.log(`README generated blocks: ${errors.length} error(s)`);
if (errors.length > 0) process.exitCode = 1;
