import { describe, expect, it } from "vitest";
import { articleReason, assetRow, HELD_CLASSES, heldClass } from "../src/audit/asset-gap.ts";
import { COLLECTION_NAMES } from "../src/model/index.ts";
import { publicationReport } from "../src/site/publication.ts";
import { loadReadModel } from "../src/site/read-model.ts";

const row = (over: Partial<Parameters<typeof assetRow>[0]> = {}) =>
  assetRow({
    canonical: ["A", "B", "C", "D"],
    publishable: ["A"],
    reasons: new Map([
      ["B", ["needs_review"]],
      ["C", ["needs_review", "person_check_incomplete"]],
    ]),
    branches: null,
    exported: null,
    ...over,
  });

describe("asset gap", () => {
  it("puts every held record in one class, and a record without a reason in undetermined", () => {
    expect(row().held).toEqual({
      protected: 1,
      needs_review: 1,
      blocked_by_dependency: 0,
      other_gate: 0,
      undetermined: 1,
    });
    expect(heldClass(["withheld_event", "needs_review"])).toBe("needs_review");
    expect(heldClass(["a new reason"])).toBe("undetermined");
  });

  it("counts each ID once", () => {
    const counted = row({ canonical: ["A", "A", "B"], branches: ["A", "X", "X"] });
    expect([counted.canonical, counted.only_on_branches]).toEqual([2, 1]);
  });

  it("does not say published when no export was read", () => {
    expect(row()).toMatchObject({ exported: null, publishable_not_exported: null });
    expect(row({ exported: ["A", "Z"] })).toMatchObject({
      exported: 2,
      publishable_not_exported: 0,
      exported_not_publishable: 1,
    });
    expect(() => row({ publishable: ["Q"] })).toThrow("not canonical");
  });

  it("reads the words of the article gate", () => {
    expect(articleReason("review status needs_review")).toBe("needs_review");
    expect(articleReason("links.events: EXT-001 is withheld from the public site")).toBe(
      "withheld_event",
    );
    expect(articleReason("something else")).toBe("unknown");
  });

  it("adds up to the canonical records, without naming one", () => {
    const { dataset } = loadReadModel();
    const report = publicationReport(dataset);
    const reasons = new Map(report.withheld.map((w) => [w.id, w.reasons]));
    for (const name of COLLECTION_NAMES) {
      const counted = row({
        canonical: dataset[name].map((r) => r.id),
        publishable: report.dataset[name].map((r) => r.id),
        reasons,
      });
      const held = HELD_CLASSES.reduce((sum, c) => sum + counted.held[c], 0);
      expect(counted.publishable + held, name).toBe(dataset[name].length);
      expect(JSON.stringify(counted)).not.toMatch(/[A-Z]{2,}/);
    }
  });
});
