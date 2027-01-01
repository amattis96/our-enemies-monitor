import { z } from "zod";
import { LocalizedText } from "./schemas.ts";

/**
 * Public policy dossiers (`POL-NNNN`): articles commissioned one by one by the
 * maintainer that judge a policy against a declared goal. They share the files,
 * pages and publication gate of the other articles and add this block. Rules:
 * docs/POLICY_DOSSIERS.md. No scheduled task writes, reviews or merges them.
 */
export const POLICY_ID = /^POL-\d{4}$/;
export const isPolicyId = (id: string) => POLICY_ID.test(id);
/** The only branches that may change a dossier: no automation knows this prefix. */
export const POLICY_BRANCH = /^policy\/[\w.-]+$/;

export const POLICY_VERDICTS = [
  "proven_harm",
  "likely_harm",
  "mixed",
  "likely_benefit",
  "proven_benefit",
  "not_demonstrable",
] as const;
export type PolicyVerdict = (typeof POLICY_VERDICTS)[number];
/** Verdicts that need two independent sources, an alternative and an answered objection. */
export const PROVEN_VERDICTS: readonly PolicyVerdict[] = ["proven_harm", "proven_benefit"];

/** What the second reading was, worked out from the two model names, never declared. */
export const VERIFICATION_METHODS = ["same_model", "same_provider", "other_provider"] as const;
export type VerificationMethod = (typeof VERIFICATION_METHODS)[number];

/** What a model did on a dossier. `added` is new text by whoever was reviewing it. */
export const CONTRIBUTION_ROLES = ["wrote", "reviewed", "added"] as const;
export type ContributionRole = (typeof CONTRIBUTION_ROLES)[number];

const day = z.iso.date();
const line = z.string().trim().min(1);

/** Position of a reference in the list, `R1` for the first. */
export const ReferenceCode = z.string().regex(/^R[1-9]\d?$/);

export const PolicyVerification = z.strictObject({
  author: line.describe(
    "Provider and model that wrote the dossier, e.g. anthropic/claude-opus-5-6.",
  ),
  verifier: line.describe("Provider and model of the separate run that tried to disprove it."),
  date: day.describe("Day of the verification."),
  fingerprint: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .describe("SHA-256 of the exact text, figures and references verified. Any change voids it."),
  basis: line.min(30).describe("What the verifier reopened and checked."),
  limits: line.min(20).describe("What the verifier could not check or did not settle."),
});

const measureFields = {
  verdict: z
    .enum(POLICY_VERDICTS)
    .describe("Judgment against the stated goal. Definitions: vocabulary.json#/policy_verdicts."),
  evidence: z
    .array(ReferenceCode)
    .min(1)
    .describe("References that support the verdict, by position: R1 is the first."),
};

/** One effect of a measure, judged apart from the others. */
const effect = <T extends z.ZodType>(text: T) => ({
  effect: text.describe("What is judged: public accounts, wages and work, one group, fairness."),
  reason: text.describe("Why, in one sentence, with the figure that decides."),
});
const effects = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .min(1)
    .max(6)
    .optional()
    .describe("Effects judged one by one: a cost for the budget does not prove harm to people.");

const goalSource = {
  goal_source: z
    .array(ReferenceCode)
    .min(1)
    .optional()
    .describe("References of the law or official document that states the goal, by position."),
};

const contribution = <T extends z.ZodType>(text: T) =>
  z
    .array(
      z.strictObject({
        model: line.describe("Provider and model that did the work."),
        role: z
          .enum(CONTRIBUTION_ROLES)
          .describe("What it did. Definitions: vocabulary.json#/contribution_roles."),
        part: text.describe("The part of the dossier concerned."),
        checked_by: line
          .nullable()
          .describe(
            "For `added`: the other model that checked the part, null while it is waiting.",
          ),
      }),
    )
    .min(1)
    .optional()
    .describe("Who wrote, reviewed and added which parts.");

const texts = <T extends z.ZodType>(text: T) => ({
  measure: text.describe("The single measure judged, not the whole policy."),
  goal: text.describe("The goal it is judged against."),
  reason: text.describe("Why, in one or two sentences, with the decisive figure."),
  objection: text.describe("The strongest objection and the answer to it."),
});

/** `policy` block of the Italian front matter. */
export const PolicyIt = z.strictObject({
  commissioned: day.describe("Day the maintainer asked for the dossier."),
  request: line.describe("The request as the maintainer put it, opinions included."),
  question: line.describe("The neutral question it was turned into."),
  refutation: z
    .array(line)
    .min(1)
    .describe("Findings, written before the research, that would have reversed the thesis."),
  measures: z
    .array(
      z.strictObject({
        ...texts(line),
        alternative: line.nullable().describe("A better option with its cost, or null."),
        ...measureFields,
        ...goalSource,
        effects: effects(z.strictObject({ ...effect(line), ...measureFields })),
      }),
    )
    .min(1),
  foreign_gain: line
    .nullable()
    .describe("Who outside Europe gains, or null when no source shows it."),
  contributors: contribution(line),
  recheck: z
    .strictObject({
      date: day.nullable().describe("Day after which the figures may be old, or null."),
      event: line.describe("What will bring new figures: a report, a law, a vote."),
    })
    .optional()
    .describe("When the figures should be checked again."),
  verification: PolicyVerification.nullable(),
});

/** `policy` block of the English front matter: the same texts in the same order. */
export const PolicyEn = z.strictObject({
  request: line,
  question: line,
  refutation: z.array(line).min(1),
  measures: z
    .array(
      z.strictObject({
        ...texts(line),
        alternative: line.nullable(),
        effects: effects(z.strictObject(effect(line))),
      }),
    )
    .min(1),
  foreign_gain: line.nullable(),
  contributors: z
    .array(line)
    .min(1)
    .optional()
    .describe("The `part` of each contributor, in the same order."),
  recheck: line.optional().describe("The `event` of the Italian block."),
});

/** The block as assembled from the two language files. */
export const Policy = z.strictObject({
  commissioned: day,
  request: LocalizedText,
  question: LocalizedText,
  refutation: z.array(LocalizedText).min(1),
  measures: z
    .array(
      z.strictObject({
        ...texts(LocalizedText),
        alternative: LocalizedText.nullable(),
        ...measureFields,
        ...goalSource,
        effects: effects(z.strictObject({ ...effect(LocalizedText), ...measureFields })),
      }),
    )
    .min(1),
  foreign_gain: LocalizedText.nullable(),
  contributors: contribution(LocalizedText),
  recheck: z.strictObject({ date: day.nullable(), event: LocalizedText }).optional(),
  verification: PolicyVerification.nullable(),
});

export type PolicyVerification = z.infer<typeof PolicyVerification>;
export type PolicyIt = z.infer<typeof PolicyIt>;
export type PolicyEn = z.infer<typeof PolicyEn>;
export type Policy = z.infer<typeof Policy>;

/** Italian block and English texts as one localized block. Extra or missing items stay visible. */
export function localizePolicy(it: PolicyIt, en: PolicyEn | undefined): Policy {
  const pair = (italian: string, english: string | null | undefined) => ({
    it: italian,
    ...(english ? { en: english } : {}),
  });
  return {
    commissioned: it.commissioned,
    request: pair(it.request, en?.request),
    question: pair(it.question, en?.question),
    refutation: it.refutation.map((text, i) => pair(text, en?.refutation[i])),
    measures: it.measures.map((m, i) => {
      const other = en?.measures[i];
      return {
        measure: pair(m.measure, other?.measure),
        goal: pair(m.goal, other?.goal),
        reason: pair(m.reason, other?.reason),
        objection: pair(m.objection, other?.objection),
        alternative: m.alternative === null ? null : pair(m.alternative, other?.alternative),
        verdict: m.verdict,
        evidence: m.evidence,
        // Absent fields stay absent: older texts keep their hashes and fingerprint.
        ...(m.goal_source && { goal_source: m.goal_source }),
        ...(m.effects && {
          effects: m.effects.map((e, k) => ({
            effect: pair(e.effect, other?.effects?.[k]?.effect),
            reason: pair(e.reason, other?.effects?.[k]?.reason),
            verdict: e.verdict,
            evidence: e.evidence,
          })),
        }),
      };
    }),
    foreign_gain: it.foreign_gain === null ? null : pair(it.foreign_gain, en?.foreign_gain),
    ...(it.contributors && {
      contributors: it.contributors.map((c, i) => ({
        ...c,
        part: pair(c.part, en?.contributors?.[i]),
      })),
    }),
    ...(it.recheck && {
      recheck: { date: it.recheck.date, event: pair(it.recheck.event, en?.recheck) },
    }),
    verification: it.verification,
  };
}

/** The English block has the same shape as the Italian one. */
export function samePolicyShape(it: PolicyIt, en: PolicyEn): boolean {
  return (
    it.refutation.length === en.refutation.length &&
    it.measures.length === en.measures.length &&
    (it.foreign_gain === null) === (en.foreign_gain === null) &&
    it.contributors?.length === en.contributors?.length &&
    (it.recheck === undefined) === (en.recheck === undefined) &&
    it.measures.every(
      (m, i) =>
        (m.alternative === null) === (en.measures[i]?.alternative === null) &&
        m.effects?.length === en.measures[i]?.effects?.length,
    )
  );
}
