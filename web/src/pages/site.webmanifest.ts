import { webManifest } from "../../../src/site/app-icons.ts";
import { assetHref } from "../lib/links.ts";

export function GET(): Response {
  return new Response(JSON.stringify(webManifest(assetHref)), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
