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
