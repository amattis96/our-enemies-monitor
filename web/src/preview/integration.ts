import type { AstroIntegration } from "astro";

/**
 * Preview of articles that are not public, for whoever writes or verifies them.
 * The page is not in `src/pages`: this adds it to the local development server
 * only. A build has no such route, whatever its mode or environment, and nothing
 * else on the site reads drafts, so exports, feeds, sitemap and search never see one.
 * `pnpm check:seo` looks for withheld articles in the built files as well.
 */
export function draftPreview(environment = process.env): AstroIntegration {
  return {
    name: "oem-draft-preview",
    hooks: {
      "astro:config:setup": ({ command, injectRoute }) => {
        if (command !== "dev" || environment.CI) return;
        injectRoute({
          pattern: "/[...lang]/preview/[id]",
          entrypoint: new URL("./draft.astro", import.meta.url),
        });
      },
    },
  };
}
