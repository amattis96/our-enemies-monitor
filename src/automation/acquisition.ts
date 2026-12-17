import { z } from "zod";
import type { Dataset } from "../model/index.ts";
import { isIngested, parseSidecar, type readArchive } from "../pipeline/ingest/archive.ts";
import { digest } from "./contracts.ts";

const sha = z.string().regex(/^[a-f0-9]{40}$/);
const day = z.iso.date();
const checkedSource = z.object({
  registryId: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  checkedOn: day,
  outcome: z.literal("complete"),
});
const coverage = z.strictObject({
  start: day,
  end: day,
  sources: z.array(checkedSource).min(1).max(500),
  unresolvedRequiredReads: z.literal(0),
});

export function acquisitionEmpty(
  raw: unknown,
  expected: { start: string; end: string; requiredRegistryIds: string[] },
) {
  const item = coverage.parse(raw);
  if (
    item.start !== expected.start ||
    item.end !== expected.end ||
    item.start > item.end ||
    expected.requiredRegistryIds.length === 0
  )
    throw new Error("WRONG_ACQUISITION_WINDOW");
  const actual = new Set(item.sources.map((s) => s.registryId));
  if (
    actual.size !== item.sources.length ||
    expected.requiredRegistryIds.some((id) => !actual.has(id)) ||
    item.sources.some((source) => source.checkedOn < item.start || source.checkedOn > item.end)
  )
    throw new Error("INCOMPLETE_ACQUISITION_COVERAGE");
  return { kind: "verified_empty", evidenceDigest: digest(JSON.stringify(item)) } as const;
}

export function nextIngest(
  archive: ReturnType<typeof readArchive>,
  dataset: Dataset,
  base: string,
  activeIngestPull: boolean,
) {
  const exactBase = sha.parse(base);
  if (archive.invalid.length) throw new Error("INVALID_ARCHIVE");
  if (activeIngestPull) return { state: "active_pr" } as const;
  const first = archive.sidecars.find((sidecar) => !isIngested(sidecar.proposals, dataset));
  if (!first) return { state: "empty" } as const;
  const { code } = first.proposals.source;
  if (!/^S[0-9]+[a-z]?$/.test(code)) throw new Error("INGEST_CODE_UNSUPPORTED");
  return {
    state: "staging_required",
    base: exactBase,
    branch: `agent/ingest-fonte-${code.slice(1).toLowerCase()}-${exactBase}`,
  } as const;
}

const archiveCandidate = z.strictObject({
  version: z.literal(1),
  base: sha,
  reportPath: z.string().regex(/^sources\/incremental\/Fonte_\d+_[A-Za-z0-9_-]+\.md$/),
  markdown: z.string().min(30).max(130_000),
  sidecar: z.string().min(2).max(150_000),
});

export function validateArchiveCandidate(
  raw: unknown,
  input: {
    base: string;
    sourceNumber: string;
    mergedCutoff: string;
    windowEnd: string;
    existingPaths: ReadonlySet<string>;
  },
) {
  const item = archiveCandidate.parse(raw);
  if (
    !/^\d+$/.test(input.sourceNumber) ||
    item.base !== input.base ||
    !item.reportPath.startsWith(`sources/incremental/Fonte_${input.sourceNumber}_`)
  )
    throw new Error("ARCHIVE_IDENTITY_MISMATCH");
  const actualCutoff = day.parse(input.mergedCutoff);
  const end = day.parse(input.windowEnd);
  const parsed = parseSidecar(item.sidecar);
  if (!("proposals" in parsed) || parsed.proposals.schema_version !== "1.1")
    throw new Error("ARCHIVE_SIDECAR_INVALID");
  const source = parsed.proposals.source;
  if (
    source.code !== `S${input.sourceNumber}` ||
    source.file !== item.reportPath ||
    source.created_at < actualCutoff ||
    source.created_at > end
  )
    throw new Error("ARCHIVE_SOURCE_MISMATCH");
  const sidecarPath = `sources/incremental/Fonte_${input.sourceNumber}.proposals.json`;
  if (input.existingPaths.has(sidecarPath) || input.existingPaths.has(item.reportPath))
    throw new Error("ARCHIVE_IMMUTABLE");
  const files = [
    { path: item.reportPath, content: item.markdown, sha256: digest(item.markdown) },
    { path: sidecarPath, content: item.sidecar, sha256: digest(item.sidecar) },
  ];
  return { files, proposedCutoff: source.created_at };
}

export function cutoffAfterMerge(input: {
  last: string;
  proposed: string;
  merge: string;
  mainContainsMerge: boolean;
  expectedArtifacts: ReadonlyArray<{ path: string; sha256: string }>;
  archivedAtMerge: ReadonlyArray<{ path: string; sha256: string }>;
}) {
  const prior = day.parse(input.last);
  const proposed = day.parse(input.proposed);
  if (!input.mainContainsMerge || !sha.safeParse(input.merge).success || proposed < prior)
    throw new Error("ARCHIVE_MERGE_NOT_VERIFIED");
  const inventory = (files: typeof input.expectedArtifacts) =>
    files
      .map((f) => `${f.path}:${f.sha256}`)
      .sort()
      .join("\n");
  if (
    input.expectedArtifacts.length !== 2 ||
    new Set(input.expectedArtifacts.map((file) => file.path)).size !== 2 ||
    input.expectedArtifacts.some(
      (file) =>
        !/^sources\/incremental\/Fonte_\d+(?:_[A-Za-z0-9_-]+\.md|\.proposals\.json)$/.test(
          file.path,
        ) || !/^[a-f0-9]{64}$/.test(file.sha256),
    ) ||
    inventory(input.expectedArtifacts) !== inventory(input.archivedAtMerge)
  )
    throw new Error("ARCHIVED_CONTENT_MISMATCH");
  return proposed;
}
