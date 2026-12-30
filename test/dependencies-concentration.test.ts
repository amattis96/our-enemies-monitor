import { describe, expect, it } from "vitest";
import { computeConcentration, loadEurostatGasSeries } from "../src/dependencies/concentration.ts";

describe("supplier concentration (N4)", () => {
  it("computes exact HHI 0.34 and 1/HHI ~2.94 for 50%, 20%, 20%, 10%", () => {
    const result = computeConcentration({
      total: 100,
      suppliers: [
        { id: "A", value: 50 },
        { id: "B", value: 20 },
        { id: "C", value: 20 },
        { id: "D", value: 10 },
      ],
    });
    expect(result.unknownShare).toBe(0);
    expect(result.hhiMin).toBeCloseTo(0.34, 10);
    expect(result.hhiMax).toBeCloseTo(0.34, 10);
    expect(result.effectiveSuppliersMin).toBeCloseTo(1 / 0.34, 10);
    expect(result.effectiveSuppliersMax).toBeCloseTo(1 / 0.34, 10);
  });

  it("aggregates suppliers belonging to the same economic group", () => {
    const result = computeConcentration({
      total: 100,
      suppliers: [
        { id: "SUB1", value: 30, group: "GRP_X" },
        { id: "SUB2", value: 20, group: "GRP_X" },
        { id: "B", value: 20 },
        { id: "C", value: 20 },
        { id: "D", value: 10 },
      ],
    });
    expect(result.suppliers[0]?.id).toBe("GRP_X");
    expect(result.suppliers[0]?.members).toEqual(["SUB1", "SUB2"]);
    expect(result.hhiMin).toBeCloseTo(0.34, 10);
  });

  it("reports a [min, max] interval when a share is unknown", () => {
    const result = computeConcentration({
      total: 100,
      suppliers: [
        { id: "A", value: 50 },
        { id: "B", value: 30 },
      ],
    });
    expect(result.unknownShare).toBeCloseTo(0.2, 10);
    // Lower bound: 0.5^2 + 0.3^2 = 0.34
    expect(result.hhiMin).toBeCloseTo(0.34, 10);
    // Upper bound: (0.5 + 0.2)^2 + 0.3^2 = 0.49 + 0.09 = 0.58
    expect(result.hhiMax).toBeCloseTo(0.58, 10);
    expect(result.effectiveSuppliersMin).toBeCloseTo(1 / 0.58, 10);
    expect(result.effectiveSuppliersMax).toBeCloseTo(1 / 0.34, 10);
  });

  it("verifies SHA-256 receipt and recomputes all Eurostat nrg_ti_gas observations", () => {
    const series = loadEurostatGasSeries();
    expect(series.receipt.dataset).toBe("nrg_ti_gas");
    expect(series.geos).toEqual(["EU27_2020", "DE", "FR", "IT", "PL"]);
    expect(series.periods).toEqual(["2021", "2022", "2023", "2024"]);
    expect(series.observations).toHaveLength(20);

    for (const obs of series.observations) {
      const c = obs.concentration;
      expect(c.total).toBeGreaterThan(0);
      expect(c.knownSum + c.unknownValue).toBeCloseTo(c.total, 6);
      expect(c.hhiMin).toBeGreaterThan(0);
      expect(c.hhiMax).toBeGreaterThanOrEqual(c.hhiMin);
      expect(c.hhiMax).toBeLessThanOrEqual(1);
    }

    // Italy reports 0% unknown share in 2024 -> exact HHI (no interval).
    const it2024 = series.observations.find((o) => o.geo === "IT" && o.period === "2024");
    expect(it2024?.concentration.hhiMin).toBeCloseTo(it2024?.concentration.hhiMax ?? 0, 10);

    // Poland 2024 has >90% unallocated/confidential partners -> wide interval.
    const pl2024 = series.observations.find((o) => o.geo === "PL" && o.period === "2024");
    expect(pl2024?.concentration.hhiMax).toBeGreaterThan(pl2024?.concentration.hhiMin ?? 1);
  });

  it("keeps the interval of a small unknown share under a dominant supplier", () => {
    const series = loadEurostatGasSeries();
    const de = series.observations.find((o) => o.geo === "DE" && o.period === "2024");
    expect(de?.concentration.unknownShare).toBeCloseTo(0.038, 3);
    expect(de?.concentration.hhiMin).toBeCloseTo(0.3184, 4);
    expect(de?.concentration.hhiMax).toBeCloseTo(0.3558, 4);
  });

  it("refuses supplies that exceed the declared total, beyond rounding", () => {
    const of = (value: number) => () =>
      computeConcentration({ total: 100, suppliers: [{ id: "A", value }] });
    expect(of(100.05)).not.toThrow();
    expect(of(101)).toThrow(/exceed the declared total/);
  });
});
