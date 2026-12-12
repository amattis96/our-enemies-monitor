import { z } from "zod";
import type { Dataset } from "../model/index.ts";
import { isIngested, type readArchive } from "../pipeline/ingest/archive.ts";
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
