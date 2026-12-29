import { z } from "zod";

export const MIN_ADMINISTRATIVE_MONTHS = 12;

/**
 * Single source of truth for the 12-month administrative minimum.
 * Elapsed time is necessary for activation, but NEVER sufficient on its own.
 */
export function isAdministrativeMinimumMet(elapsedMonths: number): boolean {
  return Number.isFinite(elapsedMonths) && elapsedMonths >= MIN_ADMINISTRATIVE_MONTHS;
}

export const READINESS_CRITERIA = [
  "completeness",
  "denominator",
  "volume",
  "seasonality",
  "stability",
  "validability",
] as const;

export type ReadinessCriterion = (typeof READINESS_CRITERIA)[number];

export const STATISTICAL_METHODS = [
  "pk32_incident_campaign",
  "pk34_poisson_nb_baseline",
  "pk34_cusum_ewma",
  "pk35_kulldorff_scan",
  "pk36_aalen_johansen",
  "pk36_capture_recapture",
  "pk36_cooccurrence_null",
  "pk36_hawkes_process",
] as const;

export type StatisticalMethodId = (typeof STATISTICAL_METHODS)[number];

export const GATE_OUTCOMES = ["activated", "blocked", "unsuitable"] as const;
export type GateOutcome = (typeof GATE_OUTCOMES)[number];

export const DEFAULT_READINESS_THRESHOLDS: Readonly<{
  max_missing_period_ratio: number;
  max_source_discontinuities: number;
  min_usable_observations: number;
  min_observed_cycles: number;
  max_collection_criteria_changes: number;
  min_test_observations: number;
}> = Object.freeze({
  max_missing_period_ratio: 0.1,
  max_source_discontinuities: 1,
  min_usable_observations: 30,
  min_observed_cycles: 2,
  max_collection_criteria_changes: 0,
  min_test_observations: 12,
});

/**
 * Return explicit violation messages for any threshold more permissive than `baseline`
 * (defaults to `DEFAULT_READINESS_THRESHOLDS`).
 */
export function findPermissiveThresholdViolations(
  thresholds: {
    max_missing_period_ratio: number;
    max_source_discontinuities: number;
    min_usable_observations: number;
    min_observed_cycles: number;
    max_collection_criteria_changes: number;
    min_test_observations: number;
  },
  baseline: {
    max_missing_period_ratio: number;
    max_source_discontinuities: number;
    min_usable_observations: number;
    min_observed_cycles: number;
    max_collection_criteria_changes: number;
    min_test_observations: number;
  } = DEFAULT_READINESS_THRESHOLDS,
): string[] {
  const violations: string[] = [];
  if (thresholds.max_missing_period_ratio > baseline.max_missing_period_ratio) {
    violations.push(
      `max_missing_period_ratio (${thresholds.max_missing_period_ratio}) is more permissive than strict maximum (${baseline.max_missing_period_ratio})`,
    );
  }
  if (thresholds.max_source_discontinuities > baseline.max_source_discontinuities) {
    violations.push(
      `max_source_discontinuities (${thresholds.max_source_discontinuities}) is more permissive than strict maximum (${baseline.max_source_discontinuities})`,
    );
  }
  if (thresholds.min_usable_observations < baseline.min_usable_observations) {
    violations.push(
      `min_usable_observations (${thresholds.min_usable_observations}) is more permissive than strict minimum (${baseline.min_usable_observations})`,
    );
  }
  if (thresholds.min_observed_cycles < baseline.min_observed_cycles) {
    violations.push(
      `min_observed_cycles (${thresholds.min_observed_cycles}) is more permissive than strict minimum (${baseline.min_observed_cycles})`,
    );
  }
  if (thresholds.max_collection_criteria_changes > baseline.max_collection_criteria_changes) {
    violations.push(
      `max_collection_criteria_changes (${thresholds.max_collection_criteria_changes}) is more permissive than strict maximum (${baseline.max_collection_criteria_changes})`,
    );
  }
  if (thresholds.min_test_observations < baseline.min_test_observations) {
    violations.push(
      `min_test_observations (${thresholds.min_test_observations}) is more permissive than strict minimum (${baseline.min_test_observations})`,
    );
  }
  return violations;
}

export const ReadinessThresholdsSchema = z
  .strictObject({
    max_missing_period_ratio: z
      .number()
      .min(0)
      .max(1)
      .describe("Maximum allowed fraction of missing periods before failing completeness."),
    max_source_discontinuities: z
      .number()
      .int()
      .nonnegative()
      .describe("Maximum allowed unmitigated source discontinuities."),
    min_usable_observations: z
      .number()
      .int()
      .positive()
      .describe("Minimum number of usable observations required for volume."),
    min_observed_cycles: z
      .number()
      .int()
      .nonnegative()
      .describe("Minimum number of full seasonal cycles observed."),
    max_collection_criteria_changes: z
      .number()
      .int()
      .nonnegative()
      .describe("Maximum allowed undocumented or breaking changes in collection criteria."),
    min_test_observations: z
      .number()
      .int()
      .positive()
      .describe("Minimum observations required in an independent validation period."),
  })
  .superRefine((t, ctx) => {
    if (t.max_missing_period_ratio > DEFAULT_READINESS_THRESHOLDS.max_missing_period_ratio) {
      ctx.addIssue({
        code: "custom",
        path: ["max_missing_period_ratio"],
        message: `max_missing_period_ratio (${t.max_missing_period_ratio}) cannot be more permissive than default maximum (${DEFAULT_READINESS_THRESHOLDS.max_missing_period_ratio}).`,
      });
    }
    if (t.max_source_discontinuities > DEFAULT_READINESS_THRESHOLDS.max_source_discontinuities) {
      ctx.addIssue({
        code: "custom",
        path: ["max_source_discontinuities"],
        message: `max_source_discontinuities (${t.max_source_discontinuities}) cannot be more permissive than default maximum (${DEFAULT_READINESS_THRESHOLDS.max_source_discontinuities}).`,
      });
    }
    if (t.min_usable_observations < DEFAULT_READINESS_THRESHOLDS.min_usable_observations) {
      ctx.addIssue({
        code: "custom",
        path: ["min_usable_observations"],
        message: `min_usable_observations (${t.min_usable_observations}) cannot be more permissive than default minimum (${DEFAULT_READINESS_THRESHOLDS.min_usable_observations}).`,
      });
    }
    if (t.min_observed_cycles < DEFAULT_READINESS_THRESHOLDS.min_observed_cycles) {
      ctx.addIssue({
        code: "custom",
        path: ["min_observed_cycles"],
        message: `min_observed_cycles (${t.min_observed_cycles}) cannot be more permissive than default minimum (${DEFAULT_READINESS_THRESHOLDS.min_observed_cycles}).`,
      });
    }
    if (
      t.max_collection_criteria_changes >
      DEFAULT_READINESS_THRESHOLDS.max_collection_criteria_changes
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["max_collection_criteria_changes"],
        message: `max_collection_criteria_changes (${t.max_collection_criteria_changes}) cannot be more permissive than default maximum (${DEFAULT_READINESS_THRESHOLDS.max_collection_criteria_changes}).`,
      });
    }
    if (t.min_test_observations < DEFAULT_READINESS_THRESHOLDS.min_test_observations) {
      ctx.addIssue({
        code: "custom",
        path: ["min_test_observations"],
        message: `min_test_observations (${t.min_test_observations}) cannot be more permissive than default minimum (${DEFAULT_READINESS_THRESHOLDS.min_test_observations}).`,
      });
    }
  })
  .describe("Quantitative thresholds for the 6-criterion Data Readiness Gate.");

export type ReadinessThresholds = z.infer<typeof ReadinessThresholdsSchema>;

export const ReadinessGateInputSchema = z
  .strictObject({
    method: z.enum(STATISTICAL_METHODS).describe("Target statistical method identifier."),
    dataset_id: z
      .string()
      .trim()
      .min(1)
      .describe("Identifier of the dataset evaluated by this gate decision."),
    dataset_revision: z
      .string()
      .trim()
      .min(1)
      .describe("Revision or version identifier of the dataset evaluated by this gate decision."),
    elapsed_months: z
      .number()
      .nonnegative()
      .describe(
        "Elapsed administrative months of collection. Necessary (>= 12) for activation, NEVER sufficient alone.",
      ),
    missing_period_ratio: z
      .number()
      .min(0)
      .max(1)
      .describe("Observed fraction of missing time periods."),
    source_discontinuities: z
      .number()
      .int()
      .nonnegative()
      .describe("Count of source discontinuities affecting comparability."),
    denominator_present: z
      .boolean()
      .describe("Whether a public/systematic denominator is present."),
    denominator_coherent: z
      .boolean()
      .describe("Whether the denominator is methodologically coherent with the phenomenon."),
    usable_observations: z
      .number()
      .int()
      .nonnegative()
      .describe("Number of actually usable observations after deduplication and filtering."),
    observed_cycles: z
      .number()
      .int()
      .nonnegative()
      .describe("Number of complete seasonal cycles observed."),
    collection_criteria_changes: z
      .number()
      .int()
      .nonnegative()
      .describe("Count of changes in collection criteria during the window."),
    independent_test_period_available: z
      .boolean()
      .describe("Whether an independent out-of-sample test period is available."),
    independent_test_observations: z
      .number()
      .int()
      .nonnegative()
      .describe("Number of usable observations in the independent test period."),
    permanent_data_limitation: z
      .boolean()
      .optional()
      .describe("True when structural data limits make the method permanently unsuitable."),
    limitation_reason: z
      .string()
      .min(1)
      .optional()
      .describe("Documented explanation if permanent_data_limitation is true."),
  })
  .describe("Input telemetry evaluated by the 6-criterion Data Readiness Gate.");

export type ReadinessGateInput = z.infer<typeof ReadinessGateInputSchema>;

export const CriterionCheckSchema = z
  .strictObject({
    criterion: z.enum(READINESS_CRITERIA).describe("Name of the readiness criterion."),
    passed: z.boolean().describe("Whether this criterion passed."),
    detail: z.string().min(1).describe("Diagnostic explanation of the check result."),
  })
  .describe("Evaluation result for a single readiness criterion.");

export type CriterionCheck = z.infer<typeof CriterionCheckSchema>;

export const UnsuitabilityReportSchema = z
  .strictObject({
    report_type: z
      .literal("unsuitability_report")
      .describe("Formal closing outcome marker for unsuitable statistical methods."),
    method: z.enum(STATISTICAL_METHODS).describe("Method closed as unsuitable."),
    generated_at: z.string().min(1).describe("ISO-8601 timestamp when the report was generated."),
    elapsed_months: z
      .number()
      .nonnegative()
      .describe("Elapsed months at time of closure (recorded as non-activating metadata)."),
    failed_criteria: z
      .array(z.enum(READINESS_CRITERIA))
      .describe("Readiness criteria that failed."),
    rationale: z
      .string()
      .min(1)
      .describe("Technical explanation of why the method is unsuitable for the available data."),
    valid_closing_outcome: z
      .literal(true)
      .describe("Confirms that closing without activation is a valid M13 outcome."),
  })
  .describe("Formal unsuitability report closing a statistical method without activation.");

export type UnsuitabilityReport = z.infer<typeof UnsuitabilityReportSchema>;

export const ReadinessGateDecisionSchema = z
  .strictObject({
    method: z.enum(STATISTICAL_METHODS).describe("Evaluated statistical method."),
    dataset_id: z
      .string()
      .trim()
      .min(1)
      .describe("Dataset identifier bound to this gate decision."),
    dataset_revision: z
      .string()
      .trim()
      .min(1)
      .describe("Dataset revision bound to this gate decision."),
    elapsed_months: z
      .number()
      .nonnegative()
      .describe("Elapsed collection months evaluated by the gate."),
    outcome: z.enum(GATE_OUTCOMES).describe("Gate outcome: activated, blocked, or unsuitable."),
    activated: z
      .boolean()
      .describe(
        "True only when the 12-month administrative minimum and all 6 statistical criteria pass.",
      ),
    administrative_minimum_met: z
      .boolean()
      .describe(
        "Whether elapsed_months >= 12 (enforced by isAdministrativeMinimumMet; necessary but never sufficient alone).",
      ),
    elapsed_months_sufficient_alone: z
      .literal(false)
      .describe("Invariant guarantee that elapsed time alone never activates a method."),
    thresholds: ReadinessThresholdsSchema.describe(
      "Quantitative readiness thresholds enforced for this decision (never more permissive than defaults).",
    ),
    criteria: z
      .array(CriterionCheckSchema)
      .length(READINESS_CRITERIA.length)
      .describe("Results for all 6 readiness criteria."),
    failed_criteria: z.array(z.enum(READINESS_CRITERIA)).describe("List of criteria that failed."),
    unsuitability_report: UnsuitabilityReportSchema.nullable().describe(
      "Formal unsuitability report when outcome is unsuitable, otherwise null.",
    ),
  })
  .superRefine((decision, ctx) => {
    const seen = new Set<ReadinessCriterion>();
    for (const check of decision.criteria) {
      if (seen.has(check.criterion)) {
        ctx.addIssue({
          code: "custom",
          path: ["criteria"],
          message: `Duplicate readiness criterion: ${check.criterion}`,
        });
      }
      seen.add(check.criterion);
    }
    for (const required of READINESS_CRITERIA) {
      if (!seen.has(required)) {
        ctx.addIssue({
          code: "custom",
          path: ["criteria"],
          message: `Missing required readiness criterion: ${required}`,
        });
      }
    }

    const derivedFailed = decision.criteria.filter((c) => !c.passed).map((c) => c.criterion);
    const failedSet = new Set(decision.failed_criteria);
    if (
      failedSet.size !== decision.failed_criteria.length ||
      derivedFailed.length !== failedSet.size ||
      derivedFailed.some((c) => !failedSet.has(c))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["failed_criteria"],
        message: "failed_criteria must match the exact set of failed entries in criteria.",
      });
    }

    const adminMinMet = isAdministrativeMinimumMet(decision.elapsed_months);
    if (decision.administrative_minimum_met !== adminMinMet) {
      ctx.addIssue({
        code: "custom",
        path: ["administrative_minimum_met"],
        message: `administrative_minimum_met must equal isAdministrativeMinimumMet(${decision.elapsed_months}) (${String(adminMinMet)}).`,
      });
    }

    if (decision.outcome === "activated") {
      if (!decision.activated) {
        ctx.addIssue({
          code: "custom",
          path: ["activated"],
          message: 'activated must be true when outcome is "activated".',
        });
      }
      if (!adminMinMet) {
        ctx.addIssue({
          code: "custom",
          path: ["elapsed_months"],
          message: `Method cannot be activated with elapsed_months=${decision.elapsed_months} (< ${MIN_ADMINISTRATIVE_MONTHS}).`,
        });
      }
      if (derivedFailed.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["failed_criteria"],
          message: "Method cannot be activated when any statistical criterion failed.",
        });
      }
      if (decision.unsuitability_report !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["unsuitability_report"],
          message: 'unsuitability_report must be null when outcome is "activated".',
        });
      }
    } else if (decision.outcome === "blocked") {
      if (decision.activated) {
        ctx.addIssue({
          code: "custom",
          path: ["activated"],
          message: 'activated must be false when outcome is "blocked".',
        });
      }
      if (decision.unsuitability_report !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["unsuitability_report"],
          message: 'unsuitability_report must be null when outcome is "blocked".',
        });
      }
      if (derivedFailed.length === 0 && adminMinMet) {
        ctx.addIssue({
          code: "custom",
          path: ["outcome"],
          message:
            'outcome "blocked" requires at least one failed criterion or elapsed_months < 12.',
        });
      }
    } else if (decision.outcome === "unsuitable") {
      if (decision.activated) {
        ctx.addIssue({
          code: "custom",
          path: ["activated"],
          message: 'activated must be false when outcome is "unsuitable".',
        });
      }
      if (decision.unsuitability_report === null) {
        ctx.addIssue({
          code: "custom",
          path: ["unsuitability_report"],
          message: 'unsuitability_report is required when outcome is "unsuitable".',
        });
      } else if (decision.unsuitability_report.method !== decision.method) {
        ctx.addIssue({
          code: "custom",
          path: ["unsuitability_report", "method"],
          message: `unsuitability_report.method (${decision.unsuitability_report.method}) must match decision.method (${decision.method}).`,
        });
      }
    }
  })
  .describe("Complete Data Readiness Gate decision bound to method, dataset, and revision.");

export type ReadinessGateDecision = z.infer<typeof ReadinessGateDecisionSchema>;

/**
 * Build a formal unsuitability report as a valid closing outcome when a method
 * cannot be activated on available data.
 */
export function buildUnsuitabilityReport(params: {
  method: StatisticalMethodId;
  elapsed_months: number;
  failed_criteria: ReadinessCriterion[];
  rationale: string;
  generated_at?: string;
}): UnsuitabilityReport {
  return UnsuitabilityReportSchema.parse({
    report_type: "unsuitability_report",
    method: params.method,
    generated_at: params.generated_at ?? new Date().toISOString(),
    elapsed_months: params.elapsed_months,
    failed_criteria: params.failed_criteria,
    rationale: params.rationale,
    valid_closing_outcome: true,
  });
}

/**
 * Evaluate the 6-criterion Data Readiness Gate for a statistical method.
 * Requires BOTH the 12-month administrative minimum (`isAdministrativeMinimumMet`)
 * AND all 6 statistical criteria. Elapsed time alone NEVER activates a method.
 */
export function evaluateReadinessGate(
  rawInput: ReadinessGateInput,
  thresholds: ReadinessThresholds = DEFAULT_READINESS_THRESHOLDS,
): ReadinessGateDecision {
  const input = ReadinessGateInputSchema.parse(rawInput);
  const t = ReadinessThresholdsSchema.parse(thresholds);

  const completenessPassed =
    input.missing_period_ratio <= t.max_missing_period_ratio &&
    input.source_discontinuities <= t.max_source_discontinuities;

  const denominatorPassed = input.denominator_present && input.denominator_coherent;
  const volumePassed = input.usable_observations >= t.min_usable_observations;
  const seasonalityPassed = input.observed_cycles >= t.min_observed_cycles;
  const stabilityPassed = input.collection_criteria_changes <= t.max_collection_criteria_changes;
  const validabilityPassed =
    input.independent_test_period_available &&
    input.independent_test_observations >= t.min_test_observations;

  const criteria: CriterionCheck[] = [
    {
      criterion: "completeness",
      passed: completenessPassed,
      detail: completenessPassed
        ? `Missing ratio ${input.missing_period_ratio.toFixed(3)} <= ${t.max_missing_period_ratio} and discontinuities ${input.source_discontinuities} <= ${t.max_source_discontinuities}.`
        : `Failed completeness: missing_period_ratio=${input.missing_period_ratio.toFixed(3)} (max ${t.max_missing_period_ratio}), source_discontinuities=${input.source_discontinuities} (max ${t.max_source_discontinuities}).`,
    },
    {
      criterion: "denominator",
      passed: denominatorPassed,
      detail: denominatorPassed
        ? "Public/systematic denominator present and coherent with analyzed phenomenon."
        : `Failed denominator: present=${String(input.denominator_present)}, coherent=${String(input.denominator_coherent)}.`,
    },
    {
      criterion: "volume",
      passed: volumePassed,
      detail: volumePassed
        ? `Usable observations ${input.usable_observations} >= ${t.min_usable_observations}.`
        : `Failed volume: usable_observations=${input.usable_observations} < ${t.min_usable_observations}.`,
    },
    {
      criterion: "seasonality",
      passed: seasonalityPassed,
      detail: seasonalityPassed
        ? `Observed cycles ${input.observed_cycles} >= ${t.min_observed_cycles}.`
        : `Failed seasonality: observed_cycles=${input.observed_cycles} < ${t.min_observed_cycles}.`,
    },
    {
      criterion: "stability",
      passed: stabilityPassed,
      detail: stabilityPassed
        ? `Collection criteria changes ${input.collection_criteria_changes} <= ${t.max_collection_criteria_changes}.`
        : `Failed stability: collection_criteria_changes=${input.collection_criteria_changes} > ${t.max_collection_criteria_changes}.`,
    },
    {
      criterion: "validability",
      passed: validabilityPassed,
      detail: validabilityPassed
        ? `Independent test period available with ${input.independent_test_observations} >= ${t.min_test_observations} observations.`
        : `Failed validability: available=${String(input.independent_test_period_available)}, test_observations=${input.independent_test_observations} (min ${t.min_test_observations}).`,
    },
  ];

  const failedCriteria = criteria.filter((c) => !c.passed).map((c) => c.criterion);
  const administrativeMinimumMet = isAdministrativeMinimumMet(input.elapsed_months);
  const allPassed =
    administrativeMinimumMet &&
    failedCriteria.length === 0 &&
    input.permanent_data_limitation !== true;

  let outcome: GateOutcome = "activated";
  let unsuitabilityReport: UnsuitabilityReport | null = null;

  if (!allPassed) {
    if (input.permanent_data_limitation === true) {
      outcome = "unsuitable";
      unsuitabilityReport = buildUnsuitabilityReport({
        method: input.method,
        elapsed_months: input.elapsed_months,
        failed_criteria: failedCriteria,
        rationale:
          input.limitation_reason ??
          `Permanent data limitation prevents activation of ${input.method}.`,
      });
    } else {
      outcome = "blocked";
    }
  }

  return ReadinessGateDecisionSchema.parse({
    method: input.method,
    dataset_id: input.dataset_id,
    dataset_revision: input.dataset_revision,
    elapsed_months: input.elapsed_months,
    outcome,
    activated: allPassed,
    administrative_minimum_met: administrativeMinimumMet,
    elapsed_months_sufficient_alone: false,
    thresholds: t,
    criteria,
    failed_criteria: failedCriteria,
    unsuitability_report: unsuitabilityReport,
  });
}

/**
 * Runtime validation and binding check for a Data Readiness Gate decision.
 * Enforces schema integrity, non-permissive thresholds, the 12-month minimum,
 * and exact method + dataset + revision binding.
 */
export function verifyReadinessGateDecision(params: {
  decision: unknown;
  expected_method: StatisticalMethodId;
  expected_dataset_id: string;
  expected_dataset_revision: string;
  required_thresholds?: ReadinessThresholds;
}): ReadinessGateDecision {
  const decision = ReadinessGateDecisionSchema.parse(params.decision);
  const expectedDatasetId = z.string().trim().min(1).parse(params.expected_dataset_id);
  const expectedDatasetRevision = z.string().trim().min(1).parse(params.expected_dataset_revision);
  const requiredThresholds =
    params.required_thresholds !== undefined
      ? ReadinessThresholdsSchema.parse(params.required_thresholds)
      : DEFAULT_READINESS_THRESHOLDS;

  const thresholdViolations = findPermissiveThresholdViolations(
    decision.thresholds,
    requiredThresholds,
  );
  if (thresholdViolations.length > 0) {
    throw new Error(
      `Readiness gate thresholds are more permissive than required: ${thresholdViolations.join("; ")}.`,
    );
  }

  if (decision.method !== params.expected_method) {
    throw new Error(
      `Readiness gate method mismatch: expected "${params.expected_method}", received "${decision.method}".`,
    );
  }
  if (decision.dataset_id !== expectedDatasetId) {
    throw new Error(
      `Readiness gate dataset_id mismatch: expected "${expectedDatasetId}", received "${decision.dataset_id}".`,
    );
  }
  if (decision.dataset_revision !== expectedDatasetRevision) {
    throw new Error(
      `Readiness gate dataset_revision mismatch: expected "${expectedDatasetRevision}", received "${decision.dataset_revision}".`,
    );
  }
  if (decision.activated && !isAdministrativeMinimumMet(decision.elapsed_months)) {
    throw new Error(
      `Readiness gate decision cannot be activated with elapsed_months=${decision.elapsed_months} (< ${MIN_ADMINISTRATIVE_MONTHS}).`,
    );
  }

  return decision;
}
