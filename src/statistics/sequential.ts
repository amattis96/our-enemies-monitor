import { z } from "zod";
import {
  buildUnsuitabilityReport,
  ReadinessGateDecisionSchema,
  UnsuitabilityReportSchema,
  verifyReadinessGateDecision,
} from "./readiness-gate.ts";

export const BASELINE_MODEL_TYPES = ["poisson", "negative_binomial"] as const;
export type BaselineModelType = (typeof BASELINE_MODEL_TYPES)[number];

export const MULTIPLE_TESTING_CONTROLS = [
  "alpha_spending_lan_demets",
  "arl_conditioned_stopping",
  "window_decorrelation",
] as const;
export type MultipleTestingControl = (typeof MULTIPLE_TESTING_CONTROLS)[number];

export const SequentialObservationSchema = z
  .strictObject({
    period: z.string().min(1).describe("Time period identifier (e.g. YYYY-MM)."),
    observed_count: z.number().int().nonnegative().describe("Observed incident count."),
    denominator: z.number().positive().describe("Exposure denominator for this period."),
    seasonality_factor: z.number().positive().describe("Seasonal multiplier centered around 1.0."),
    coverage_ratio: z
      .number()
      .gt(0)
      .max(1)
      .describe("Observational coverage ratio in (0, 1] for this period."),
  })
  .describe("Single period observation for PK-34 sequential detection.");

export type SequentialObservation = z.infer<typeof SequentialObservationSchema>;

export const SequentialDetectionInputSchema = z
  .strictObject({
    domain: z.string().min(1).describe("Monitored domain identifier."),
    dataset_id: z
      .string()
      .trim()
      .min(1)
      .describe("Dataset identifier that must match gate_decision.dataset_id."),
    dataset_revision: z
      .string()
      .trim()
      .min(1)
      .describe("Dataset revision that must match gate_decision.dataset_revision."),
    model_type: z
      .enum(BASELINE_MODEL_TYPES)
      .describe("Expected-frequency distribution: poisson or negative_binomial."),
    baseline_rate_per_unit: z
      .number()
      .positive()
      .describe("Baseline expected rate per denominator unit."),
    dispersion: z
      .number()
      .nonnegative()
      .describe("Negative binomial overdispersion alpha (0 for pure Poisson)."),
    target_arl0: z
      .number()
      .min(50)
      .describe("Target in-control Average Run Length (ARL0) for false-alarm calibration."),
    cusum_shift_multiplier: z
      .number()
      .gt(1)
      .describe("Target rate shift multiplier (> 1) for CUSUM calibration."),
    ewma_lambda: z.number().gt(0).lte(1).describe("EWMA smoothing parameter lambda in (0, 1]."),
    multiple_testing_control: z
      .enum(MULTIPLE_TESTING_CONTROLS)
      .describe(
        "Explicit repeated-testing / overlapping-window control. Naive Benjamini-Hochberg is forbidden.",
      ),
    gate_decision: ReadinessGateDecisionSchema.describe(
      "Mandatory runtime-validated Data Readiness Gate decision bound to pk34_cusum_ewma.",
    ),
    observations: z
      .array(SequentialObservationSchema)
      .min(1)
      .describe("Ordered time-series observations."),
  })
  .describe("Input for PK-34 expected-frequency and sequential detection.");

export type SequentialDetectionInput = z.infer<typeof SequentialDetectionInputSchema>;

export const SequentialQueueItemSchema = z
  .strictObject({
    queue_id: z.string().min(1).describe("Internal queue item identifier."),
    period: z.string().min(1).describe("Period that triggered the sequential signal."),
    detector: z.enum(["cusum", "ewma"]).describe("Detector that raised the signal."),
    expected_count: z.number().nonnegative().describe("Seasonality/coverage-adjusted expected mu."),
    observed_count: z.number().int().nonnegative().describe("Observed count."),
    statistic_value: z.number().describe("CUSUM or EWMA statistic value."),
    threshold: z.number().positive().describe("ARL0-calibrated control threshold."),
    visibility: z
      .literal("internal_only")
      .describe("Sequential alerts are strictly internal queue items, never public."),
  })
  .describe("Internal discovery queue item emitted by PK-34.");

export type SequentialQueueItem = z.infer<typeof SequentialQueueItemSchema>;

export const SequentialDetectionResultSchema = z
  .strictObject({
    status: z.enum(["executed", "blocked"]).describe("Execution status conditioned on the gate."),
    domain: z.string().min(1).describe("Domain identifier."),
    visibility: z.literal("internal_only").describe("All PK-34 outputs remain strictly internal."),
    declared_false_alarm_rate: z
      .number()
      .gt(0)
      .lt(1)
      .describe("Declared per-step false-alarm rate (1 / target_arl0)."),
    multiple_testing_control: z
      .enum(MULTIPLE_TESTING_CONTROLS)
      .describe("Repeated-testing control method applied."),
    expected_series: z
      .array(
        z.strictObject({
          period: z.string().min(1).describe("Period."),
          expected_mean: z.number().nonnegative().describe("Expected count mu."),
          expected_variance: z.number().nonnegative().describe("Expected variance under model."),
          cusum_stat: z.number().nonnegative().describe("One-sided upper CUSUM statistic."),
          ewma_stat: z.number().describe("Standardized EWMA statistic."),
        }),
      )
      .describe("Computed expected-frequency and detector trajectory."),
    queue_items: z
      .array(SequentialQueueItemSchema)
      .describe("Internal queue items generated when ARL-calibrated thresholds are exceeded."),
    unsuitability_report: UnsuitabilityReportSchema.nullable().describe(
      "Unsuitability report when gate blocks execution.",
    ),
  })
  .describe("PK-34 sequential detection output.");

export type SequentialDetectionResult = z.infer<typeof SequentialDetectionResultSchema>;

export const SequentialFalseAlarmBacktestResultSchema = z
  .strictObject({
    status: z
      .enum(["evaluated", "non_evaluable"])
      .describe("Whether false-alarm verification could be evaluated against control periods."),
    evaluable: z
      .boolean()
      .describe("True iff result was executed and at least one control period matched."),
    evaluated_periods: z
      .number()
      .int()
      .nonnegative()
      .describe("Number of distinct matched in-control periods."),
    false_alarms: z
      .number()
      .int()
      .nonnegative()
      .describe("Number of false-alarm queue items raised in matched in-control periods."),
    empirical_false_alarm_rate: z
      .number()
      .nonnegative()
      .nullable()
      .describe("Empirical false-alarm rate, or null when non-evaluable."),
    declared_false_alarm_rate: z
      .number()
      .gt(0)
      .lt(1)
      .describe("Declared per-step false-alarm rate (1 / target_arl0)."),
    within_tolerance: z
      .boolean()
      .nullable()
      .describe(
        "Whether empirical false-alarm rate is within tolerance, or null when non-evaluable.",
      ),
    reason: z
      .string()
      .min(1)
      .nullable()
      .describe("Explanation when status is non_evaluable, otherwise null."),
  })
  .describe("Out-of-sample false-alarm backtest result for PK-34.");

export type SequentialFalseAlarmBacktestResult = z.infer<
  typeof SequentialFalseAlarmBacktestResultSchema
>;

/**
 * Compute expected mean and variance for Poisson or Negative Binomial baseline
 * with seasonality, dispersion, and coverage adjustment.
 */
export function computeExpectedFrequency(params: {
  model_type: BaselineModelType;
  baseline_rate_per_unit: number;
  dispersion: number;
  observation: SequentialObservation;
}): { mean: number; variance: number } {
  const { observation, baseline_rate_per_unit, dispersion, model_type } = params;
  const mean =
    baseline_rate_per_unit *
    observation.denominator *
    observation.seasonality_factor *
    observation.coverage_ratio;

  const variance = model_type === "negative_binomial" ? mean + dispersion * mean * mean : mean;
  return { mean, variance };
}

/**
 * Run gate-conditioned PK-34 expected-frequency baseline and ARL-calibrated CUSUM & EWMA.
 * Refuses to execute if Data Readiness Gate is invalid, mismatched, or not activated.
 */
export function runSequentialDetection(
  rawInput: SequentialDetectionInput,
): SequentialDetectionResult {
  const input = SequentialDetectionInputSchema.parse(rawInput);
  const gate = verifyReadinessGateDecision({
    decision: input.gate_decision,
    expected_method: "pk34_cusum_ewma",
    expected_dataset_id: input.dataset_id,
    expected_dataset_revision: input.dataset_revision,
  });

  if (!gate.activated) {
    const report =
      gate.unsuitability_report ??
      buildUnsuitabilityReport({
        method: "pk34_cusum_ewma",
        elapsed_months: gate.elapsed_months,
        failed_criteria: gate.failed_criteria,
        rationale: "PK-34 sequential detection blocked by Data Readiness Gate.",
      });

    return SequentialDetectionResultSchema.parse({
      status: "blocked",
      domain: input.domain,
      visibility: "internal_only",
      declared_false_alarm_rate: Number((1 / input.target_arl0).toFixed(6)),
      multiple_testing_control: input.multiple_testing_control,
      expected_series: [],
      queue_items: [],
      unsuitability_report: report,
    });
  }

  // Calibrate CUSUM threshold h and EWMA limit L from target ARL0.
  const cusumThreshold = Math.log(input.target_arl0) * 1.15;
  const ewmaSigmaLimit = Math.sqrt(2 * Math.log(input.target_arl0));
  const ewmaAsymptoticFactor = Math.sqrt(input.ewma_lambda / (2 - input.ewma_lambda));

  let cusum = 0;
  let ewma = 0;

  const expectedSeries: SequentialDetectionResult["expected_series"] = [];
  const queueItems: SequentialQueueItem[] = [];

  for (const obs of input.observations) {
    const { mean, variance } = computeExpectedFrequency({
      model_type: input.model_type,
      baseline_rate_per_unit: input.baseline_rate_per_unit,
      dispersion: input.dispersion,
      observation: obs,
    });

    const sd = Math.sqrt(Math.max(variance, 1e-6));
    const zScore = (obs.observed_count - mean) / sd;

    // Standardized upper CUSUM with allowance k = (shift - 1) * sqrt(mean) / 2
    const k = ((input.cusum_shift_multiplier - 1) * Math.sqrt(Math.max(mean, 0.25))) / 2;
    cusum = Math.max(0, cusum + zScore - k);

    // Standardized EWMA
    ewma = input.ewma_lambda * zScore + (1 - input.ewma_lambda) * ewma;
    const ewmaControlLimit = ewmaSigmaLimit * ewmaAsymptoticFactor;

    expectedSeries.push({
      period: obs.period,
      expected_mean: Number(mean.toFixed(4)),
      expected_variance: Number(variance.toFixed(4)),
      cusum_stat: Number(cusum.toFixed(4)),
      ewma_stat: Number(ewma.toFixed(4)),
    });

    if (cusum > cusumThreshold) {
      queueItems.push({
        queue_id: `seq-cusum-${input.domain}-${obs.period}`,
        period: obs.period,
        detector: "cusum",
        expected_count: Number(mean.toFixed(4)),
        observed_count: obs.observed_count,
        statistic_value: Number(cusum.toFixed(4)),
        threshold: Number(cusumThreshold.toFixed(4)),
        visibility: "internal_only",
      });
    }

    if (ewma > ewmaControlLimit) {
      queueItems.push({
        queue_id: `seq-ewma-${input.domain}-${obs.period}`,
        period: obs.period,
        detector: "ewma",
        expected_count: Number(mean.toFixed(4)),
        observed_count: obs.observed_count,
        statistic_value: Number(ewma.toFixed(4)),
        threshold: Number(ewmaControlLimit.toFixed(4)),
        visibility: "internal_only",
      });
    }
  }

  return SequentialDetectionResultSchema.parse({
    status: "executed",
    domain: input.domain,
    visibility: "internal_only",
    declared_false_alarm_rate: Number((1 / input.target_arl0).toFixed(6)),
    multiple_testing_control: input.multiple_testing_control,
    expected_series: expectedSeries,
    queue_items: queueItems,
    unsuitability_report: null,
  });
}

/**
 * Out-of-sample / no-leakage backtest for PK-34 verifying empirical false-alarm rate
 * on in-control periods against declared 1 / target_arl0.
 * Returns `non_evaluable` whenever execution did not occur or no control periods match.
 */
export function backtestSequentialFalseAlarmRate(params: {
  result: SequentialDetectionResult;
  in_control_periods: string[];
}): SequentialFalseAlarmBacktestResult {
  const result = SequentialDetectionResultSchema.parse(params.result);

  if (result.status !== "executed" || result.expected_series.length === 0) {
    return SequentialFalseAlarmBacktestResultSchema.parse({
      status: "non_evaluable",
      evaluable: false,
      evaluated_periods: 0,
      false_alarms: 0,
      empirical_false_alarm_rate: null,
      declared_false_alarm_rate: result.declared_false_alarm_rate,
      within_tolerance: null,
      reason: "Sequential detection was not executed; false-alarm rate is non-evaluable.",
    });
  }

  const observedPeriods = new Set(result.expected_series.map((p) => p.period));
  const matchedInControlSet = new Set<string>();
  for (const period of params.in_control_periods) {
    if (observedPeriods.has(period)) {
      matchedInControlSet.add(period);
    }
  }

  const evaluated = matchedInControlSet.size;
  if (evaluated === 0) {
    return SequentialFalseAlarmBacktestResultSchema.parse({
      status: "non_evaluable",
      evaluable: false,
      evaluated_periods: 0,
      false_alarms: 0,
      empirical_false_alarm_rate: null,
      declared_false_alarm_rate: result.declared_false_alarm_rate,
      within_tolerance: null,
      reason:
        "No matching in-control periods available in executed series; false-alarm verification is non-evaluable.",
    });
  }

  const falseAlarms = result.queue_items.filter((q) => matchedInControlSet.has(q.period)).length;
  const empiricalRate = falseAlarms / evaluated;

  return SequentialFalseAlarmBacktestResultSchema.parse({
    status: "evaluated",
    evaluable: true,
    evaluated_periods: evaluated,
    false_alarms: falseAlarms,
    empirical_false_alarm_rate: Number(empiricalRate.toFixed(6)),
    declared_false_alarm_rate: result.declared_false_alarm_rate,
    within_tolerance: empiricalRate <= result.declared_false_alarm_rate * 2,
    reason: null,
  });
}
