import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  digest,
  editorialArtifact,
  reviewKey,
  reviewReady,
} from "../../src/automation/contracts.ts";
import { verifyPublication } from "../../src/automation/publication.ts";
import { eligibleSlots } from "../../src/automation/slots.ts";
import { LocalQueue } from "../../src/automation/state.ts";

const sha = "a".repeat(40);
const next = "b".repeat(40);

describe("persistent lease, retry and receipt", () => {
  it("recovers a crashed worker from another connection without accepting its receipt", () => {
    const dir = mkdtempSync(join(tmpdir(), "oem-queue-"));
    const first = new LocalQueue(join(dir, "test.db"));
    const second = new LocalQueue(join(dir, "test.db"));
    try {
      expect(first.enqueue("editorial", "2026-12-14", 10)).toBe(true);
      expect(second.enqueue("editorial", "2026-12-14", 10)).toBe(false);
      const old = first.claim("editorial", 10, 5);
      if (!old) throw new Error("Missing first lease");
      expect(second.claim("editorial", 14)).toBeUndefined();
      const recovered = second.claim("editorial", 15);
      if (!recovered) throw new Error("Missing replacement lease");
      const receipt = { kind: "pr_open", number: 23, head: sha } as const;
      expect(first.complete(old, 16, receipt)).toBe(false);
      expect(first.heartbeat(old, 16)).toBe(false);
      expect(second.complete(recovered, 16, receipt)).toBe(true);
      expect(first.snapshot()[0]).toMatchObject({ state: "completed", attempt: 2, fence: 2 });
    } finally {
      first.db.close();
      second.db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("distinguishes known-empty research from input read failure and stops on policy", () => {
    const q = new LocalQueue(":memory:");
    try {
      q.enqueue("acquire", "slot", 0);
      const a = q.claim("acquire", 1);
      if (!a) throw new Error("Missing first lease");
      expect(q.fail(a, 2, "REQUIRED_INPUT_404", true, 600_000)).toBe(true);
      expect(q.claim("acquire", 599_999)).toBeUndefined();
      const b = q.claim("acquire", 600_002);
      if (!b) throw new Error("Missing retry lease");
      expect(q.fail(b, 600_003, "POLICY_DENIED", false)).toBe(true);
      expect(q.claim("acquire", 20_000_000)).toBeUndefined();
      expect(q.snapshot()[0]).toMatchObject({ state: "blocked", error: "POLICY_DENIED" });
      q.enqueue("acquire", "other-slot", 0);
      const c = q.claim("acquire", 1);
      if (!c) throw new Error("Missing negative research lease");
      expect(() => q.complete(c, 2, { kind: "verified_empty", evidenceDigest: "" })).toThrow(
        "INVALID_RECEIPT",
      );
      expect(q.complete(c, 2, { kind: "verified_empty", evidenceDigest: digest("coverage") })).toBe(
        true,
      );
    } finally {
      q.db.close();
    }
  });

  it("never spins indefinitely if every worker crashes", () => {
    const q = new LocalQueue(":memory:");
    try {
      q.enqueue("editorial", "slot", 0);
      for (const n of [0, 1, 2, 3]) expect(q.claim("editorial", n, 1)?.attempt).toBe(n + 1);
      expect(q.claim("editorial", 4, 1)).toBeUndefined();
      expect(q.snapshot()[0]).toMatchObject({ state: "exhausted", error: "LEASE_LIMIT" });
    } finally {
      q.db.close();
    }
  });
});

it("uses Rome local wall clock in summer and winter and never issues Saturday B", () => {
  expect(eligibleSlots(Date.parse("2026-12-14T01:15Z"))).toEqual([
    { lane: "acquire", key: "2026-12-14", due: Date.parse("2026-12-13T23:30Z") },
    { lane: "editorial", key: "2026-12-14", due: Date.parse("2026-12-14T01:00Z") },
  ]);
  expect(eligibleSlots(Date.parse("2026-06-08T00:15Z")).at(-1)?.due).toBe(
    Date.parse("2026-06-08T00:00Z"),
  );
  expect(eligibleSlots(Date.parse("2026-12-12T02:05Z")).some((x) => x.lane === "editorial")).toBe(
    false,
  );
});

it("accepts exactly the expected bilingual paths and rejects partial, forged and extra output", () => {
  const request = { key: "test", base: sha, id: "ART-0001" };
  const make = (language: string) => ({
    path: `content/articles/ART-0001.${language}.md`,
    content: language,
    sha256: digest(language),
  });
  const result = {
    version: 1,
    jobKey: "test",
    base: sha,
    articleId: "ART-0001",
    files: [make("it"), make("en")],
  };
  expect(editorialArtifact(result, request)).toEqual(result);
  expect(() => editorialArtifact({ ...result, files: [make("it")] }, request)).toThrow();
  expect(() => editorialArtifact({ ...result, files: [make("it"), make("it")] }, request)).toThrow(
    "UNEXPECTED_ARTIFACT_PATH",
  );
  expect(() =>
    editorialArtifact(
      { ...result, files: [make("it"), { ...make("en"), content: "changed" }] },
      request,
    ),
  ).toThrow("ARTIFACT_DIGEST_MISMATCH");
});

it("requires a fresh exact-head independent verdict and both required checks", () => {
  const pr = {
    number: 45,
    head: sha,
    draft: false,
    base: "main",
    headRepo: "u/repo",
    namespaceEligible: true,
  };
  expect(reviewKey(pr, "u/repo")).toBe(`45:${sha}`);
  expect(reviewKey({ ...pr, draft: true }, "u/repo")).toBeUndefined();
  expect(reviewKey({ ...pr, headRepo: "someone/fork" }, "u/repo")).toBeUndefined();
  const verdict = {
    decision: "ready",
    head: sha,
    sourcesChecked: 3,
    evidenceDigest: digest("review"),
  };
  const checks = ["check", "evidence-diff"].map((name) => ({
    name,
    conclusion: "success",
    head: sha,
  }));
  expect(reviewReady(verdict, sha, checks)).toEqual(verdict);
  expect(() => reviewReady(verdict, next, checks)).toThrow("STALE_REVIEW");
  expect(() => reviewReady(verdict, sha, checks.slice(1))).toThrow("CHECKS_NOT_READY");
});

it("checks actual IT/EN bodies and package hashes against stable publication identity", async () => {
  const encoder = new TextEncoder();
  const bodies: Record<string, string> = {
    "data/v1/articles.json": "[]",
    "articles/ART-0001/": "Contenuto italiano",
    "en/articles/ART-0001/": "English contents",
  };
  bodies["data/v1/manifest.json"] = JSON.stringify({
    commit: sha,
    files: [{ path: "articles.json", sha256: digest("[]"), bytes: 2 }],
  });
  const input = {
    merge: sha,
    packages: ["articles.json"],
    pages: [
      { path: "articles/ART-0001/", marker: "Contenuto italiano" },
      { path: "en/articles/ART-0001/", marker: "English contents" },
    ],
    containsMerge: async () => false,
    get: async (path: string) => ({
      status: 200,
      body: encoder.encode(bodies[path] ?? "other page"),
    }),
  };
  await expect(verifyPublication(input)).resolves.toMatchObject({ sha });
  await expect(verifyPublication({ ...input, merge: next })).rejects.toThrow(
    "PUBLIC_REVISION_STALE",
  );
  bodies["en/articles/ART-0001/"] = "Generic HTTP 200";
  await expect(verifyPublication(input)).rejects.toThrow("PAGE_MISMATCH");
  bodies["data/v1/articles.json"] = "{}";
  await expect(verifyPublication(input)).rejects.toThrow("PACKAGE_MISMATCH");
});

it("reconciles an uncertain GitHub write and never opens two PRs for the same artifact", async () => {
  const { deliverEditorial } = await import("../../src/automation/delivery.ts");
  const intent = { key: "slot", base: sha, id: "ART-0001" };
  const files = ["it", "en"].map((lang) => ({
    path: `content/articles/ART-0001.${lang}.md`,
    content: lang,
    sha256: digest(lang),
  }));
  const artifact = { jobKey: intent.key, version: 1, base: sha, articleId: intent.id, files };
  let branchCreated = false;
  let pulls = 0;
  let valid = 0;
  const ports = {
    baseHead: async () => sha,
    validatePair: async () => {
      valid += 1;
    },
    observeBranch: async () => (branchCreated ? { base: sha, head: next, files } : undefined),
    createBranchCommit: async () => {
      branchCreated = true;
      throw new Error("LOST_REPLY");
    },
    observePull: async () =>
      pulls ? { number: 7, head: next, base: "main", draft: false } : undefined,
    createPull: async () => {
      pulls += 1;
      throw new Error("LOST_REPLY");
    },
  };
  await expect(deliverEditorial(artifact, intent, ports)).resolves.toEqual({
    kind: "pr_open",
    number: 7,
    head: next,
  });
  await expect(deliverEditorial(artifact, intent, ports)).resolves.toMatchObject({ number: 7 });
  expect(pulls).toBe(1);
  expect(valid).toBe(2);
  await expect(
    deliverEditorial(artifact, intent, {
      ...ports,
      observeBranch: async () => ({ base: sha, head: next, files: [] }),
    }),
  ).rejects.toThrow("BRANCH_RECEIPT_MISMATCH");
});

it("GitHub writer commits only the verified two new article files and refuses other namespaces", async () => {
  const { githubEditorialPorts } = await import("../../src/automation/github-editorial.ts");
  const calls: { path: string; method: string; body: unknown }[] = [];
  const port = githubEditorialPorts({
    repository: "u/repo",
    validatePair: async () => {},
    request: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.endsWith("/git/ref/heads/main")) return { object: { sha } };
      if (method === "GET" && path.endsWith(sha)) return { sha, tree: { sha: next }, parents: [] };
      if (method === "GET" && path.endsWith("?recursive=1")) return { truncated: false, tree: [] };
      if (method === "POST") return { sha: next };
      throw new Error("UNEXPECTED_ROUTE");
    },
  });
  const branch = `research/auto-art-0001-${"c".repeat(20)}`;
  const files = ["it", "en"].map((lang) => ({
    path: `content/articles/ART-0001.${lang}.md`,
    content: lang,
    sha256: digest(lang),
  }));
  const artifact = { version: 1 as const, jobKey: "slot", base: sha, articleId: "ART-0001", files };
  await expect(port.createBranchCommit("main", artifact)).rejects.toThrow("BAD_BRANCH_NAMESPACE");
  await expect(
    port.createBranchCommit(branch, {
      ...artifact,
      files: [
        ...files.slice(0, 1),
        { path: ".github/workflows/ci.yml", content: "en", sha256: digest("en") },
      ],
    }),
  ).rejects.toThrow("WRITER_SCOPE_DENIED");
  expect(calls).toHaveLength(0);
  await port.createBranchCommit(branch, artifact);
  expect(calls.filter((call) => call.method === "POST").map((call) => call.path)).toEqual([
    "/repos/u/repo/git/trees",
    "/repos/u/repo/git/commits",
    "/repos/u/repo/git/refs",
  ]);
  expect(calls.at(-1)?.body).toEqual({ ref: `refs/heads/${branch}`, sha: next });
});

it("validates a bilingual draft against the real corpus and normalizes hashes without publication", async () => {
  const { validateEditorialFiles } = await import("../../src/automation/editorial-validation.ts");
  const { readArticleFiles } = await import("../../src/pipeline/articles.ts");
  const { readDataFiles } = await import("../../src/pipeline/load.ts");
  const { validateDataFiles } = await import("../../src/pipeline/validate.ts");
  const id = "ART-0999";
  const existing = readArticleFiles();
  const { dataset } = validateDataFiles(readDataFiles());
  const files = existing
    .filter((file) => file.path.includes("ART-0010"))
    .map(({ path, text }) => {
      const content = text
        .replace("id: ART-0010", `id: ${id}`)
        .replace(
          / {2}status: ai_verified\n {2}notes:\n {4}- .*\n/,
          "  status: needs_review\n  notes: []\n",
        )
        .replace(/(source_hash|target_hash): "[a-f0-9]+"/g, '$1: "0000000000000000"');
      return { path: path.replace("ART-0010", id), content, sha256: digest(content) };
    });
  const raw = { version: 1 as const, jobKey: "test", base: sha, articleId: id, files };
  const ready = validateEditorialFiles(raw, dataset, existing, sha);
  expect(ready.files).toHaveLength(2);
  expect(ready.files.find((f) => f.path.endsWith(".en.md"))?.content).not.toContain(
    "0000000000000000",
  );
  expect(() => validateEditorialFiles(raw, dataset, existing, next)).toThrow(
    "VALIDATOR_BASE_MISMATCH",
  );
  const forged = {
    ...raw,
    files: raw.files.map((file) => ({
      ...file,
      content: file.content.replace("needs_review", "ai_verified"),
    })),
  };
  expect(() => validateEditorialFiles(forged, dataset, existing, sha)).toThrow();
});

it("keeps acquisition coverage separate from a genuinely empty current ingest queue", async () => {
  const { acquisitionEmpty, nextIngest } = await import("../../src/automation/acquisition.ts");
  const { readArchive } = await import("../../src/pipeline/ingest/archive.ts");
  const { readDataFiles } = await import("../../src/pipeline/load.ts");
  const { repoPath } = await import("../../src/pipeline/paths.ts");
  const { validateDataFiles } = await import("../../src/pipeline/validate.ts");
  const expected = { start: "2026-12-10", end: "2026-12-12", requiredRegistryIds: ["official"] };
  const clean = {
    start: expected.start,
    end: expected.end,
    unresolvedRequiredReads: 0,
    sources: [{ registryId: "official", checkedOn: expected.end, outcome: "complete" }],
  };
  expect(acquisitionEmpty(clean, expected).kind).toBe("verified_empty");
  expect(() => acquisitionEmpty({ ...clean, unresolvedRequiredReads: 1 }, expected)).toThrow();
  expect(() => acquisitionEmpty(clean, { ...expected, requiredRegistryIds: ["other"] })).toThrow(
    "INCOMPLETE_ACQUISITION_COVERAGE",
  );
  const { dataset } = validateDataFiles(readDataFiles());
  const archive = readArchive(repoPath("sources/incremental"));
  expect(nextIngest(archive, dataset, sha, true)).toEqual({ state: "active_pr" });
  expect(nextIngest({ ...archive, sidecars: [] }, dataset, sha, false)).toEqual({ state: "empty" });
});

it("does not pass private material to an AI adapter and closes only on a typed receipt", async () => {
  const { boundedAgent, runNext } = await import("../../src/automation/worker.ts");
  let calls = 0;
  const ask = boundedAgent(
    async () => {
      calls += 1;
      return { title: "Test" };
    },
    {
      inputBytes: 100,
      outputBytes: 100,
      timeoutMs: 1000,
    },
  );
  const signal = new AbortController().signal;
  await expect(
    ask({ dataClass: "private_investigative", payload: "secret" }, signal),
  ).rejects.toThrow("PROVIDER_BOUNDARY_DENIED");
  expect(calls).toBe(0);
  await expect(ask({ dataClass: "public_publishable", payload: "draft" }, signal)).resolves.toEqual(
    { title: "Test" },
  );
  const q = new LocalQueue(":memory:");
  try {
    q.enqueue("review", "pr-head", 0);
    await expect(
      runNext({
        queue: q,
        lane: "review",
        leaseMs: 500,
        clock: () => 1,
        execute: async () => ({ kind: "review_persisted", number: 42, comment: 123, head: sha }),
      }),
    ).resolves.toBe("completed");
    expect(q.snapshot()[0]).toMatchObject({ state: "completed" });
  } finally {
    q.db.close();
  }
});

it("Responses adapter reserves budget, requires an actual search and never connects in test", async () => {
  const { responsesAdapter } = await import("../../src/automation/responses-adapter.ts");
  const calls: unknown[] = [];
  let allowed = false;
  let search = false;
  const adapter = responsesAdapter({
    apiKey: "test-placeholder",
    model: "test-model",
    instructions: "Return one approved shape.",
    schemaName: "test_contract",
    jsonSchema: { type: "object", properties: {}, additionalProperties: false, required: [] },
    maxOutputTokens: 100,
    requireWebSearch: true,
    reserve: async () => allowed,
    send: async (url, init) => {
      expect(url).toBe("https://api.openai.com/v1/responses");
      calls.push(JSON.parse(String(init?.body)));
      return Response.json({
        status: "completed",
        output: [
          ...(search ? [{ type: "web_search_call", status: "completed" }] : []),
          { type: "message", status: "completed", content: [{ type: "output_text", text: "{}" }] },
        ],
      });
    },
  });
  const signal = new AbortController().signal;
  await expect(adapter({}, signal)).rejects.toThrow("PROVIDER_BUDGET_DENIED");
  expect(calls).toHaveLength(0);
  allowed = true;
  await expect(adapter({}, signal)).rejects.toThrow("PROVIDER_SEARCH_NOT_OBSERVED");
  search = true;
  await expect(adapter({}, signal)).resolves.toEqual({});
  expect(calls[0]).toMatchObject({ store: false, max_tool_calls: 5, max_output_tokens: 100 });
});

it("persistent budget rejects duplicate calls and an amount over the cap", () => {
  const q = new LocalQueue(":memory:");
  try {
    expect(q.reserveBudget("2026-12-12", "job:attempt:1", 50, 100)).toBe(true);
    expect(q.reserveBudget("2026-12-12", "job:attempt:1", 50, 100)).toBe(false);
    expect(q.reserveBudget("2026-12-12", "job:attempt:2", 51, 100)).toBe(false);
    expect(q.reserveBudget("2026-12-12", "job:attempt:2", 50, 100)).toBe(true);
    expect(q.reserveBudget("2026-12-13", "job:attempt:3", 50, 100)).toBe(true);
  } finally {
    q.db.close();
  }
});

it("retains the exact private artifact across a worker crash and rejects stale-fence writes", () => {
  const q = new LocalQueue(":memory:");
  try {
    q.enqueue("editorial", "job", 0);
    const old = q.claim("editorial", 0, 1);
    if (!old) throw new Error("Missing first lease");
    expect(q.saveArtifact(old, 0, { it: "Draft" })).toBe(true);
    const current = q.claim("editorial", 1, 10);
    if (!current) throw new Error("Missing successor");
    expect(q.saveArtifact(old, 1, { it: "Different" })).toBe(false);
    expect(q.readArtifact(current, 1)).toEqual({ it: "Draft" });
    expect(q.saveArtifact(current, 1, { it: "Different" })).toBe(false);
    expect(q.readArtifact(old, 1)).toBeUndefined();
  } finally {
    q.db.close();
  }
});

it("proves exact-head C receipt without counting an Actions bot or an older ready handoff", async () => {
  const { readReviewReceipt } = await import("../../src/automation/review-receipt.ts");
  const input = {
    pr: 1,
    expectedOwner: "maintainer",
    head: sha,
    verdict: { decision: "ready", head: sha, sourcesChecked: 2, evidenceDigest: digest("review") },
    checks: ["check", "evidence-diff"].map((name) => ({ name, conclusion: "success", head: sha })),
  };
  const clean = {
    author: "maintainer",
    id: 1,
    createdAt: "2026-12-12T00:00:00Z",
    body: `OEM Task C | Review & Fix\n${sha}\nREADY_FOR_D`,
  };
  expect(readReviewReceipt({ ...input, comments: [clean] })).toMatchObject({ comment: 1 });
  expect(() =>
    readReviewReceipt({
      ...input,
      comments: [{ ...clean, author: "github-actions[bot]" }],
    }),
  ).toThrow("C_HANDOFF_NOT_PERSISTED");
  expect(() =>
    readReviewReceipt({
      ...input,
      comments: [
        clean,
        { ...clean, id: 2, body: `OEM Task C | Review & Fix\n${sha}\nPENDING_CHECKS` },
      ],
    }),
  ).toThrow("C_HANDOFF_NOT_READY");
});

it("advances the cutoff only with byte-level proof from a merge contained in main", async () => {
  const { cutoffAfterMerge, validateArchiveCandidate } = await import(
    "../../src/automation/acquisition.ts"
  );
  const { readArchive } = await import("../../src/pipeline/ingest/archive.ts");
  const { repoPath } = await import("../../src/pipeline/paths.ts");
  const archive = readArchive(repoPath("sources/incremental"));
  const archived = archive.sidecars.find((s) => s.proposals.schema_version === "1.1");
  if (!archived) throw new Error("Missing sidecar fixture");
  const source = archived.proposals.source;
  const item = {
    version: 1,
    base: sha,
    reportPath: source.file,
    markdown: archive.markdown.get(source.file),
    sidecar: JSON.stringify(archived.proposals),
  };
  const expected = {
    base: sha,
    sourceNumber: source.code.slice(1),
    mergedCutoff: "2026-01-01",
    windowEnd: "2026-12-12",
    existingPaths: new Set<string>(),
  };
  const prior = validateArchiveCandidate(item, expected);
  expect(() =>
    validateArchiveCandidate(item, {
      ...expected,
      existingPaths: new Set([source.file]),
    }),
  ).toThrow("ARCHIVE_IMMUTABLE");
  const receipt = {
    last: expected.mergedCutoff,
    proposed: prior.proposedCutoff,
    merge: next,
    mainContainsMerge: true,
    expectedArtifacts: prior.files,
    archivedAtMerge: prior.files,
  };
  expect(cutoffAfterMerge(receipt)).toBe(source.created_at);
  expect(() => cutoffAfterMerge({ ...receipt, mainContainsMerge: false })).toThrow(
    "ARCHIVE_MERGE_NOT_VERIFIED",
  );
  expect(() => cutoffAfterMerge({ ...receipt, archivedAtMerge: [] })).toThrow(
    "ARCHIVED_CONTENT_MISMATCH",
  );
});

it("reconciles an uncertain C comment without impersonating a maintainer or posting on stale HEAD", async () => {
  const { persistReview } = await import("../../src/automation/review-run.ts");
  type Snapshot = Awaited<ReturnType<Parameters<typeof persistReview>[0]["read"]>>;
  const inventory = digest("paths and blob shas");
  const current: Snapshot = {
    head: sha,
    draft: false,
    eligibleDiff: true,
    policyBlock: false,
    authorIdentity: "owner",
    inventoryDigest: inventory,
    comments: [],
    checks: ["check", "evidence-diff"].map((name) => ({ name, conclusion: "success", head: sha })),
  };
  let writes = 0;
  let comments: Snapshot["comments"] = [];
  const input = {
    pr: 1,
    head: sha,
    reviewedInventoryDigest: inventory,
    expectedOwner: "owner",
    verdict: {
      decision: "ready",
      head: sha,
      sourcesChecked: 2,
      evidenceDigest: digest("review report"),
    },
    signal: new AbortController().signal,
    read: async () => ({ ...current, comments }),
    post: async (body: string) => {
      writes += 1;
      comments = [{ author: "owner", id: 5, createdAt: "2026-12-12T00:00:00Z", body }];
      throw new Error("UNCERTAIN_WRITE");
    },
  };
  await expect(
    persistReview({ ...input, read: async () => ({ ...current, authorIdentity: "bot" }) }),
  ).rejects.toThrow("REVIEW_IDENTITY_UNAUTHORIZED");
  await expect(
    persistReview({ ...input, read: async () => ({ ...current, head: next }) }),
  ).rejects.toThrow("REVIEW_SNAPSHOT_CHANGED");
  expect(writes).toBe(0);
  await expect(persistReview(input)).resolves.toMatchObject({ comment: 5 });
  await expect(persistReview(input)).resolves.toMatchObject({ comment: 5 });
  expect(writes).toBe(1);
});

it("reconciles an archive PR on the same assigned source and refuses a changed package", async () => {
  const { archiveRun } = await import("../../src/automation/archive-run.ts");
  const { readArchive } = await import("../../src/pipeline/ingest/archive.ts");
  const { repoPath } = await import("../../src/pipeline/paths.ts");
  const archive = readArchive(repoPath("sources/incremental"));
  const archived = archive.sidecars.find((s) => s.proposals.schema_version === "1.1");
  if (!archived) throw new Error("Missing archive fixture");
  const source = archived.proposals.source;
  const raw = {
    version: 1,
    base: sha,
    reportPath: source.file,
    markdown: archive.markdown.get(source.file),
    sidecar: JSON.stringify(archived.proposals),
  };
  const expected = {
    base: sha,
    sourceNumber: source.code.slice(1),
    mergedCutoff: "2026-01-01",
    windowEnd: "2026-12-12",
    existingPaths: new Set<string>(),
  };
  type Writer = Parameters<typeof archiveRun>[2];
  let files: Awaited<ReturnType<Writer["observe"]>> | undefined;
  let opens = 0;
  const port: Writer = {
    baseHead: async () => sha,
    observe: async () => files,
    create: async (_branch, _base, staged) => {
      files = { base: sha, head: next, files: staged };
    },
    observePr: async () =>
      opens ? { number: 44, head: next, base: "main", draft: false } : undefined,
    openPr: async () => {
      opens += 1;
      throw new Error("LOST_REPLY");
    },
  };
  const signal = new AbortController().signal;
  await expect(archiveRun(raw, expected, port, signal)).resolves.toMatchObject({ number: 44 });
  await expect(archiveRun(raw, expected, port, signal)).resolves.toMatchObject({ number: 44 });
  await expect(
    archiveRun({ ...raw, markdown: `${raw.markdown}\nchanged` }, expected, port, signal),
  ).rejects.toThrow("ARCHIVE_BRANCH_UNVERIFIED");
  expect(opens).toBe(1);
});

it("replays B after a simulated writer interruption without repeating the model request", async () => {
  const { editorialRun } = await import("../../src/automation/editorial-run.ts");
  const { readArticleFiles } = await import("../../src/pipeline/articles.ts");
  const { readDataFiles } = await import("../../src/pipeline/load.ts");
  const { validateDataFiles } = await import("../../src/pipeline/validate.ts");
  const { dataset } = validateDataFiles(readDataFiles());
  const files = readArticleFiles();
  const id = "ART-0999";
  const article = (lang: string) => {
    const file = files.find((f) => f.path.endsWith(`ART-0010.${lang}.md`));
    if (!file) throw new Error("Missing test corpus");
    return file.text
      .replace("id: ART-0010", `id: ${id}`)
      .replace(
        / {2}status: ai_verified\n {2}notes:\n {4}- .*\n/,
        "  status: needs_review\n  notes: []\n",
      );
  };
  const q = new LocalQueue(":memory:");
  try {
    let calls = 0;
    let now = 0;
    let fail = true;
    type Writer = Parameters<typeof editorialRun>[0]["writer"];
    let receipt: Awaited<ReturnType<Writer["observeBranch"]>>;
    let pr = false;
    const writer: Writer = {
      baseHead: async () => sha,
      observeBranch: async () => receipt,
      createBranchCommit: async (_branch, artifact) => {
        if (fail) throw new Error("FICTIONAL_WRITER_OUTAGE");
        receipt = { base: sha, head: next, files: artifact.files };
      },
      observePull: async () =>
        pr ? { number: 12, head: next, base: "main", draft: false } : undefined,
      createPull: async () => {
        pr = true;
      },
    };
    q.enqueue("editorial", "job", now);
    const first = q.claim("editorial", now, 10);
    if (!first) throw new Error("Missing first lease");
    const run = {
      signal: new AbortController().signal,
      clock: () => now,
      queue: q,
      intent: { key: "job", base: sha, id },
      trusted: { base: sha, dataset, files },
      generate: async () => {
        calls += 1;
        return { it: article("it"), en: article("en") };
      },
      writer,
    };
    await expect(editorialRun({ ...run, lease: first })).rejects.toThrow("FICTIONAL_WRITER_OUTAGE");
    fail = false;
    now = 10;
    const recovered = q.claim("editorial", now, 10);
    if (!recovered) throw new Error("Missing replacement lease");
    const output = await editorialRun({ ...run, lease: recovered });
    expect(output).toMatchObject({ kind: "pr_open", number: 12 });
    expect(calls).toBe(1);
    expect(q.complete(recovered, now, output)).toBe(true);
  } finally {
    q.db.close();
  }
});

it("does not print withheld IDs or accept leaked event rows on a healthy deploy", async () => {
  const { verifyWithheldEvent } = await import("../../src/automation/publication.ts");
  const enc = new TextEncoder();
  const id = "EXT-TEST";
  const evidence = (events: string) => ({
    merge: sha,
    eventId: id,
    repositoryPublicId: true as const,
    containsMerge: async () => false,
    get: async (path: string) => {
      if (path === "data/v1/manifest.json")
        return {
          status: 200,
          body: enc.encode(
            JSON.stringify({
              commit: sha,
              files: [{ path: "events.json", bytes: events.length, sha256: digest(events) }],
            }),
          ),
        };
      if (path === "data/v1/events.json") return { status: 200, body: enc.encode(events) };
      return { status: 404, body: enc.encode("missing") };
    },
  });
  const ok = await verifyWithheldEvent(evidence("[]"));
  expect(ok.kind).toBe("withheld_verified");
  expect(JSON.stringify(ok)).not.toContain(id);
  await expect(verifyWithheldEvent(evidence(JSON.stringify([{ id }])))).rejects.toThrow(
    "WITHHELD_EVENT_LISTED",
  );
});
