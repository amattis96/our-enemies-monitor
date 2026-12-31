import { createHash } from "node:crypto";
import {
  type Article,
  PROVEN_VERDICTS,
  parseActor,
  type Source,
  type VerificationMethod,
} from "../model/index.ts";
import { independentCodes } from "./article-verification.ts";
import { dossierFigures, figureProblems, sameFigures } from "./figures.ts";

/**
 * Rules of the public policy dossiers (docs/POLICY_DOSSIERS.md). Their second
 * reading is bound to the exact content by a fingerprint, so an edited figure or
 * sentence needs a new one. It proves the form only: no code can read the sources.
 */

/** SHA-256 of everything a reader sees, in both languages. The verification itself is left out. */
export function dossierFingerprint(article: Article): string {
  const { verification: _, ...policy } = article.policy ?? { verification: null };
  const { title, summary, body, date, updated, links, references } = article;
  return createHash("sha256")
    .update(JSON.stringify({ title, summary, body, date, updated, links, references, policy }))
    .digest("hex");
}

/** How far apart the two readings were; null when a name is not on the list. */
export function verificationMethod(article: Pick<Article, "policy">): VerificationMethod | null {
  const verification = article.policy?.verification;
  const author = verification && parseActor(verification.author);
  const verifier = verification && parseActor(verification.verifier);
  if (!author || !verifier) return null;
  if (author.provider !== verifier.provider) return "other_provider";
  return author.model === verifier.model ? "same_model" : "same_provider";
}

/** Why the verification does not cover this text; null when it does. */
export function verificationProblem(article: Article): string | null {
  const verification = article.policy?.verification;
  if (!verification) return "policy.verification is missing";
  if (!verificationMethod(article))
    return "policy.verification needs provider/model names of known providers";
  if (verification.fingerprint !== dossierFingerprint(article))
    return "the text changed after its verification: verify it again (pnpm articles:hash)";
  const lastEdit = article.updated ?? article.date;
  return verification.date < lastEdit ? "policy.verification is older than the text" : null;
}

const CITED = /\[R([1-9]\d?)\]/g;

/** Problems of a dossier beyond its schema. */
export function dossierProblems(article: Article, sources: readonly Source[]): string[] {
  const { policy } = article;
  if (!policy) return ["a POL dossier needs the policy block"];
  const problems: string[] = [];
  const known = (code: string) => Number(code.slice(1)) <= article.references.length;

  // Cards and feeds show it as it is: what they would strip must not be there.
  for (const summary of [article.summary.it, article.summary.en ?? ""])
    if (/[`*]|\b(?:EXT|TL|G)-\d{2,}/.test(summary))
      problems.push("the summary contains codes or Markdown marks");

  for (const [i, m] of policy.measures.entries()) {
    const at = `policy.measures[${i}]`;
    const unknown = m.evidence.filter((code) => !known(code));
    if (unknown.length) problems.push(`${at}: unknown reference ${unknown.join(", ")}`);
    if (!PROVEN_VERDICTS.includes(m.verdict)) continue;
    if (!m.alternative) problems.push(`${at}: ${m.verdict} needs a compared alternative`);
    const pairs = m.evidence.flatMap((a, k) => m.evidence.slice(k + 1).map((b) => [a, b] as const));
    if (!pairs.some(([a, b]) => independentCodes(article, a, b, sources)))
      problems.push(`${at}: ${m.verdict} needs two references of independent publishers and sites`);
  }

  for (const [lang, body] of Object.entries(article.body)) {
    if (body === undefined) continue;
    const missing = [...body.matchAll(CITED)].map((x) => `R${x[1]}`).filter((code) => !known(code));
    if (missing.length)
      problems.push(`body (${lang}): unknown reference ${[...new Set(missing)].join(", ")}`);
    problems.push(...figureProblems(body, known).map((p) => `body (${lang}): ${p}`));
  }
  if (
    problems.length === 0 &&
    article.body.en !== undefined &&
    !sameFigures(dossierFigures(article.body.it), dossierFigures(article.body.en))
  )
    problems.push("the figures of the two languages have different data");

  if (article.review.status === "reviewed")
    problems.push("a dossier is released with policy.verification and ai_verified, not reviewed");
  if (article.review.status === "ai_verified") {
    const problem = verificationProblem(article);
    if (problem) problems.push(problem);
  }
  return problems;
}
