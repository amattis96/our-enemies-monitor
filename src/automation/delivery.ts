import type { z } from "zod";
import { digest, type EditorialArtifact, editorialArtifact } from "./contracts.ts";

type Artifact = z.infer<typeof EditorialArtifact>;
export interface EditorialIntent {
  key: string;
  base: string;
  id: string;
}
export interface BranchReceipt {
  base: string;
  head: string;
  files: ReadonlyArray<{ path: string; sha256: string }>;
}
export interface PullReceipt {
  number: number;
  head: string;
  base: string;
  draft: boolean;
}

// Ports run separately in production: validator without write credentials;
// writer without provider access or execution of the artifact.
export interface EditorialPorts {
  baseHead(): Promise<string>;
  validatePair(artifact: Artifact): Promise<void>;
  observeBranch(branch: string): Promise<BranchReceipt | undefined>;
  createBranchCommit(branch: string, artifact: Artifact): Promise<void>;
  observePull(branch: string): Promise<PullReceipt | undefined>;
  createPull(branch: string, artifact: Artifact): Promise<void>;
}

const ordered = (files: BranchReceipt["files"]) =>
  files
    .map(({ path, sha256 }) => `${path}:${sha256}`)
    .sort()
    .join("\n");

export async function deliverEditorial(
  raw: unknown,
  intent: EditorialIntent,
  port: EditorialPorts,
) {
  const artifact = editorialArtifact(raw, intent);
  await port.validatePair(artifact);
  const branch = `research/auto-${artifact.articleId.toLowerCase()}-${digest(intent.key).slice(0, 20)}`;
  let committed = await port.observeBranch(branch);
  if (!committed) {
    if ((await port.baseHead()) !== intent.base) throw new Error("STALE_BASE");
    try {
      await port.createBranchCommit(branch, artifact);
    } catch (e) {
      // A transport failure may conceal a successful remote write.
      committed = await port.observeBranch(branch);
      if (!committed) throw e;
    }
    committed ??= await port.observeBranch(branch);
  }
  if (
    !committed ||
    committed.base !== intent.base ||
    !/^[0-9a-f]{40}$/.test(committed.head) ||
    ordered(committed.files) !== ordered(artifact.files)
  )
    throw new Error("BRANCH_RECEIPT_MISMATCH");
  let pr = await port.observePull(branch);
  if (!pr) {
    if ((await port.baseHead()) !== intent.base) throw new Error("STALE_BASE");
    try {
      await port.createPull(branch, artifact);
    } catch (e) {
      pr = await port.observePull(branch);
      if (!pr) throw e;
    }
    pr ??= await port.observePull(branch);
  }
  if (
    !pr ||
    !Number.isSafeInteger(pr.number) ||
    pr.number <= 0 ||
    pr.base !== "main" ||
    pr.draft ||
    pr.head !== committed.head
  )
    throw new Error("PULL_RECEIPT_MISMATCH");
  return { kind: "pr_open", number: pr.number, head: pr.head } as const;
}
