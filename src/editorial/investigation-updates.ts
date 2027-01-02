import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { type Dataset, TRANSLATION_STATUSES } from "../model/index.ts";
import { parseActor } from "../model/release-note.ts";
import { EVENT_ID, HypothesisId, SOURCE_ID } from "../model/schemas.ts";
import { namesAny } from "../persons/gate.ts";
import { repoPath } from "../pipeline/paths.ts";
import type { Issue } from "../pipeline/validate.ts";
import { wordCount } from "./episodes.ts";

/**
 * Investigation updates: dated reviews of an open hypothesis, one file each.
 * They tell what later evidence adds without touching the hypothesis, whose
 * original wording stays as imported. Nothing is generated from `review.notes`.
 * The public projection is in `src/site/publication.ts`.
 */

export const UPDATES_DIR = "docs/audit/investigation-updates";

/**
 * No release route for these reviews has been decided yet, so none is public,
 * whatever its state. Opening it is a decision of the maintainer.
 */
export const INVESTIGATION_UPDATES_OPEN: boolean = false;

export const UPDATE_SUMMARY_MAX_WORDS = 60;

const Text = z.strictObject({ it: z.string().min(3), en: z.string().min(3) });
const Statement = z.strictObject({
  text: Text,
  events: z.array(z.string().regex(EVENT_ID)),
  sources: z.array(z.string().regex(SOURCE_ID)).min(1),
});

export const InvestigationUpdate = z.strictObject({
  id: z.string().regex(/^RI-\d{4}$/),
  hypothesis: HypothesisId,
  /** Day the sources were read: what is known is known as of this day. */
  date: z.iso.date(),
  /** What is known on that day, in a few words. */
  summary: Text,
  new_evidence: z.array(Statement),
  counterevidence: z.array(Statement),
  /** What remains to be proven. */
  limits: z.array(Text).min(1),
  translation_status: z.enum(TRANSLATION_STATUSES),
  /** `provider/model` that wrote the review. */
  proposed_by: z.string(),
  state: z.enum(["candidate", "verified"]),
  /** Second reading by another provider, bound to the exact content it read. */
  verification: z
    .strictObject({
      by: z.string(),
      on: z.iso.date(),
      content_hash: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .nullable(),
});
export type InvestigationUpdate = z.infer<typeof InvestigationUpdate>;

/** Fingerprint of everything a verifier reads; a later edit makes it differ. */
export function updateHash(update: InvestigationUpdate): string {
  const { state: _state, verification: _verification, ...content } = update;
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export const statementsOf = (u: InvestigationUpdate) => [...u.new_evidence, ...u.counterevidence];
export const textsOf = (u: InvestigationUpdate) =>
  [u.summary, ...statementsOf(u).map((s) => s.text), ...u.limits].flatMap((t) => [t.it, t.en]);

/** Why the review has no valid verification; empty when it has one. */
export function verificationProblems(u: InvestigationUpdate): string[] {
  const v = u.verification;
  if (u.state === "candidate") return v ? ["a candidate carries no verification"] : ["candidate"];
  if (!v) return ["verified requires a verification"];
  const problems: string[] = [];
  const [proposer, verifier] = [u.proposed_by, v.by].map((a) => parseActor(a)?.provider);
  if (!proposer || !verifier) problems.push("proposer or verifier is not a known provider/model");
  else if (proposer === verifier)
    problems.push("proposer and verifier must be different providers");
  if (v.on < u.date) problems.push("the verification precedes the review");
  if (v.content_hash !== updateHash(u)) problems.push("the content changed after the verification");
  return problems;
}

export function readInvestigationUpdates(dir = repoPath(UPDATES_DIR)): InvestigationUpdate[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const update = InvestigationUpdate.parse(
        JSON.parse(readFileSync(path.join(dir, name), "utf8")),
      );
      if (name !== `${update.id}.json`) throw new Error(`${name}: the file name must be its ID`);
      return update;
    });
}

const RECORD_ID = /\b(?:TL-\d{4}|(?:WEB-)?EXT-\d{3}|G-\d{4}|H\d{2,3}|RI-\d{4})\b/;

/** Checks against the canonical dataset; all are errors. */
export function validateInvestigationUpdates(
  updates: readonly InvestigationUpdate[],
  dataset: Dataset,
): Issue[] {
  const hypotheses = new Set(dataset.hypotheses.map((h) => h.id));
  const events = new Set(dataset.events.map((e) => e.id));
  const sources = new Set(dataset.sources.map((s) => s.id));
  const namesPerson = namesAny(dataset.entities.filter((e) => e.kind === "person"));
  return updates.flatMap((u) => {
    const errors: string[] = [];
    if (!hypotheses.has(u.hypothesis)) errors.push(`unknown hypothesis ${u.hypothesis}`);
    if (statementsOf(u).length === 0) errors.push("a review needs evidence or counterevidence");
    for (const s of statementsOf(u)) {
      for (const id of s.events) if (!events.has(id)) errors.push(`unknown event ${id}`);
      for (const id of s.sources) if (!sources.has(id)) errors.push(`unknown source ${id}`);
    }
    for (const text of [u.summary.it, u.summary.en])
      if (wordCount(text) > UPDATE_SUMMARY_MAX_WORDS)
        errors.push(`the summary exceeds ${UPDATE_SUMMARY_MAX_WORDS} words`);
    for (const text of textsOf(u)) {
      if (RECORD_ID.test(text)) errors.push(`a text names a record ID: "${text}"`);
      if (namesPerson(text)) errors.push("a text names a person");
    }
    if (!parseActor(u.proposed_by)) errors.push("proposed_by is not a known provider/model");
    errors.push(...verificationProblems(u).filter((p) => p !== "candidate"));
    return errors.map((message) => ({
      severity: "error" as const,
      file: `${UPDATES_DIR}/${u.id}.json`,
      message,
    }));
  });
}
