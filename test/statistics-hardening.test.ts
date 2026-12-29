import { describe, expect, it } from "vitest";
import {
  analyzeCoOccurrenceWithNullModel,
  analyzeIncidentCampaignSignals,
  backtestSequentialFalseAlarmRate,
  computeAalenJohansenAttributionTiming,
  DEFAULT_READINESS_THRESHOLDS,
  estimateCaptureRecapture,
  evaluateHawkesProcess,
  evaluateReadinessGate,
  guardPublicSpatialAggregation,
  isAdministrativeMinimumMet,
  MIN_ADMINISTRATIVE_MONTHS,
  PublicSpatialAggregateSchema,
  type ReadinessGateDecision,
  ReadinessGateDecisionSchema,
  runEndToEndScenario,
  runInterruptionRecoveryTest,
  runKulldorffSpaceTimeScan,
  runSequentialDetection,
  runZeroLeakageHistoricalCheck,
  verifyReadinessGateDecision,
} from "../src/statistics/index.ts";

const DEFAULT_DATASET_ID = "pilot-gnss-baltic";
const DEFAULT_DATASET_REVISION = "rev-2026-12-29";

function makePassingGate(
  method: ReadinessGateDecision["method"],
  overrides: {
    elapsed_months?: number;
    dataset_id?: string;
    dataset_revision?: string;
  } = {},
): ReadinessGateDecision {
  return evaluateReadinessGate({
    method,
    dataset_id: overrides.dataset_id ?? DEFAULT_DATASET_ID,
    dataset_revision: overrides.dataset_revision ?? DEFAULT_DATASET_REVISION,
    elapsed_months: overrides.elapsed_months ?? 14,
    missing_period_ratio: 0.02,
    source_discontinuities: 0,
    denominator_present: true,
    denominator_coherent: true,
    usable_observations: 60,
    observed_cycles: 2,
    collection_criteria_changes: 0,
    independent_test_period_available: true,
    independent_test_observations: 18,
  });
}

function makeBaseScenarioParams(): Parameters<typeof runEndToEndScenario>[0] {
  return {
    scenario_id: "SCEN-REG-01",
    stage_expectations: {
      acquisition: { expected: "ok", observed: "ok", record_ids: ["A"] },
      discovery: { expected: "ok", observed: "ok", record_ids: ["A"] },
      verification: { expected: "ok", observed: "ok", record_ids: ["A"] },
      retraction: { expected: "ok", observed: "ok", record_ids: [] },
      publication: { expected: "ok", observed: "ok", record_ids: ["A"] },
    },
    interrupt_after_stage: "verification",
    as_of: "2026-03-01T00:00:00Z",
    corpus: [
      { id: "A", observed_at: "2026-01-15T00:00:00Z" },
      { id: "B", observed_at: "2026-02-10T00:00:00Z" },
    ],
    evaluated_ids: ["A"],
    anomalies: [],
    excluded_methods: [],
  };
}

describe("B1 regression (D05): PK-38 rejects each negative case separately", () => {
  it("rejects an unknown ID in evaluated_ids with an explicit error", () => {
    const base = makeBaseScenarioParams();
    const report = runEndToEndScenario({
      ...base,
      evaluated_ids: ["A", "UNKNOWN"],
    });

    expect(report.package_closable).toBe(false);
    expect(report.zero_leakage.leakage_free).toBe(false);
    expect(report.zero_leakage.unknown_ids).toEqual(["UNKNOWN"]);
    expect(report.zero_leakage.leaked_future_ids).toEqual([]);
    expect(report.zero_leakage.errors.some((e) => e.includes("UNKNOWN"))).toBe(true);
  });

  it("rejects duplicate records emitted in pre-checkpoint stages (acquisition)", () => {
    const base = makeBaseScenarioParams();
    const report = runEndToEndScenario({
      ...base,
      stage_expectations: {
        ...base.stage_expectations,
        acquisition: { expected: "ok", observed: "ok", record_ids: ["A", "A"] },
      },
    });

    expect(report.interruption_recovery.duplicate_records_emitted).toBe(1);
    expect(report.interruption_recovery.idempotent_recovery).toBe(false);
    expect(report.package_closable).toBe(false);
  });

  it("rejects duplicate records emitted in post-checkpoint stages too", () => {
    const recovery = runInterruptionRecoveryTest({
      interrupt_after_stage: "discovery",
      stage_records: {
        acquisition: ["A1"],
        discovery: ["D1"],
        verification: ["V1"],
        retraction: ["RET1"],
        publication: ["PUB1", "PUB1"],
      },
    });

    expect(recovery.duplicate_records_emitted).toBe(1);
    expect(recovery.idempotent_recovery).toBe(false);
  });

  it("keeps a record retracted before as_of consultable but rejects it as evidence", () => {
    const base = makeBaseScenarioParams();
    const corpusWithRetracted = [
      { id: "A", observed_at: "2026-01-15T00:00:00Z" },
      {
        id: "R-RET",
        observed_at: "2026-01-20T00:00:00Z",
        retracted_at: "2026-02-15T00:00:00Z",
      },
    ];

    const rejected = runEndToEndScenario({
      ...base,
      corpus: corpusWithRetracted,
      evaluated_ids: ["A", "R-RET"],
    });

    expect(rejected.package_closable).toBe(false);
    expect(rejected.zero_leakage.leakage_free).toBe(false);
    expect(rejected.zero_leakage.visible_records_count).toBe(2);
    expect(rejected.zero_leakage.admissible_records_count).toBe(1);
    expect(rejected.zero_leakage.consultable_retracted_ids).toEqual(["R-RET"]);
    expect(rejected.zero_leakage.retracted_evaluated_ids).toEqual(["R-RET"]);

    // When NOT used as evidence, the retracted record remains consultable and check passes
    const consultableOnly = runZeroLeakageHistoricalCheck({
      as_of: "2026-03-01T00:00:00Z",
      corpus: corpusWithRetracted,
      evaluated_ids: ["A"],
    });
    expect(consultableOnly.leakage_free).toBe(true);
    expect(consultableOnly.visible_records_count).toBe(2);
    expect(consultableOnly.admissible_records_count).toBe(1);
    expect(consultableOnly.consultable_retracted_ids).toEqual(["R-RET"]);
    expect(consultableOnly.retracted_evaluated_ids).toEqual([]);
  });

  it("allows a record whose retraction occurs strictly after as_of", () => {
    const check = runZeroLeakageHistoricalCheck({
      as_of: "2026-03-01T00:00:00Z",
      corpus: [
        {
          id: "A",
          observed_at: "2026-01-15T00:00:00Z",
          retracted_at: "2026-04-01T00:00:00Z",
        },
      ],
      evaluated_ids: ["A"],
    });
    expect(check.leakage_free).toBe(true);
    expect(check.admissible_records_count).toBe(1);
    expect(check.consultable_retracted_ids).toEqual([]);
  });

  it("rejects an open severe anomaly while allowing resolved or non-severe anomalies", () => {
    const base = makeBaseScenarioParams();
    const withOpenSevere = runEndToEndScenario({
      ...base,
      anomalies: [
        {
          anomaly_id: "ANOM-SEVERE-OPEN",
          stage: "verification",
          severity: "high",
          description: "Unresolved primary-source mismatch",
          corrective_action: "Pending human audit",
          resolved: false,
        },
      ],
    });

    expect(withOpenSevere.package_closable).toBe(false);
    expect(withOpenSevere.open_severe_anomaly_ids).toEqual(["ANOM-SEVERE-OPEN"]);

    // Default severity when omitted on an unresolved anomaly fails closed
    const withOpenDefaultSeverity = runEndToEndScenario({
      ...base,
      anomalies: [
        {
          anomaly_id: "ANOM-DEFAULT-OPEN",
          stage: "retraction",
          description: "Unresolved anomaly without explicit severity",
          corrective_action: "Investigate",
          resolved: false,
        },
      ],
    });
    expect(withOpenDefaultSeverity.package_closable).toBe(false);
    expect(withOpenDefaultSeverity.open_severe_anomaly_ids).toEqual(["ANOM-DEFAULT-OPEN"]);

    // Non-severe open anomaly does not block closure
    const withOpenLow = runEndToEndScenario({
      ...base,
      anomalies: [
        {
          anomaly_id: "ANOM-LOW-OPEN",
          stage: "publication",
          severity: "low",
          description: "Cosmetic formatting note",
          corrective_action: "Track in next polish batch",
          resolved: false,
        },
      ],
    });
    expect(withOpenLow.package_closable).toBe(true);
    expect(withOpenLow.open_severe_anomaly_ids).toEqual([]);

    // Resolved critical anomaly does not block closure
    const withResolvedCritical = runEndToEndScenario({
      ...base,
      anomalies: [
        {
          anomaly_id: "ANOM-CRIT-RESOLVED",
          stage: "retraction",
          severity: "critical",
          description: "Stale cache entry purged",
          corrective_action: "Cache invalidated and verified",
          resolved: true,
        },
      ],
    });
    expect(withResolvedCritical.package_closable).toBe(true);
    expect(withResolvedCritical.open_severe_anomaly_ids).toEqual([]);
  });

  it("throws an explicit error on invalid dates, duplicate corpus IDs, or impossible retraction timelines", () => {
    expect(() =>
      runZeroLeakageHistoricalCheck({
        as_of: "2026-03-01T00:00:00Z",
        corpus: [{ id: "BAD-1", observed_at: "not-a-valid-date" }],
        evaluated_ids: [],
      }),
    ).toThrow(/observed_at/i);

    expect(() =>
      runZeroLeakageHistoricalCheck({
        as_of: "2026-03-01T00:00:00Z",
        corpus: [{ id: "BAD-2", observed_at: "2026-02-30T00:00:00Z" }],
        evaluated_ids: [],
      }),
    ).toThrow(/observed_at/i);

    expect(() =>
      runZeroLeakageHistoricalCheck({
        as_of: "2026-03-01T00:00:00Z",
        corpus: [
          {
            id: "BAD-3",
            observed_at: "2026-01-10T00:00:00Z",
            retracted_at: "invalid-retraction-date",
          },
        ],
        evaluated_ids: [],
      }),
    ).toThrow(/retracted_at/i);

    expect(() =>
      runZeroLeakageHistoricalCheck({
        as_of: "2026-02-30T00:00:00Z",
        corpus: [{ id: "A", observed_at: "2026-01-10T00:00:00Z" }],
        evaluated_ids: ["A"],
      }),
    ).toThrow(/as_of/i);

    expect(() =>
      runZeroLeakageHistoricalCheck({
        as_of: "2026-03-01T00:00:00Z",
        corpus: [
          {
            id: "PARADOX",
            observed_at: "2026-02-10T00:00:00Z",
            retracted_at: "2026-01-10T00:00:00Z",
          },
        ],
        evaluated_ids: [],
      }),
    ).toThrow(/precedes observed_at/i);

    expect(() =>
      runZeroLeakageHistoricalCheck({
        as_of: "2026-03-01T00:00:00Z",
        corpus: [
          { id: "DUP", observed_at: "2026-01-10T00:00:00Z" },
          { id: "DUP", observed_at: "2026-01-11T00:00:00Z" },
        ],
        evaluated_ids: ["DUP"],
      }),
    ).toThrow(/duplicate corpus record/i);
  });

  it("rejects unknown (GHOST), future, and retracted stage record_ids against corpus and as_of", () => {
    const base = makeBaseScenarioParams();

    // (1a) GHOST in all stages must fail closure
    const ghostAllStages = runEndToEndScenario({
      ...base,
      stage_expectations: {
        acquisition: { expected: "ok", observed: "ok", record_ids: ["GHOST"] },
        discovery: { expected: "ok", observed: "ok", record_ids: ["GHOST"] },
        verification: { expected: "ok", observed: "ok", record_ids: ["GHOST"] },
        retraction: { expected: "ok", observed: "ok", record_ids: ["GHOST"] },
        publication: { expected: "ok", observed: "ok", record_ids: ["GHOST"] },
      },
    });
    expect(ghostAllStages.package_closable).toBe(false);
    expect(ghostAllStages.stage_record_check.consistent).toBe(false);
    expect(ghostAllStages.stage_record_check.unknown_stage_ids).toEqual(["GHOST"]);

    // (1b) GHOST only in publication must fail closure
    const ghostPublication = runEndToEndScenario({
      ...base,
      stage_expectations: {
        ...base.stage_expectations,
        publication: { expected: "ok", observed: "ok", record_ids: ["GHOST"] },
      },
    });
    expect(ghostPublication.package_closable).toBe(false);
    expect(ghostPublication.stage_record_check.consistent).toBe(false);
    expect(ghostPublication.stage_record_check.unknown_stage_ids).toEqual(["GHOST"]);

    // (1c) Future record in a stage (including publication) must fail closure
    const corpusWithFuture = [...base.corpus, { id: "FUT-1", observed_at: "2026-04-01T00:00:00Z" }];
    const futureInPublication = runEndToEndScenario({
      ...base,
      corpus: corpusWithFuture,
      stage_expectations: {
        ...base.stage_expectations,
        publication: { expected: "ok", observed: "ok", record_ids: ["FUT-1"] },
      },
    });
    expect(futureInPublication.package_closable).toBe(false);
    expect(futureInPublication.stage_record_check.consistent).toBe(false);
    expect(futureInPublication.stage_record_check.future_stage_ids).toEqual(["FUT-1"]);

    const futureInDiscovery = runEndToEndScenario({
      ...base,
      corpus: corpusWithFuture,
      stage_expectations: {
        ...base.stage_expectations,
        discovery: { expected: "ok", observed: "ok", record_ids: ["FUT-1"] },
      },
    });
    expect(futureInDiscovery.package_closable).toBe(false);
    expect(futureInDiscovery.stage_record_check.consistent).toBe(false);
    expect(futureInDiscovery.stage_record_check.future_stage_ids).toEqual(["FUT-1"]);

    // (1d) Record retracted before as_of in publication must fail closure,
    // while appearing in retraction stage (and not publication/evaluated_ids) remains valid
    const corpusWithRetracted = [
      ...base.corpus,
      {
        id: "R-RET",
        observed_at: "2026-01-20T00:00:00Z",
        retracted_at: "2026-02-15T00:00:00Z",
      },
    ];
    const retractedPublished = runEndToEndScenario({
      ...base,
      corpus: corpusWithRetracted,
      stage_expectations: {
        ...base.stage_expectations,
        retraction: { expected: "ok", observed: "ok", record_ids: ["R-RET"] },
        publication: { expected: "ok", observed: "ok", record_ids: ["R-RET"] },
      },
    });
    expect(retractedPublished.package_closable).toBe(false);
    expect(retractedPublished.stage_record_check.consistent).toBe(false);
    expect(retractedPublished.stage_record_check.retracted_published_ids).toEqual(["R-RET"]);

    const retractedNotPublished = runEndToEndScenario({
      ...base,
      corpus: corpusWithRetracted,
      stage_expectations: {
        acquisition: { expected: "ok", observed: "ok", record_ids: ["A", "R-RET"] },
        discovery: { expected: "ok", observed: "ok", record_ids: ["A"] },
        verification: { expected: "ok", observed: "ok", record_ids: ["A"] },
        retraction: { expected: "ok", observed: "ok", record_ids: ["R-RET"] },
        publication: { expected: "ok", observed: "ok", record_ids: ["A"] },
      },
    });
    expect(retractedNotPublished.stage_record_check.consistent).toBe(true);
    expect(retractedNotPublished.package_closable).toBe(true);
  });

  it("flags duplicate IDs in evaluated_ids instead of deduplicating silently", () => {
    const base = makeBaseScenarioParams();

    const directCheck = runZeroLeakageHistoricalCheck({
      as_of: base.as_of,
      corpus: base.corpus,
      evaluated_ids: ["A", "A"],
    });
    expect(directCheck.leakage_free).toBe(false);
    expect(directCheck.duplicate_evaluated_ids).toEqual(["A"]);
    expect(directCheck.errors.some((e) => /duplicate/i.test(e) && e.includes("A"))).toBe(true);

    const report = runEndToEndScenario({
      ...base,
      evaluated_ids: ["A", "A"],
    });
    expect(report.zero_leakage.leakage_free).toBe(false);
    expect(report.zero_leakage.duplicate_evaluated_ids).toEqual(["A"]);
    expect(report.package_closable).toBe(false);
  });
});

describe("B1 regression (D06): Data Readiness Gate hardening", () => {
  it("enforces the 12-month minimum in a single place even when all 6 statistical criteria pass", () => {
    expect(MIN_ADMINISTRATIVE_MONTHS).toBe(12);
    expect(isAdministrativeMinimumMet(1)).toBe(false);
    expect(isAdministrativeMinimumMet(11.99)).toBe(false);
    expect(isAdministrativeMinimumMet(12)).toBe(true);

    const oneMonth = makePassingGate("pk34_cusum_ewma", { elapsed_months: 1 });
    expect(oneMonth.administrative_minimum_met).toBe(false);
    expect(oneMonth.activated).toBe(false);
    expect(oneMonth.outcome).toBe("blocked");
    expect(oneMonth.failed_criteria).toEqual([]);

    const twelveMonths = makePassingGate("pk34_cusum_ewma", { elapsed_months: 12 });
    expect(twelveMonths.administrative_minimum_met).toBe(true);
    expect(twelveMonths.activated).toBe(true);
    expect(twelveMonths.outcome).toBe("activated");
  });

  it("rejects hand-written { activated: true } and forged full-shape decisions at runtime", () => {
    const forgedMinimal = { activated: true } as unknown as ReadinessGateDecision;

    expect(() => ReadinessGateDecisionSchema.parse(forgedMinimal)).toThrow();

    // Forged full-shape decision claiming activated: true with elapsed_months: 1
    const valid = makePassingGate("pk34_cusum_ewma", { elapsed_months: 14 });
    expect(() =>
      ReadinessGateDecisionSchema.parse({
        ...valid,
        elapsed_months: 1,
        administrative_minimum_met: false,
        activated: true,
        outcome: "activated",
      }),
    ).toThrow();

    // Forged full-shape decision claiming activated: true while one criterion failed
    expect(() =>
      ReadinessGateDecisionSchema.parse({
        ...valid,
        criteria: valid.criteria.map((c) =>
          c.criterion === "volume" ? { ...c, passed: false } : c,
        ),
        failed_criteria: ["volume"],
        activated: true,
        outcome: "activated",
      }),
    ).toThrow();

    expect(() =>
      runSequentialDetection({
        domain: "gnss_interference_air",
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        model_type: "poisson",
        baseline_rate_per_unit: 0.001,
        dispersion: 0,
        target_arl0: 200,
        cusum_shift_multiplier: 2,
        ewma_lambda: 0.25,
        multiple_testing_control: "arl_conditioned_stopping",
        gate_decision: forgedMinimal,
        observations: [
          {
            period: "2025-01",
            observed_count: 5,
            denominator: 5000,
            seasonality_factor: 1,
            coverage_ratio: 1,
          },
        ],
      }),
    ).toThrow();

    expect(() =>
      runKulldorffSpaceTimeScan({
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        gate_decision: forgedMinimal,
        baseline_rate: 0.001,
        min_cell_count_for_public: 5,
        observations: [
          {
            cell_id: "c1",
            region_code: "BAL-N",
            period: "2025-01",
            observed_incidents: 5,
            infrastructure_density: 1000,
            ordinary_activity: 1000,
            geolocation_precision: "grid_10km",
          },
        ],
      }),
    ).toThrow();

    expect(() =>
      computeAalenJohansenAttributionTiming({
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        cohort_definition: "test cohort",
        gate_decision: forgedMinimal,
        subjects: [{ case_id: "C1", time_days: 10, outcome: "attributed" }],
      }),
    ).toThrow();

    expect(() =>
      estimateCaptureRecapture({
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        phenomenon: "GNSS",
        territory: "Baltic",
        gate_decision: forgedMinimal,
        list_a_count: 10,
        list_b_count: 10,
        overlap_count: 2,
        genealogically_independent: true,
      }),
    ).toThrow();

    expect(() =>
      analyzeCoOccurrenceWithNullModel({
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        gate_decision: forgedMinimal,
        total_cases: 100,
        edges: [
          {
            entity_a: "E1",
            entity_b: "E2",
            observed_cooccurrences: 5,
            degree_a: 10,
            degree_b: 10,
            shared_case_structure_weight: 1,
          },
        ],
      }),
    ).toThrow();

    expect(() =>
      evaluateHawkesProcess({
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        gate_decision: forgedMinimal,
        event_times_days: [1, 2, 3],
        homogeneous_poisson_aic: 20,
        external_common_cause_aic: 18,
        mu: 0.3,
        alpha: 0.2,
        beta: 1.0,
      }),
    ).toThrow();

    expect(() =>
      analyzeIncidentCampaignSignals({
        incident_id: "INC-1",
        incident_at: "2026-05-01T10:00:00Z",
        window_hours: 4,
        coordination_gap_minutes: 5,
        ordinary_baseline_rate_per_hour: 1,
        simple_reference_threshold: 2,
        posts: [],
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        gate_decision: forgedMinimal,
      }),
    ).toThrow();
  });

  it("rejects cross-method, cross-dataset, and cross-revision gate decisions across methods", () => {
    const hawkesGate = makePassingGate("pk36_hawkes_process");

    // Decision issued for Hawkes MUST NOT enable CUSUM/EWMA
    expect(() =>
      runSequentialDetection({
        domain: "gnss_interference_air",
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        model_type: "poisson",
        baseline_rate_per_unit: 0.001,
        dispersion: 0,
        target_arl0: 200,
        cusum_shift_multiplier: 2,
        ewma_lambda: 0.25,
        multiple_testing_control: "arl_conditioned_stopping",
        gate_decision: hawkesGate,
        observations: [
          {
            period: "2025-01",
            observed_count: 5,
            denominator: 5000,
            seasonality_factor: 1,
            coverage_ratio: 1,
          },
        ],
      }),
    ).toThrow(/method mismatch/i);

    // Decision issued for CUSUM MUST NOT enable spatial scan or Hawkes
    const cusumGate = makePassingGate("pk34_cusum_ewma");
    expect(() =>
      runKulldorffSpaceTimeScan({
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        gate_decision: cusumGate,
        baseline_rate: 0.001,
        min_cell_count_for_public: 5,
        observations: [
          {
            cell_id: "c1",
            region_code: "BAL-N",
            period: "2025-01",
            observed_incidents: 5,
            infrastructure_density: 1000,
            ordinary_activity: 1000,
            geolocation_precision: "grid_10km",
          },
        ],
      }),
    ).toThrow(/method mismatch/i);

    expect(() =>
      evaluateHawkesProcess({
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        gate_decision: cusumGate,
        event_times_days: [1, 2, 3],
        homogeneous_poisson_aic: 20,
        external_common_cause_aic: 18,
        mu: 0.3,
        alpha: 0.2,
        beta: 1.0,
      }),
    ).toThrow(/method mismatch/i);

    // Decision issued for dataset A MUST NOT enable dataset B
    const wrongDatasetGate = makePassingGate("pk34_cusum_ewma", {
      dataset_id: "other-dataset",
    });
    expect(() =>
      runSequentialDetection({
        domain: "gnss_interference_air",
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        model_type: "poisson",
        baseline_rate_per_unit: 0.001,
        dispersion: 0,
        target_arl0: 200,
        cusum_shift_multiplier: 2,
        ewma_lambda: 0.25,
        multiple_testing_control: "arl_conditioned_stopping",
        gate_decision: wrongDatasetGate,
        observations: [
          {
            period: "2025-01",
            observed_count: 5,
            denominator: 5000,
            seasonality_factor: 1,
            coverage_ratio: 1,
          },
        ],
      }),
    ).toThrow(/dataset_id mismatch/i);

    // Decision issued for rev-old MUST NOT enable rev-2026-12-29
    const wrongRevisionGate = makePassingGate("pk34_cusum_ewma", {
      dataset_revision: "rev-old",
    });
    expect(() =>
      runSequentialDetection({
        domain: "gnss_interference_air",
        dataset_id: DEFAULT_DATASET_ID,
        dataset_revision: DEFAULT_DATASET_REVISION,
        model_type: "poisson",
        baseline_rate_per_unit: 0.001,
        dispersion: 0,
        target_arl0: 200,
        cusum_shift_multiplier: 2,
        ewma_lambda: 0.25,
        multiple_testing_control: "arl_conditioned_stopping",
        gate_decision: wrongRevisionGate,
        observations: [
          {
            period: "2025-01",
            observed_count: 5,
            denominator: 5000,
            seasonality_factor: 1,
            coverage_ratio: 1,
          },
        ],
      }),
    ).toThrow(/dataset_revision mismatch/i);
  });

  it("rejects custom thresholds more permissive than defaults and records/verifies thresholds on decisions", () => {
    const lowVolumeInput = {
      method: "pk34_cusum_ewma" as const,
      dataset_id: DEFAULT_DATASET_ID,
      dataset_revision: DEFAULT_DATASET_REVISION,
      elapsed_months: 14,
      missing_period_ratio: 0.02,
      source_discontinuities: 0,
      denominator_present: true,
      denominator_coherent: true,
      usable_observations: 1,
      observed_cycles: 0,
      collection_criteria_changes: 0,
      independent_test_period_available: true,
      independent_test_observations: 18,
    };

    // Permissive custom thresholds (1 observation, 0 cycles) MUST NOT activate
    expect(() =>
      evaluateReadinessGate(lowVolumeInput, {
        ...DEFAULT_READINESS_THRESHOLDS,
        min_usable_observations: 1,
        min_observed_cycles: 0,
      }),
    ).toThrow();

    // Every single relaxed threshold dimension must also be rejected
    expect(() =>
      evaluateReadinessGate(lowVolumeInput, {
        ...DEFAULT_READINESS_THRESHOLDS,
        max_missing_period_ratio: 0.5,
      }),
    ).toThrow();
    expect(() =>
      evaluateReadinessGate(lowVolumeInput, {
        ...DEFAULT_READINESS_THRESHOLDS,
        max_source_discontinuities: 2,
      }),
    ).toThrow();
    expect(() =>
      evaluateReadinessGate(lowVolumeInput, {
        ...DEFAULT_READINESS_THRESHOLDS,
        max_collection_criteria_changes: 1,
      }),
    ).toThrow();
    expect(() =>
      evaluateReadinessGate(lowVolumeInput, {
        ...DEFAULT_READINESS_THRESHOLDS,
        min_test_observations: 1,
      }),
    ).toThrow();

    // Stricter custom thresholds are allowed, recorded on the decision, and verified
    const stricterThresholds = {
      ...DEFAULT_READINESS_THRESHOLDS,
      min_usable_observations: 50,
      min_observed_cycles: 3,
    };
    const strictDecision = evaluateReadinessGate(
      {
        ...lowVolumeInput,
        usable_observations: 60,
        observed_cycles: 3,
      },
      stricterThresholds,
    );
    expect(strictDecision.activated).toBe(true);
    expect(strictDecision.thresholds).toEqual(stricterThresholds);

    const verified = verifyReadinessGateDecision({
      decision: strictDecision,
      expected_method: "pk34_cusum_ewma",
      expected_dataset_id: DEFAULT_DATASET_ID,
      expected_dataset_revision: DEFAULT_DATASET_REVISION,
    });
    expect(verified.thresholds).toEqual(stricterThresholds);

    // Forged decision with permissive thresholds or missing thresholds is rejected by verifyReadinessGateDecision
    expect(() =>
      verifyReadinessGateDecision({
        decision: {
          ...strictDecision,
          thresholds: {
            ...DEFAULT_READINESS_THRESHOLDS,
            min_usable_observations: 1,
            min_observed_cycles: 0,
          },
        },
        expected_method: "pk34_cusum_ewma",
        expected_dataset_id: DEFAULT_DATASET_ID,
        expected_dataset_revision: DEFAULT_DATASET_REVISION,
      }),
    ).toThrow();

    const decisionWithoutThresholds = { ...strictDecision } as Record<string, unknown>;
    delete decisionWithoutThresholds.thresholds;
    expect(() =>
      verifyReadinessGateDecision({
        decision: decisionWithoutThresholds,
        expected_method: "pk34_cusum_ewma",
        expected_dataset_id: DEFAULT_DATASET_ID,
        expected_dataset_revision: DEFAULT_DATASET_REVISION,
      }),
    ).toThrow();

    // verifyReadinessGateDecision rejects a default-threshold decision when caller requires stricter thresholds
    const defaultDecision = makePassingGate("pk34_cusum_ewma");
    expect(defaultDecision.thresholds).toEqual(DEFAULT_READINESS_THRESHOLDS);
    expect(() =>
      verifyReadinessGateDecision({
        decision: defaultDecision,
        expected_method: "pk34_cusum_ewma",
        expected_dataset_id: DEFAULT_DATASET_ID,
        expected_dataset_revision: DEFAULT_DATASET_REVISION,
        required_thresholds: stricterThresholds,
      }),
    ).toThrow(/more permissive than required/i);
  });
});

describe("B1 regression: False-alarm backtest without control periods is non-evaluable", () => {
  it("marks backtest non-evaluable when in_control_periods is empty, unmatched, or detection was blocked", () => {
    const gate = makePassingGate("pk34_cusum_ewma");
    const activeRes = runSequentialDetection({
      domain: "gnss_interference_air",
      dataset_id: DEFAULT_DATASET_ID,
      dataset_revision: DEFAULT_DATASET_REVISION,
      model_type: "poisson",
      baseline_rate_per_unit: 0.001,
      dispersion: 0,
      target_arl0: 200,
      cusum_shift_multiplier: 2,
      ewma_lambda: 0.3,
      multiple_testing_control: "alpha_spending_lan_demets",
      gate_decision: gate,
      observations: [
        {
          period: "2025-01",
          observed_count: 5,
          denominator: 5000,
          seasonality_factor: 1,
          coverage_ratio: 1,
        },
        {
          period: "2025-02",
          observed_count: 5,
          denominator: 5000,
          seasonality_factor: 1,
          coverage_ratio: 1,
        },
      ],
    });

    const emptyCheck = backtestSequentialFalseAlarmRate({
      result: activeRes,
      in_control_periods: [],
    });
    expect(emptyCheck.status).toBe("non_evaluable");
    expect(emptyCheck.evaluable).toBe(false);
    expect(emptyCheck.within_tolerance).toBeNull();
    expect(emptyCheck.empirical_false_alarm_rate).toBeNull();
    expect(emptyCheck.reason).toBeTruthy();

    const unmatchedCheck = backtestSequentialFalseAlarmRate({
      result: activeRes,
      in_control_periods: ["1999-01"],
    });
    expect(unmatchedCheck.status).toBe("non_evaluable");
    expect(unmatchedCheck.evaluable).toBe(false);
    expect(unmatchedCheck.within_tolerance).toBeNull();

    // Duplicate period names in in_control_periods must not inflate evaluated_periods
    const dedupCheck = backtestSequentialFalseAlarmRate({
      result: activeRes,
      in_control_periods: ["2025-01", "2025-01", "2025-01"],
    });
    expect(dedupCheck.status).toBe("evaluated");
    expect(dedupCheck.evaluable).toBe(true);
    expect(dedupCheck.evaluated_periods).toBe(1);

    // Blocked detection result is also non-evaluable
    const blockedGate = makePassingGate("pk34_cusum_ewma", { elapsed_months: 1 });
    const blockedRes = runSequentialDetection({
      domain: "gnss_interference_air",
      dataset_id: DEFAULT_DATASET_ID,
      dataset_revision: DEFAULT_DATASET_REVISION,
      model_type: "poisson",
      baseline_rate_per_unit: 0.001,
      dispersion: 0,
      target_arl0: 200,
      cusum_shift_multiplier: 2,
      ewma_lambda: 0.3,
      multiple_testing_control: "alpha_spending_lan_demets",
      gate_decision: blockedGate,
      observations: [
        {
          period: "2025-01",
          observed_count: 5,
          denominator: 5000,
          seasonality_factor: 1,
          coverage_ratio: 1,
        },
      ],
    });
    const blockedCheck = backtestSequentialFalseAlarmRate({
      result: blockedRes,
      in_control_periods: ["2025-01"],
    });
    expect(blockedCheck.status).toBe("non_evaluable");
    expect(blockedCheck.evaluable).toBe(false);
    expect(blockedCheck.within_tolerance).toBeNull();
  });
});

describe("B1 regression: Suppressed spatial value never becomes zero", () => {
  it("emits null (never 0) for suppressed cells while keeping observed zero distinct", () => {
    const gate = makePassingGate("pk35_kulldorff_scan");
    const scan = runKulldorffSpaceTimeScan({
      dataset_id: DEFAULT_DATASET_ID,
      dataset_revision: DEFAULT_DATASET_REVISION,
      gate_decision: gate,
      baseline_rate: 0.001,
      min_cell_count_for_public: 5,
      observations: [
        {
          cell_id: "c-high",
          region_code: "BAL-N",
          period: "2025-03",
          observed_incidents: 12,
          infrastructure_density: 1000,
          ordinary_activity: 2000,
          geolocation_precision: "grid_10km",
        },
        {
          cell_id: "c-small",
          region_code: "BAL-S",
          period: "2025-03",
          observed_incidents: 2,
          infrastructure_density: 1000,
          ordinary_activity: 2000,
          geolocation_precision: "exact_facility",
        },
        {
          cell_id: "c-zero",
          region_code: "BAL-E",
          period: "2025-03",
          observed_incidents: 0,
          infrastructure_density: 1000,
          ordinary_activity: 2000,
          geolocation_precision: "subregion",
        },
      ],
    });

    const atlas = guardPublicSpatialAggregation({
      scan_result: scan,
      min_cell_count: 5,
    });

    const balN = atlas.find((a) => a.region_code === "BAL-N");
    const balS = atlas.find((a) => a.region_code === "BAL-S");
    const balE = atlas.find((a) => a.region_code === "BAL-E");

    expect(balN?.suppressed).toBe(false);
    expect(balN?.aggregated_incidents).toBe(12);
    expect(balN?.relative_risk_band).toBe("elevated");

    expect(balS?.relative_risk_band).toBe("suppressed");
    expect(balS?.suppressed).toBe(true);
    expect(balS?.aggregated_incidents).toBeNull();
    expect(balS?.aggregated_incidents).not.toBe(0);

    expect(balE?.relative_risk_band).toBe("baseline");
    expect(balE?.suppressed).toBe(false);
    expect(balE?.aggregated_incidents).toBe(0);

    // Schema itself rejects a suppressed row with aggregated_incidents: 0
    expect(() =>
      PublicSpatialAggregateSchema.parse({
        region_code: "BAL-S",
        aggregated_incidents: 0,
        suppressed: true,
        relative_risk_band: "suppressed",
        operational_details_stripped: true,
      }),
    ).toThrow(/never be coerced to 0/i);
  });
});
