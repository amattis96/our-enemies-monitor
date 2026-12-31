import { createHash } from "node:crypto";
import {
  type Article,
  type PolicyVerdict,
  PROVEN_VERDICTS,
  parseActor,
  type Source,
  type VerificationMethod,
} from "../model/index.ts";
import { independentCodes } from "./article-verification.ts";
import { dossierFigures, figureProblems, replaceFigures, sameFigures } from "./figures.ts";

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

/**
 * Whoever reviews a dossier may add text, but nobody checks their own: another
 * model reads every added part before the release. The verification stays required.
 */
function contributorProblems(article: Article): string[] {
  const { contributors, verification } = article.policy ?? {};
  if (!contributors) return [];
  const problems: string[] = [];
  const released = article.review.status === "ai_verified";
  for (const [i, c] of contributors.entries()) {
    const at = `policy.contributors[${i}]`;
    for (const name of [c.model, c.checked_by])
      if (name !== null && !parseActor(name))
        problems.push(`${at}: ${name} is not a provider/model name of a known provider`);
    if (c.role !== "added") {
      if (c.checked_by !== null) problems.push(`${at}: checked_by is only for added parts`);
    } else if (c.checked_by === c.model)
      problems.push(`${at}: a part added in review is checked by a model that did not write it`);
    else if (released && c.checked_by === null)
      problems.push(`${at}: a part added in review must be checked before the release`);
  }
  if (!contributors.some((c) => c.role === "wrote"))
    problems.push("policy.contributors must name who wrote the text");
  else if (
    verification &&
    !contributors.some((c) => c.role === "wrote" && c.model === verification.author)
  )
    problems.push("policy.contributors and policy.verification name different authors");
  return problems;
}

/** Longest reading, in minutes, that a decision maker is asked to do before opening a detail. */
export const OPEN_MINUTES = 12;

/** Advice on a draft whose open text is too long for the first reading level; null when it fits. */
export function readingProblem(body: string): string | null {
  const open = replaceFigures(body, () => "")
    .split(/^(?=#{2,4}\s)/m)
    .filter((part) => !part.startsWith("####"))
    .join(" ");
  const minutes = Math.round(open.split(/\s+/).filter(Boolean).length / 220);
  return minutes > OPEN_MINUTES
    ? `the open text takes about ${minutes} minutes (aim for 10): move detail under #### headings`
    : null;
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

  const checkCodes = (at: string, codes: readonly string[]) => {
    const unknown = codes.filter((code) => !known(code));
    if (unknown.length) problems.push(`${at}: unknown reference ${unknown.join(", ")}`);
  };
  /** The same requirements for the overall verdict and for the verdict on one effect. */
  const checkVerdict = (
    at: string,
    { verdict, evidence }: { verdict: PolicyVerdict; evidence: readonly string[] },
    alternative: unknown,
  ) => {
    checkCodes(at, evidence);
    if (!PROVEN_VERDICTS.includes(verdict)) return;
    if (!alternative) problems.push(`${at}: ${verdict} needs a compared alternative`);
    const pairs = evidence.flatMap((a, k) => evidence.slice(k + 1).map((b) => [a, b] as const));
    if (!pairs.some(([a, b]) => independentCodes(article, a, b, sources)))
      problems.push(`${at}: ${verdict} needs two references of independent publishers and sites`);
  };
  for (const [i, m] of policy.measures.entries()) {
    const at = `policy.measures[${i}]`;
    checkVerdict(at, m, m.alternative);
    checkCodes(`${at}.goal_source`, m.goal_source ?? []);
    for (const [k, e] of (m.effects ?? []).entries())
      checkVerdict(`${at}.effects[${k}]`, e, m.alternative);
    if (
      m.effects &&
      PROVEN_VERDICTS.includes(m.verdict) &&
      !m.effects.some((e) => e.verdict === m.verdict)
    )
      problems.push(`${at}: ${m.verdict} is stronger than the verdict on every effect`);
  }
  problems.push(...contributorProblems(article));

  for (const [lang, body] of Object.entries(article.body)) {
    if (body === undefined) continue;
    const missing = [...body.matchAll(CITED)].map((x) => `R${x[1]}`).filter((code) => !known(code));
    if (missing.length)
      problems.push(`body (${lang}): unknown reference ${[...new Set(missing)].join(", ")}`);
    problems.push(...figureProblems(body, known).map((p) => `body (${lang}): ${p}`));
    if (/^[ \t>*+-]+####\s/m.test(body) || /^#{5,}\s/m.test(body))
      problems.push(`body (${lang}): a detail (####) starts its own line and holds no other level`);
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
