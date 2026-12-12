import { z } from "zod";
import { digest } from "./contracts.ts";
import type { BranchReceipt, EditorialPorts, PullReceipt } from "./delivery.ts";

const sha = z.string().regex(/^[a-f0-9]{40}$/);
const commitInfo = z.object({
  sha,
  tree: z.object({ sha }),
  parents: z.array(z.object({ sha })),
});
const refInfo = z.object({ object: z.object({ sha }) });
const shaInfo = z.object({ sha });
const pull = z.object({
  number: z.number().int().positive(),
  head: z.object({ sha, ref: z.string() }),
  base: z.object({ ref: z.string() }),
  draft: z.boolean(),
});
const names = /^(?:[a-zA-Z0-9_.-]+)\/(?:[a-zA-Z0-9_.-]+)$/;
const branchName = /^research\/auto-art-[0-9]{4}-[a-f0-9]{20}$/;
const paths = /^content\/articles\/ART-[0-9]{4}\.(it|en)\.md$/;

type Request = (path: string, method?: "GET" | "POST", body?: unknown) => Promise<unknown>;
type Article = Parameters<EditorialPorts["validatePair"]>[0];

export function githubEditorialPorts(input: {
  repository: string;
  request: Request;
  validatePair: EditorialPorts["validatePair"];
}): EditorialPorts {
  if (!names.test(input.repository)) throw new Error("BAD_REPOSITORY");
  const prefix = `/repos/${input.repository}`;
  function scopedBranch(branch: string) {
    if (!branchName.test(branch)) throw new Error("BAD_BRANCH_NAMESPACE");
    return branch;
  }
  function call(path: string, body?: unknown) {
    return input.request(`${prefix}${path}`, body === undefined ? "GET" : "POST", body);
  }
  const baseHead = async () => refInfo.parse(await call("/git/ref/heads/main")).object.sha;
  const observePull = async (branch: string): Promise<PullReceipt | undefined> => {
    const owner = input.repository.split("/")[0];
    const query = new URLSearchParams({
      state: "all",
      head: `${owner}:${scopedBranch(branch)}`,
      base: "main",
    });
    const data = z.array(pull.extend({ state: z.string() })).parse(await call(`/pulls?${query}`));
    const matches = data.filter((p) => p.head.ref === branch);
    if (!matches.length) return undefined;
    if (matches.length !== 1 || matches[0]?.state !== "open") throw new Error("PULL_ALREADY_USED");
    const p = matches[0];
    return { number: p.number, head: p.head.sha, base: p.base.ref, draft: p.draft };
  };
  return {
    validatePair: input.validatePair,
    baseHead,
    observePull,
    async observeBranch(branch): Promise<BranchReceipt | undefined> {
      // The transport alone classifies an expected ref 404 as no such branch.
      const rawRef = await call(`/git/ref/heads/${scopedBranch(branch)}`);
      if (rawRef === undefined) return undefined;
      const head = refInfo.parse(rawRef).object.sha;
      const info = commitInfo.parse(await call(`/git/commits/${head}`));
      const base = info.parents[0]?.sha;
      if (info.sha !== head || !base || info.parents.length !== 1)
        throw new Error("UNEXPECTED_PARENTS");
      const schema = z.object({
        ahead_by: z.literal(1),
        behind_by: z.literal(0),
        files: z
          .array(
            z.object({
              filename: z.string().regex(paths),
              status: z.literal("added"),
              sha,
            }),
          )
          .length(2),
      });
      const compared = schema.parse(await call(`/compare/${base}...${head}`));
      const files = await Promise.all(
        compared.files.map(async (file) => {
          const blob = z
            .object({
              encoding: z.literal("base64"),
              content: z.string().max(800_000),
              sha,
            })
            .parse(await call(`/git/blobs/${file.sha}`));
          if (blob.sha !== file.sha) throw new Error("WRONG_BLOB");
          return { path: file.filename, sha256: digest(Buffer.from(blob.content, "base64")) };
        }),
      );
      return { base, head, files };
    },
    async createBranchCommit(branch, artifact) {
      scopedBranch(branch);
      // Recheck the namespace of every file independently of the caller.
      const expected = new Set(
        ["it", "en"].map((lang) => `content/articles/${artifact.articleId}.${lang}.md`),
      );
      if (
        artifact.files.length !== 2 ||
        artifact.files.some(
          (f) => !paths.test(f.path) || !expected.delete(f.path) || digest(f.content) !== f.sha256,
        )
      )
        throw new Error("WRITER_SCOPE_DENIED");
      if ((await baseHead()) !== artifact.base) throw new Error("STALE_BASE");
      const base = commitInfo.parse(await call(`/git/commits/${artifact.base}`));
      if (base.sha !== artifact.base) throw new Error("WRONG_BASE");
      const listed = z
        .object({
          truncated: z.literal(false),
          tree: z.array(z.object({ path: z.string() })),
        })
        .parse(await call(`/git/trees/${base.tree.sha}?recursive=1`));
      const existing = new Set(listed.tree.map(({ path }) => path));
      if (artifact.files.some((f) => existing.has(f.path)))
        throw new Error("ARTICLE_ID_ALREADY_USED");

      const tree = shaInfo.parse(
        await call("/git/trees", {
          base_tree: base.tree.sha,
          tree: artifact.files.map((file) => ({
            path: file.path,
            mode: "100644",
            type: "blob",
            content: file.content,
          })),
        }),
      );
      const commit = shaInfo.parse(
        await call("/git/commits", {
          message: `content: propose bilingual ${artifact.articleId}`,
          tree: tree.sha,
          parents: [artifact.base],
        }),
      );
      if ((await baseHead()) !== artifact.base) throw new Error("STALE_BASE");
      await call("/git/refs", { ref: `refs/heads/${branch}`, sha: commit.sha });
    },
    async createPull(branch, artifact: Article) {
      scopedBranch(branch);
      if ((await baseHead()) !== artifact.base) throw new Error("STALE_BASE");
      await call("/pulls", {
        title: `content: propose ${artifact.articleId} (IT/EN)`,
        body: "Consegna bilingue. Richiede verifica indipendente e check obbligatori; non implica approvazione.",
        base: "main",
        head: branch,
        draft: false,
      });
    },
  };
}

export function githubRequest(token: string): Request {
  if (!token.trim()) throw new Error("GITHUB_WRITER_NOT_CONFIGURED");
  return async (path, method = "GET", body) => {
    if (!path.startsWith("/repos/") || path.startsWith("//"))
      throw new Error("GITHUB_ROUTE_DENIED");
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };
    const response = await fetch(new URL(path, "https://api.github.com"), {
      headers,
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: "error",
      signal: AbortSignal.timeout(25_000),
    });
    if (
      response.status === 404 &&
      method === "GET" &&
      /\/git\/ref\/heads\/research\/auto-art-[0-9]{4}-[a-f0-9]{20}$/.test(path)
    )
      return undefined;
    if (!response.ok) throw new Error(`GITHUB_${method}_${response.status}`);
    return response.json();
  };
}
