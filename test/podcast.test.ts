import { describe, expect, it } from "vitest";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { loadPublishedArticles } from "../src/site/articles.ts";
import { demoteHeadings, podcastFiles } from "../src/site/podcast.ts";

const articles = loadPublishedArticles(validateDataFiles(readDataFiles()).dataset);
const files = podcastFiles(articles);

describe("podcast export", () => {
  it("writes one file per kind and language", () => {
    expect(files.map((f) => f.name)).toEqual([
      "oem-inchieste.it.md",
      "oem-politiche.it.md",
      "oem-inchieste.en.md",
      "oem-politiche.en.md",
    ]);
  });

  it("holds only published articles, never a demo fixture", () => {
    const published = new Set(articles.filter((a) => !a.fixture).map((a) => a.id));
    for (const file of files) {
      const ids = [...file.text.matchAll(/^\*((?:ART|POL)-[\w-]+) · /gm)].map((m) => m[1] ?? "");
      expect(ids).toHaveLength(file.count);
      for (const id of ids) expect(published).toContain(id);
      expect(file.text).not.toContain("ART-DEMO");
    }
  });

  it("moves headings down but leaves fenced blocks alone", () => {
    expect(demoteHeadings("## A\n```\n# not a heading\n```")).toBe(
      "### A\n```\n# not a heading\n```",
    );
  });
});
