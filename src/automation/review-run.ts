import { reviewReady } from "./contracts.ts";
import { readReviewReceipt } from "./review-receipt.ts";

type Evidence = Parameters<typeof readReviewReceipt>[0];
export interface ReviewSnapshot {
  head: string;
  draft: boolean;
  checks: Evidence["checks"];
  comments: Evidence["comments"];
  eligibleDiff: boolean;
  policyBlock: boolean;
  authorIdentity: string;
  // Paths/status/digests come from a trusted GitHub diff snapshot, not model text.
  inventoryDigest: string;
}

export async function persistReview(input: {
  pr: number;
  head: string;
  reviewedInventoryDigest: string;
  expectedOwner: string;
  verdict: unknown;
  signal: AbortSignal;
  read: () => Promise<ReviewSnapshot>;
  post: (body: string) => Promise<void>;
}) {
  if (
    !input.expectedOwner ||
    !Number.isSafeInteger(input.pr) ||
    input.pr < 1 ||
    !/^[a-f0-9]{64}$/.test(input.reviewedInventoryDigest)
  )
    throw new Error("BAD_REVIEW_REQUEST");

  // Authorization and exact-head eligibility are supplied from independently
  // obtained repository facts by the caller, not from a model conclusion.
  const snapshot = await input.read();
  const assertCurrent = (state: ReviewSnapshot) => {
    input.signal.throwIfAborted();
    if (
      state.head !== input.head ||
      state.draft ||
      !state.eligibleDiff ||
      state.policyBlock ||
      state.inventoryDigest !== input.reviewedInventoryDigest
    )
      throw new Error("REVIEW_SNAPSHOT_CHANGED");
    if (state.authorIdentity !== input.expectedOwner)
      throw new Error("REVIEW_IDENTITY_UNAUTHORIZED");
    return reviewReady(input.verdict, state.head, state.checks);
  };
  const makeReceipt = (state: ReviewSnapshot) =>
    readReviewReceipt({
      verdict: input.verdict,
      head: state.head,
      expectedOwner: input.expectedOwner,
      pr: input.pr,
      checks: state.checks,
      comments: state.comments,
    });
  const result = assertCurrent(snapshot);
  const marker = `Automation-Evidence-SHA256: ${result.evidenceDigest}`;
  function ourComment(state: ReviewSnapshot) {
    return state.comments.some(
      (entry) =>
        entry.author === input.expectedOwner &&
        entry.body.includes(marker) &&
        entry.body.includes(input.head) &&
        entry.body.trimStart().startsWith("OEM Task C | Review & Fix"),
    );
  }
  if (ourComment(snapshot)) return makeReceipt(snapshot);
  // Never reuse opaque agent prose in a merge-signalling comment.
  const body = [
    "OEM Task C | Review & Fix",
    `PR: #${input.pr}`,
    `HEAD: ${input.head}`,
    `Inventory-SHA256: ${input.reviewedInventoryDigest}`,
    marker,
    `Primary-source checks recorded: ${result.sourcesChecked}`,
    "check: success; evidence-diff: success (exact HEAD)",
    "Verdict: READY_FOR_D",
  ].join("\n");
  input.signal.throwIfAborted();
  try {
    await input.post(body);
  } catch (error) {
    const after = await input.read();
    assertCurrent(after);
    if (!ourComment(after)) throw error;
    return makeReceipt(after);
  }
  const after = await input.read();
  assertCurrent(after);
  if (!ourComment(after)) throw new Error("REVIEW_WRITE_UNVERIFIED");
  return makeReceipt(after);
}
