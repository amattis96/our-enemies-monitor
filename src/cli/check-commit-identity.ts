import { git, mergeBase } from "../pipeline/changes.ts";
import { IDENTITY_FORMAT, identityProblems } from "../pipeline/commit-identity.ts";
import { REPO_ROOT } from "../pipeline/paths.ts";

// pnpm check:commit-identity [--base origin/main]
//
// Commits added since the merge base: the maintainer's name must come with a
// GitHub noreply address. The output names commits, never addresses.
const args = process.argv.slice(2);
const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : "origin/main";
const range = `${mergeBase(REPO_ROOT, base ?? "origin/main")}..HEAD`;
const problems = identityProblems(git(REPO_ROOT, "log", `--format=${IDENTITY_FORMAT}`, range));
for (const problem of problems) console.error(`error  ${problem}`);
console.log(`Commit identity: ${problems.length} error(s)`);
if (problems.length > 0) process.exitCode = 1;
