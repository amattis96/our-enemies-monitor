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
});
