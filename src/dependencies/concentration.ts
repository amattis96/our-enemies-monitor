import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { REPO_ROOT } from "../pipeline/paths.ts";

/**
 * Pure supplier-concentration metrics with explicit denominator, unknown share
 * and economic-group aggregation (N4).
 *
 * A high concentration measures structural exposure, never hostile intent.
 */

export type SupplierInput = {
  id: string;
  label?: string;
  value: number;
  /** Optional economic group identifier; defaults to `id` when absent. */
  group?: string;
};

export type ConcentrationInput = {
  total: number;
  suppliers: readonly SupplierInput[];
};

export type SupplierShare = {
  id: string;
  label: string;
  value: number;
  share: number;
  members: string[];
};

export type ConcentrationResult = {
  total: number;
  knownSum: number;
  unknownValue: number;
  unknownShare: number;
  /** Lower bound of HHI (unknown share atomized across infinitely many tiny suppliers). */
  hhiMin: number;
  /** Tight upper bound of HHI (entire unknown share concentrated in the largest supplier). */
  hhiMax: number;
  /** Lower bound of effective suppliers (1 / hhiMax), or null if hhiMax === 0. */
  effectiveSuppliersMin: number | null;
  /** Upper bound of effective suppliers (1 / hhiMin), or null if hhiMin === 0. */
  effectiveSuppliersMax: number | null;
  suppliers: SupplierShare[];
};

/** Rounding of the parts may exceed the declared total by this much, no more. */
const ROUNDING_TOLERANCE = 0.001;

export function computeConcentration(input: ConcentrationInput): ConcentrationResult {
  const total = Math.max(0, input.total);
  const grouped = new Map<string, { label: string; value: number; members: string[] }>();

  for (const s of input.suppliers) {
    if (!Number.isFinite(s.value) || s.value <= 0) continue;
    const key = s.group ?? s.id;
    const prev = grouped.get(key);
    if (prev) {
      prev.value += s.value;
      prev.members.push(s.id);
    } else {
      grouped.set(key, {
        label: s.group ? s.group : (s.label ?? s.id),
        value: s.value,
        members: [s.id],
      });
    }
  }

  const suppliers: SupplierShare[] = [...grouped.entries()]
    .map(([id, entry]) => ({
      id,
      label: entry.label,
      value: entry.value,
      share: total > 0 ? entry.value / total : 0,
      members: entry.members,
    }))
    .sort((a, b) => b.value - a.value);

  const knownSum = suppliers.reduce((sum, s) => sum + s.value, 0);
  // Shares of a total smaller than its parts would be false, not just imprecise.
  if (knownSum > total * (1 + ROUNDING_TOLERANCE))
    throw new RangeError(`known supplies (${knownSum}) exceed the declared total (${total})`);
  const unknownValue = Math.max(0, total - knownSum);
  const unknownShare = total > 0 ? unknownValue / total : 0;

  const hhiMin = suppliers.reduce((sum, s) => sum + s.share * s.share, 0);
  const maxKnownShare = suppliers[0]?.share ?? 0;
  // Tight upper bound: attributing the entire unknown share `u` to the largest
  // known supplier maximizes sum(s_i^2): (s_max + u)^2 - s_max^2 = u^2 + 2*u*s_max.
  const hhiMax =
    unknownShare > 0
      ? Math.min(1, hhiMin + unknownShare * unknownShare + 2 * unknownShare * maxKnownShare)
      : hhiMin;

  return {
    total,
    knownSum,
    unknownValue,
    unknownShare,
    hhiMin,
    hhiMax,
    effectiveSuppliersMin: hhiMax > 0 ? 1 / hhiMax : null,
    effectiveSuppliersMax: hhiMin > 0 ? 1 / hhiMin : null,
    suppliers,
  };
}

export type EurostatReceipt = {
  dataset: string;
  title: { it: string; en: string };
  publisher: string;
  license: string;
  license_url: string;
  query_url: string;
  retrieved_at: string;
  eurostat_updated: string;
  product: string;
  unit: string;
  source_file: string;
  sha256: string;
  economic_group_basis: { it: string; en: string };
  unknown_share_basis: { it: string; en: string };
};

export type EurostatObservation = {
  geo: string;
  geoLabel: { it: string; en: string };
  period: string;
  concentration: ConcentrationResult;
};

export type EurostatSeries = {
  receipt: EurostatReceipt;
  geos: readonly string[];
  periods: readonly string[];
  observations: EurostatObservation[];
};

const GEO_LABELS: Record<string, { it: string; en: string }> = {
  EU27_2020: { it: "UE-27", en: "EU-27" },
  DE: { it: "Germania", en: "Germany" },
  FR: { it: "Francia", en: "France" },
  IT: { it: "Italia", en: "Italy" },
  PL: { it: "Polonia", en: "Poland" },
};

type JsonStat2 = {
  id: string[];
  size: number[];
  value: Record<string, number>;
  dimension: Record<
    string,
    {
      category: {
        index: Record<string, number>;
        label: Record<string, string>;
      };
    }
  >;
};

const ISO2_PARTNER = /^[A-Z]{2}$/;

/**
 * Load the archived Eurostat `nrg_ti_gas` JSON, verify its SHA-256 receipt,
 * and recompute every HHI and effective-supplier value directly from the raw data.
 */
export function loadEurostatGasSeries(rootDir = REPO_ROOT): EurostatSeries {
  const receiptPath = path.join(rootDir, "src/dependencies/data/eurostat-nrg_ti_gas.receipt.json");
  const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as EurostatReceipt;
  const rawPath = path.join(rootDir, receipt.source_file);
  const rawBytes = readFileSync(rawPath);
  const actualHash = createHash("sha256").update(rawBytes).digest("hex");
  if (actualHash !== receipt.sha256) {
    throw new Error(
      `Eurostat source SHA-256 mismatch: expected ${receipt.sha256}, got ${actualHash}`,
    );
  }

  const data = JSON.parse(rawBytes.toString("utf8")) as JsonStat2;
  const sizes = data.size;
  const strides = sizes.map((_, i) => sizes.slice(i + 1).reduce((a, b) => a * b, 1));
  const partnerDim = data.id.indexOf("partner");
  const geoDim = data.id.indexOf("geo");
  const timeDim = data.id.indexOf("time");

  const partnerDimObj = data.dimension.partner;
  const geoDimObj = data.dimension.geo;
  const timeDimObj = data.dimension.time;
  if (!partnerDimObj || !geoDimObj || !timeDimObj) {
    throw new Error("Eurostat JSON is missing required dimensions (partner, geo, time)");
  }

  const partnerIndex = partnerDimObj.category.index;
  const partnerLabels = partnerDimObj.category.label;
  const geoIndex = geoDimObj.category.index;
  const timeIndex = timeDimObj.category.index;

  const iso2Partners = Object.keys(partnerIndex).filter((code) => ISO2_PARTNER.test(code));
  const geos = ["EU27_2020", "DE", "FR", "IT", "PL"].filter((g) => g in geoIndex);
  const periods = Object.keys(timeIndex).sort();

  const partnerStride = strides[partnerDim] ?? 0;
  const geoStride = strides[geoDim] ?? 0;
  const timeStride = strides[timeDim] ?? 0;

  /** `undefined` is a value Eurostat does not report, never a zero. */
  const valueAt = (partner: string, geo: string, time: string): number | undefined => {
    const pIdx = partnerIndex[partner];
    const gIdx = geoIndex[geo];
    const tIdx = timeIndex[time];
    if (pIdx === undefined || gIdx === undefined || tIdx === undefined) return undefined;
    const idx = pIdx * partnerStride + gIdx * geoStride + tIdx * timeStride;
    return data.value[String(idx)];
  };

  const observations: EurostatObservation[] = [];
  for (const geo of geos) {
    for (const period of periods) {
      const total = valueAt("TOTAL", geo, period);
      if (!total) throw new Error(`Eurostat reports no total for ${geo} ${period}`);
      // A partner without a value stays in the unknown share, which is total minus known.
      const suppliers: SupplierInput[] = iso2Partners.flatMap((code) => {
        const value = valueAt(code, geo, period);
        return value ? [{ id: code, label: partnerLabels[code] ?? code, value }] : [];
      });
      observations.push({
        geo,
        geoLabel: GEO_LABELS[geo] ?? { it: geo, en: geo },
        period,
        concentration: computeConcentration({ total, suppliers }),
      });
    }
  }

  return { receipt, geos, periods, observations };
}
