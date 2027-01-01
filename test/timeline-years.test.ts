import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../src/pipeline/paths.ts";
import { yearRange, yearSpan } from "../src/site/timeline.ts";

const starting = (...starts: string[]) => starts.map((start) => ({ start }));

describe("years in the timeline heading", () => {
  it("follow the items, whatever their order or date precision", () => {
    expect(yearSpan(starting("2026-12-27", "2007-04", "2019"))).toEqual([2007, 2026]);
    expect(yearSpan(starting("2007-04", "2026-12-27", "2027-01-01"))).toEqual([2007, 2027]);
    expect(yearSpan([])).toBeNull();
  });

  it("write a single year once", () => {
    expect(yearRange(2027, 2007)).toBe("2027–2007");
    expect(yearRange(2027, 2027)).toBe("2027");
  });

  it("are not typed into the page", () => {
    const page = readFileSync(
      path.join(REPO_ROOT, "web/src/pages/[...lang]/timeline.astro"),
      "utf8",
    );
    expect(page).not.toMatch(/\b20\d\d–20\d\d\b/);
  });
});
