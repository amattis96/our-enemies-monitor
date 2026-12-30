import { describe, expect, it } from "vitest";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { publicationReport } from "../src/site/publication.ts";

const REVIEWED_IDS = [
  "G-0008",
  "G-0009",
  "G-0025",
  "G-0026",
  "G-0027",
  "G-0043",
  "G-0071",
  "G-0073",
  "G-0074",
  "G-0086",
  "G-0089",
  "G-0446",
];

describe("limits on relationships about named persons (programme P2)", () => {
  const { dataset } = validateDataFiles(readDataFiles());
  const report = publicationReport(dataset, undefined, undefined, "2026-12-30");
  const held = ["G-0014", "G-0016", "G-0017", "G-0025", "G-0086", "G-0087"];

  it("gives every reviewed relationship a limit in Italian and English", () => {
    for (const id of REVIEWED_IDS) {
      const caveat = dataset.relationships.find((r) => r.id === id)?.caveat;
      expect(caveat?.it, id).toBeTruthy();
      expect(caveat?.en, id).toBeTruthy();
    }
  });

  it("keeps the limit in the public projection and withholds the unsupported relationship", () => {
    const visible = new Map(report.dataset.relationships.map((r) => [r.id, r]));
    for (const id of REVIEWED_IDS.filter((r) => !held.includes(r))) {
      expect(visible.get(id)?.caveat?.it, id).toBeTruthy();
    }
    expect(held.filter((id) => visible.has(id))).toEqual([]);
    expect(report.withheld.find((w) => w.id === "G-0025")?.reasons).toContain(
      "retraction_suspended",
    );
  });
});
