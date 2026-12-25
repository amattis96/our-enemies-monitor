import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../src/pipeline/paths.ts";
import { breadcrumbJsonLd, hypothesisJsonLd } from "../src/site/jsonld.ts";
import {
  clampText,
  DESCRIPTION_MAX,
  documentTitle,
  hypothesisDescription,
  TITLE_MAX,
} from "../src/site/page-metadata.ts";

const read = (file: string) => readFileSync(path.join(REPO_ROOT, file), "utf8");
const hypothesis = JSON.parse(read("data/hypotheses/H01.json"));

describe("page metadata", () => {
  it("shortens at a word boundary and marks the cut", () => {
    expect(clampText("alfa beta", 20)).toBe("alfa beta");
    const cut = clampText("alfa beta gamma delta epsilon", 18);
    expect(cut).toBe("alfa beta gamma…");
    expect(cut.length).toBeLessThanOrEqual(18);
  });

  it("keeps titles within the limit and the record's own name first", () => {
    expect(documentTitle("Our Enemies Monitor")).toBe("Our Enemies Monitor");
    expect(documentTitle("GRU")).toBe("GRU · Our Enemies Monitor");
    const long = documentTitle("Titolo molto lungo ".repeat(10));
    expect(long.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(long.startsWith("Titolo molto lungo")).toBe(true);
  });

  it("never lets shortening remove the open-hypothesis caveat", () => {
    const long = { ...hypothesis, question: { it: "parola ".repeat(80), en: "word ".repeat(80) } };
    for (const lang of ["it", "en"] as const) {
      const text = hypothesisDescription(long, lang);
      expect(text.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
      expect(text).toMatch(/E5.*(non un fatto accertato|not an established fact)/);
    }
  });

  it("describes a hypothesis as an unproven question in JSON-LD", () => {
    const ld = hypothesisJsonLd({ lang: "it", pageUrl: "https://example.org/h/", hypothesis });
    expect(ld["@type"]).toBe("CreativeWork");
    expect(ld.name).toContain("non dimostrata");
    expect(ld.abstract).toContain("non è un fatto accertato");
    const crumbs = breadcrumbJsonLd([
      { name: "A", url: "u1" },
      { name: "B", url: "u2" },
    ]);
    expect(crumbs.itemListElement.map((i) => i.position)).toEqual([1, 2]);
  });
});

describe("shared layout regressions", () => {
  it("keeps the citation block from widening the page", () => {
    const cite = read("web/src/components/CiteThisPage.astro");
    expect(cite).toContain("grid-cols-1");
    expect(cite.match(/<pre class="[^"]*whitespace-pre-wrap/g)).toHaveLength(2);
  });

  it("names the search button at every width", () => {
    const css = read("web/src/styles/shell.css");
    const rule = css.match(/\.search-trigger-label \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).not.toContain("display: none");
  });

  it("gives every page a raster preview image", () => {
    expect(read("web/src/layouts/Base.astro")).toContain('assetHref("og-default.png")');
    expect(
      readFileSync(path.join(REPO_ROOT, "web/public/og-default.png")).subarray(1, 4).toString(),
    ).toBe("PNG");
  });
});
