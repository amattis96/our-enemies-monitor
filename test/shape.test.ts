import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { squirclePath } from "../web/src/lib/squircle.ts";

describe("rounded corners", () => {
  it("use radius tokens, so that every one is a superellipse of the right size", () => {
    const literal = globSync("web/src/**/*.{css,astro}").flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/border-radius:\s*([^;]+);/g)]
        .map((match) => match[1] ?? "")
        .filter(
          (value) =>
            !/^(50%|(var\(--radius-(1|2|3|panel|icon|pill|frame|well|sheet|leaf)\)|0| )+)$/.test(
              value,
            ),
        )
        .map((value) => `${file}: ${value}`),
    );
    expect(literal).toEqual([]);
  });

  it("frames no box without a radius and joins no tiles with hairlines", () => {
    const styles = (file: string) => {
      const text = readFileSync(file, "utf8");
      const css = file.endsWith(".astro")
        ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n")
        : text;
      return css.replace(/\/\*[\s\S]*?\*\//g, "");
    };
    const files = globSync("web/src/**/*.{css,astro}");
    const broken = files.flatMap((file) =>
      [...styles(file).matchAll(/([^{};]+)\{([^{}]*)\}/g)]
        .filter(([, , body = ""]) => {
          const framed = /(^|[\s;])border: *[1-9][\d.]*px/.test(body);
          return (framed && !body.includes("radius")) || /[\s;]gap: *1px/.test(body);
        })
        .map(([, selector = ""]) => `${file}: ${selector.trim()}`),
    );
    expect(broken).toEqual([]);
  });

  it("keeps every table inside a panel", () => {
    const loose = globSync("web/src/**/*.{astro,tsx}").filter((file) => {
      const text = readFileSync(file, "utf8");
      const count = (pattern: RegExp) => text.match(pattern)?.length ?? 0;
      return count(/<table[\s>]/g) > count(/class(Name)?="table-wrap/g);
    });
    expect(loose).toEqual([]);
  });

  it("nests the board surfaces around one centre", () => {
    const css = readFileSync("docs/design/tokens.css", "utf8");
    const token = (name: string) => css.match(new RegExp(`--${name}: ([^;]+);`))?.[1] ?? "";
    const px = (name: string) => Number.parseFloat(token(name));
    expect(token("nest-well")).toBe("calc(var(--nest-frame) - var(--board-frame-width))");
    expect(token("nest-sheet")).toBe("calc(var(--nest-well) - var(--board-gap))");
    expect(token("nest-leaf")).toBe("calc(var(--nest-sheet) - var(--sheet-gap))");
    const gaps = px("board-frame-width") + px("board-gap") + px("sheet-gap");
    expect(px("nest-frame") - gaps).toBeGreaterThan(0);
  });

  it("draws a closed superellipse in SVG and clamps the radius", () => {
    expect(squirclePath(0, 0, 40, 20, 10)).toBe(
      "M0 10c0 -7.09 2.91 -10 10 -10h20c7.09 0 10 2.91 10 10v0c0 7.09 -2.91 10 -10 10h-20c-7.09 0 -10 -2.91 -10 -10z",
    );
    expect(squirclePath(0, 0, 40, 20, 99)).toBe(squirclePath(0, 0, 40, 20, 10));
  });

  it("paints no layer on a box that gives up its frame", () => {
    // In Safari corners.css draws the border again, in the border colour: with
    // `border: 0` that is the ink, and a box without a frame got a thick dark ring.
    const corners = readFileSync("web/src/styles/corners.css", "utf8");
    const bare = [...corners.matchAll(/([^{}]+)\{\s*content: none;\s*\}/g)].map((m) => m[1]).join();
    const painted = /.*\.(card|rows|notice|callout|limits|lab-card|record-footer)\b(.*)$/s;
    const removed = globSync("web/src/styles/*.css").flatMap((file) =>
      [
        ...readFileSync(file, "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .matchAll(/([^{};]+)\{([^{}]*)\}/g),
      ]
        .map(([, selector = "", body = ""]) => ({ selector: selector.trim(), body }))
        .filter(({ selector, body }) => {
          // The box itself, alone or in an :is() list, not something inside it.
          const after = (painted.exec(selector)?.[2] ?? " ").replace(/^[^()]*\)/, "");
          return !/[\s>:]/.test(after) && /(^|\s)border: *(0|none);/.test(body);
        })
        .map(({ selector }) => selector),
    );
    // A new one needs its own rule in corners.css: then add it here.
    expect(removed).toEqual([".card .rows", ".detail-body > :is(.figure.card, .dossier-table)"]);
    for (const box of [".card .rows", ".detail-body > .card"])
      for (const layer of ["::before", "::after"]) expect(bare).toContain(box + layer);
    // The build empties the shorthand, and the mask would stay.
    expect(corners).not.toMatch(/mask-box-image:/);
    // A scrolling table would clip the layers and lose its border.
    expect(corners).not.toMatch(/\.card:not\((?![^)]*\.table-wrap)/);
  });

  it("keeps the border of the cards that clip their content in Safari", () => {
    // `overflow: hidden` cuts the layer that draws the border: corners.css masks the box.
    const files = globSync("web/src/**/*.{css,astro}").map((file) => readFileSync(file, "utf8"));
    const corners = readFileSync("web/src/styles/corners.css", "utf8");
    const masked = /([^{}]+)\{\s*overflow: visible !important;/.exec(corners)?.[1] ?? "";
    const cards = new Set(
      files.flatMap((text) =>
        [...text.matchAll(/class(?::list)?=(?:"|\{\[")([\w -]+)"/g)]
          .map((match) => (match[1] ?? "").split(" "))
          .filter((names) => names.includes("card"))
          .flat(),
      ),
    );
    const clipped = files.flatMap((text) =>
      [...text.matchAll(/(?:^|\n)\s*\.([\w-]+) \{([^{}]*)\}/g)]
        .filter(([, name = "", body = ""]) => cards.has(name) && /overflow: hidden/.test(body))
        .map(([, name = ""]) => name),
    );
    expect(new Set(clipped)).toEqual(new Set(["dossier-hero", "podcast-card", "question"]));
    for (const name of clipped) expect(masked).toContain(`.${name}`);
  });

  it("anchors every painted layer to its own box", () => {
    const css = readFileSync("web/src/styles/corners.css", "utf8");
    const selectors = (marker: string) => {
      const block =
        css
          .slice(0, css.indexOf(marker))
          .split(/:(?:is|where)\(\n/)
          .at(-1) ?? "";
      return block
        .slice(0, block.lastIndexOf("\n  )"))
        .split(/,\n/)
        .map((line) => line.trim());
    };
    const painted = selectors("--sq-mask: var(--sq-corner)");
    // These two are already absolutely positioned.
    const positioned = [
      ...selectors("position: relative"),
      "dialog.palette",
      ".select-panel",
      ".case-file",
    ];
    expect(painted.length).toBeGreaterThan(20);
    expect(painted.filter((selector) => !positioned.includes(selector))).toEqual([]);
  });
});
