import { createHash } from "node:crypto";
import { z } from "zod";

export const digest = (body: string | Uint8Array) =>
  createHash("sha256").update(body).digest("hex");
const head = z.string().regex(/^[0-9a-f]{40}$/);
const hex = z.string().regex(/^[0-9a-f]{64}$/);
const id = z.string().regex(/^ART-[0-9]{4}$/);
const File = z.strictObject({
  path: z.string().max(120),
  content: z.string().min(1).max(150_000),
  sha256: hex,
});

export const EditorialArtifact = z.strictObject({
  version: z.literal(1),
  jobKey: z.string().regex(/^[A-Za-z0-9:_-]{1,128}$/),
  base: head,
  articleId: id,
  files: z.array(File).length(2),
});

// Pass an ID reserved by the coordinator, never one selected by the model.
export function editorialArtifact(
  raw: unknown,
  expected: { key: string; base: string; id: string },
) {
  const item = EditorialArtifact.parse(raw);
  if (item.jobKey !== expected.key || item.base !== expected.base || item.articleId !== expected.id)
    throw new Error("WRONG_ARTIFACT_IDENTITY");
  const required = new Set(
    ["it", "en"].map((lang) => `content/articles/${expected.id}.${lang}.md`),
  );
  for (const file of item.files) {
    if (!required.delete(file.path)) throw new Error("UNEXPECTED_ARTIFACT_PATH");
    if (digest(file.content) !== file.sha256) throw new Error("ARTIFACT_DIGEST_MISMATCH");
  }
  return item;
}

export interface PullObservation {
  number: number;
  head: string;
  draft: boolean;
  base: string;
  headRepo: string;
  namespaceEligible: boolean;
}

export function reviewKey(pr: PullObservation, repository: string) {
  if (
    !Number.isSafeInteger(pr.number) ||
    pr.number <= 0 ||
    !head.safeParse(pr.head).success ||
    pr.draft ||
    pr.base !== "main" ||
    pr.headRepo !== repository ||
    !pr.namespaceEligible
  )
    return undefined;
  return `${pr.number}:${pr.head}`;
}

export const ReadyCheck = z.strictObject({
  decision: z.literal("ready"),
  head,
  sourcesChecked: z.number().int().positive(),
  evidenceDigest: hex,
});

export function reviewReady(
  raw: unknown,
  expectedHead: string,
  checks: ReadonlyArray<{ name: string; head: string; conclusion: string | null }>,
) {
  const verdict = ReadyCheck.parse(raw);
  if (verdict.head !== expectedHead) throw new Error("STALE_REVIEW");
  for (const name of ["check", "evidence-diff"]) {
    const found = checks.filter((check) => check.name === name && check.head === expectedHead);
    if (found.length !== 1 || found[0]?.conclusion !== "success")
      throw new Error("CHECKS_NOT_READY");
  }
  return verdict;
}
