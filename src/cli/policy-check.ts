import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { isPolicyId } from "../model/index.ts";
import { repoPath } from "../pipeline/paths.ts";
import {
  absoluteClaims,
  dossierBlocks,
  type Language,
  languageDifferences,
  ledgerProblems,
  parseLedger,
  recheckScope,
} from "../pipeline/policy-ledger.ts";

// Read-only help for the author and the verifier of a policy dossier.
// The evidence register is a local file and never enters the repository.
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    ledger: { type: "string" },
    since: { type: "string" },
    verified: { type: "boolean", default: false },
  },
});
const [id = ""] = positionals;
if (!isPolicyId(id) || positionals.length !== 1 || (values.verified && !values.ledger))
  throw new Error(
    "usage: policy:check POL-NNNN [--ledger <register.yaml> [--verified]] [--since <commit>]",
  );

const name = (lang: Language) => `content/articles/${id}.${lang}.md`;
const now = (lang: Language) => readFileSync(repoPath(name(lang)), "utf8");
const list = (title: string, items: readonly string[]) => {
  console.log(`\n${title}: ${items.length}`);
  for (const item of items) console.log(`  ${item.length > 300 ? `${item.slice(0, 300)}…` : item}`);
};

const it = dossierBlocks(now("it"), "it");
const en = dossierBlocks(now("en"), "en");
const problems: string[] = [];
if (values.ledger) {
  const { rows, problems: unreadable } = parseLedger(readFileSync(values.ledger, "utf8"));
  problems.push(...unreadable, ...ledgerProblems(now("it"), rows, { verified: values.verified }));
  list("Register problems", problems);
}
list("Look again: the two languages differ", languageDifferences(it, en));
list("Look again: absolute claims, each needs a source that says it", absoluteClaims(it));
if (values.since) {
  for (const lang of ["it", "en"] as const) {
    const old = execFileSync("git", ["show", `${values.since}:${name(lang)}`], {
      cwd: repoPath("."),
      encoding: "utf8",
    });
    const scope = recheckScope(dossierBlocks(old, lang), lang === "it" ? it : en);
    list(`Changed since ${values.since} (${lang})`, scope.changed);
    list(`Unchanged, but repeats a figure of a changed part (${lang})`, scope.related);
  }
}
process.exit(problems.length > 0 ? 1 : 0);
