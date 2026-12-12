import { z } from "zod";
import { digest } from "./contracts.ts";

const manifestSchema = z.object({
  commit: z.string().regex(/^[a-f0-9]{40}$/),
  files: z.array(
    z.object({
      path: z.string(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      bytes: z.number().int().nonnegative(),
    }),
  ),
});

export interface PublicPage {
  path: string;
  // Marker is from the expected trusted build, not from the remote response.
  marker: string;
}

export async function verifyPublication(input: {
  merge: string;
  packages: string[];
  pages: PublicPage[];
  get: (path: string) => Promise<{ status: number; body: Uint8Array }>;
  containsMerge: (published: string, merged: string) => Promise<boolean>;
}) {
  if (!input.packages.length || !input.pages.length) throw new Error("NO_EXPECTED_PUBLIC_OUTPUT");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const start = await input.get("data/v1/manifest.json");
  if (start.status !== 200) throw new Error("MANIFEST_UNAVAILABLE");
  const manifest = manifestSchema.parse(JSON.parse(decoder.decode(start.body)));
  if (manifest.commit !== input.merge && !(await input.containsMerge(manifest.commit, input.merge)))
    throw new Error("PUBLIC_REVISION_STALE");
  for (const path of input.packages) {
    if (!/^[a-zA-Z0-9_/-]+\.json$/.test(path) || path.startsWith("/") || path.includes("//"))
      throw new Error("BAD_PACKAGE");
    const entries = manifest.files.filter((file) => file.path === path);
    const expected = entries.length === 1 ? entries[0] : undefined;
    if (!expected) throw new Error("PACKAGE_NOT_LISTED");
    const response = await input.get(`data/v1/${path}`);
    if (
      response.status !== 200 ||
      response.body.byteLength !== expected.bytes ||
      digest(response.body) !== expected.sha256
    )
      throw new Error("PACKAGE_MISMATCH");
  }
  for (const { path, marker } of input.pages) {
    if (!/^(en\/)?(articles|events)\/[A-Z0-9-]+\/$/.test(path) || marker.length < 8)
      throw new Error("BAD_PAGE_EXPECTATION");
    const response = await input.get(path);
    if (response.status !== 200 || !decoder.decode(response.body).includes(marker))
      throw new Error("PAGE_MISMATCH");
  }
  const end = await input.get("data/v1/manifest.json");
  if (end.status !== 200 || digest(start.body) !== digest(end.body))
    throw new Error("PUBLIC_REVISION_CHANGED");
  return { sha: manifest.commit, evidenceDigest: digest(start.body) };
}
