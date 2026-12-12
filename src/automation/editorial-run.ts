import { z } from "zod";
import type { Dataset } from "../model/index.ts";
import type { ArticleFile } from "../pipeline/articles.ts";
import { digest, editorialArtifact } from "./contracts.ts";
import { deliverEditorial, type EditorialIntent, type EditorialPorts } from "./delivery.ts";
import { validateEditorialFiles } from "./editorial-validation.ts";
import type { Lease, LocalQueue } from "./state.ts";
import { RunFailure } from "./worker.ts";

const Draft = z.strictObject({
  it: z.string().min(20).max(150_000),
  en: z.string().min(20).max(150_000),
});

export async function editorialRun(input: {
  lease: Lease;
  signal: AbortSignal;
  clock: () => number;
  queue: Pick<LocalQueue, "readArtifact" | "saveArtifact">;
  intent: EditorialIntent;
  trusted: { base: string; dataset: Dataset; files: ArticleFile[] };
  generate: (signal: AbortSignal) => Promise<unknown>;
  writer: Omit<EditorialPorts, "validatePair">;
}) {
  const { lease, signal, queue, clock, intent, trusted } = input;
  if (lease.lane !== "editorial" || lease.key !== intent.key || trusted.base !== intent.base)
    throw new RunFailure("EDITORIAL_JOB_MISMATCH", false);
  signal.throwIfAborted();
  let stored = queue.readArtifact(lease, clock());
  if (!stored) {
    const body = Draft.parse(await input.generate(signal));
    signal.throwIfAborted();
    const raw = editorialArtifact(
      {
        version: 1,
        jobKey: intent.key,
        base: intent.base,
        articleId: intent.id,
        files: Object.entries(body).map(([lang, content]) => ({
          path: `content/articles/${intent.id}.${lang}.md`,
          content,
          sha256: digest(content),
        })),
      },
      intent,
    );
    stored = validateEditorialFiles(raw, trusted.dataset, trusted.files, trusted.base);
    if (!queue.saveArtifact(lease, clock(), stored))
      throw new RunFailure("EDITORIAL_ARTIFACT_FENCE", false);
  }
  signal.throwIfAborted();
  // Revalidate saved artifacts; never ask the model to reproduce bytes after
  // a partial outcome on GitHub.
  return deliverEditorial(stored, intent, {
    ...input.writer,
    validatePair: async (artifact) => {
      signal.throwIfAborted();
      const checked = validateEditorialFiles(
        artifact,
        trusted.dataset,
        trusted.files,
        trusted.base,
      );
      if (
        checked.files.some(
          (f) => !artifact.files.some((p) => p.path === f.path && p.sha256 === f.sha256),
        )
      )
        throw new RunFailure("EDITORIAL_ARTIFACT_CHANGED", false);
    },
  });
}
