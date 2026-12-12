import { validateArchiveCandidate } from "./acquisition.ts";
import { digest } from "./contracts.ts";

type ArchiveInput = Parameters<typeof validateArchiveCandidate>[1];
type Candidate = ReturnType<typeof validateArchiveCandidate>;
type BaseReceipt = {
  base: string;
  head: string;
  files: ReadonlyArray<{ path: string; sha256: string }>;
};
interface ArchiveWriter {
  baseHead: () => Promise<string>;
  observe: (branch: string) => Promise<BaseReceipt | undefined>;
  create: (branch: string, base: string, files: Candidate["files"]) => Promise<void>;
  observePr: (
    branch: string,
  ) => Promise<{ number: number; head: string; base: string; draft: boolean } | undefined>;
  openPr: (branch: string) => Promise<void>;
}

export async function archiveRun(
  raw: unknown,
  intent: ArchiveInput,
  writer: ArchiveWriter,
  signal: AbortSignal,
) {
  const validated = validateArchiveCandidate(raw, intent);
  const scope = digest(`archive:${intent.sourceNumber}:${intent.base}`).slice(0, 20);
  const branch = `research/auto-fonte-${intent.sourceNumber}-${scope}`;
  signal.throwIfAborted();
  const validateBase = async () => {
    signal.throwIfAborted();
    if ((await writer.baseHead()) !== intent.base) throw new Error("ARCHIVE_BASE_STALE");
    signal.throwIfAborted();
  };
  let branchReceipt = await writer.observe(branch);
  if (!branchReceipt) {
    await validateBase();
    try {
      await writer.create(branch, intent.base, validated.files);
    } catch (error) {
      branchReceipt = await writer.observe(branch);
      if (!branchReceipt) throw error;
    }
    branchReceipt ??= await writer.observe(branch);
  }
  if (
    !branchReceipt ||
    branchReceipt.base !== intent.base ||
    !/^[a-f0-9]{40}$/.test(branchReceipt.head) ||
    branchReceipt.files.length !== validated.files.length ||
    validated.files.some(
      (f) => !branchReceipt?.files.some((git) => git.path === f.path && git.sha256 === f.sha256),
    )
  )
    throw new Error("ARCHIVE_BRANCH_UNVERIFIED");
  let pr = await writer.observePr(branch);
  if (!pr) {
    await validateBase();
    try {
      await writer.openPr(branch);
    } catch (error) {
      pr = await writer.observePr(branch);
      if (!pr) throw error;
    }
    pr ??= await writer.observePr(branch);
  }
  if (
    !pr ||
    !Number.isSafeInteger(pr.number) ||
    pr.number < 1 ||
    pr.head !== branchReceipt.head ||
    pr.base !== "main" ||
    pr.draft
  )
    throw new Error("ARCHIVE_PR_UNVERIFIED");
  // A PR is receipt of delivery, not proof of merge or a new cutoff.
  return { kind: "pr_open", number: pr.number, head: pr.head } as const;
}
