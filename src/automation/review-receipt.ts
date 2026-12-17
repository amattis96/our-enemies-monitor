import { parseHandoff } from "../pipeline/auto-merge.ts";
import { reviewReady } from "./contracts.ts";

type Check = Parameters<typeof reviewReady>[2][number];
type OwnerComment = Parameters<typeof parseHandoff>[0][number] & { id: number };

// Verify persisted evidence only. Posting C's decision, generating content
// approval metadata, and promotion to ai_verified are intentionally separate.
export function readReviewReceipt(input: {
  verdict: unknown;
  head: string;
  expectedOwner: string;
  pr: number;
  checks: ReadonlyArray<Check>;
  comments: ReadonlyArray<OwnerComment>;
}) {
  if (!input.expectedOwner || !Number.isSafeInteger(input.pr) || input.pr < 1)
    throw new Error("BAD_REVIEW_CONTEXT");
  reviewReady(input.verdict, input.head, input.checks);
  const sorted = [...input.comments].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id,
  );
  const latest = sorted
    .filter(
      (comment) =>
        comment.author === input.expectedOwner &&
        comment.body.trimStart().startsWith("OEM Task C | Review & Fix"),
    )
    .at(-1);
  if (!latest || !Number.isSafeInteger(latest.id) || latest.id < 1)
    throw new Error("C_HANDOFF_NOT_PERSISTED");
  const result = parseHandoff([latest], input.expectedOwner, [input.head]);
  if (result.verdict !== "ready" || result.reviewedHead !== input.head)
    throw new Error("C_HANDOFF_NOT_READY");
  return {
    kind: "review_persisted",
    number: input.pr,
    head: input.head,
    comment: latest.id,
  } as const;
}
