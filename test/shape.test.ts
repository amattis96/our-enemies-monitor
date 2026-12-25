import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { squirclePath } from "../web/src/lib/squircle.ts";

describe("rounded corners", () => {
  it("use radius tokens, so that every one is a superellipse of the right size", () => {
    const literal = globSync("web/src/**/*.{css,astro}").flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/border-radius:\s*([^;]+);/g)]
        .map((match) => match[1] ?? "")
        .filter((value) => !/^(50%|(var\(--radius-(1|2|3|panel|icon|pill)\)|0| )+)$/.test(value))
        .map((value) => `${file}: ${value}`),
    );
    expect(literal).toEqual([]);
  });

  it("draws a closed superellipse in SVG and clamps the radius", () => {
    expect(squirclePath(0, 0, 40, 20, 10)).toBe(
      "M0 10c0 -7.09 2.91 -10 10 -10h20c7.09 0 10 2.91 10 10v0c0 7.09 -2.91 10 -10 10h-20c-7.09 0 -10 -2.91 -10 -10z",
    );
    expect(squirclePath(0, 0, 40, 20, 99)).toBe(squirclePath(0, 0, 40, 20, 10));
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
    const positioned = [...selectors("position: relative"), "dialog.palette", ".select-panel"];
    expect(painted.length).toBeGreaterThan(20);
    expect(painted.filter((selector) => !positioned.includes(selector))).toEqual([]);
  });
});
