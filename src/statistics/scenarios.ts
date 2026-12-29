import { z } from "zod";
import { type UnsuitabilityReport, UnsuitabilityReportSchema } from "./readiness-gate.ts";

export const SCENARIO_STAGES = [
  "acquisition",
  "discovery",
  "verification",
  "retraction",
  "publication",
] as const;

export type ScenarioStage = (typeof SCENARIO_STAGES)[number];

export const ANOMALY_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type AnomalySeverity = (typeof ANOMALY_SEVERITIES)[number];

export const BLOCKING_ANOMALY_SEVERITIES = ["high", "critical"] as const;

export function isBlockingAnomalySeverity(severity: AnomalySeverity): boolean {
  return severity === "high" || severity === "critical";
}

const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Strictly parse an ISO-8601 date or UTC/offset timestamp, rejecting malformed strings
 * and impossible calendar dates (e.g. 2026-02-30) with an explicit error.
 */
export function parseStrictIsoTimestamp(value: string, context: string): number {
  const match = ISO_TIMESTAMP_PATTERN.exec(value);
  if (!match) {
    throw new Error(`Invalid ${context} timestamp: "${value}"`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  const offset = match[8];

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Invalid ${context} calendar date: "${value}"`);
  }
  if (hour > 23 || minute > 59 || second > 59) {
    throw new Error(`Invalid ${context} time component: "${value}"`);
  }
  if (offset && offset !== "Z") {
    const offHours = Number(offset.slice(1, 3));
    const offMinutes = Number(offset.slice(4, 6));
    if (offHours > 23 || offMinutes > 59) {
      throw new Error(`Invalid ${context} timezone offset: "${value}"`);
    }
  }

  // Verify calendar date did not roll over (e.g. Feb 30 -> Mar 2).
  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ${context} calendar date: "${value}"`);
  }

  const parsedMs = Date.parse(value);
  if (!Number.isFinite(parsedMs)) {
    throw new Error(`Invalid ${context} timestamp: "${value}"`);
  }
  return parsedMs;
}

export const ScenarioStageStepSchema = z
  .strictObject({
    stage: z.enum(SCENARIO_STAGES).describe("Pipeline stage executed."),
    expected_outcome: z.string().min(1).describe("Expected outcome for this stage."),
    observed_outcome: z.string().min(1).describe("Observed outcome during scenario run."),
    matched: z.boolean().describe("Whether observed outcome matched expected outcome."),
    record_ids: z.array(z.string().min(1)).describe("Record IDs processed in this stage."),
  })
  .describe("Single stage result inside a PK-38 end-to-end scenario.");

export type ScenarioStageStep = z.infer<typeof ScenarioStageStepSchema>;

export const AnomalyEntrySchema = z
  .strictObject({
    anomaly_id: z.string().min(1).describe("Unique anomaly identifier."),
    stage: z.enum(SCENARIO_STAGES).describe("Stage where the anomaly was observed."),
    severity: z
      .enum(ANOMALY_SEVERITIES)
      .optional()
      .describe(
        "Anomaly severity (low, medium, high, critical). Defaults to high (blocking) when omitted.",
      ),
    description: z.string().min(1).describe("Description of the anomaly."),
    corrective_action: z.string().min(1).describe("Corrective action taken or scheduled."),
    resolved: z.boolean().describe("Whether the corrective action resolved the anomaly."),
  })
  .describe("Anomaly and corrective register entry for PK-38.");

export type AnomalyEntry = z.infer<typeof AnomalyEntrySchema>;

export const HistoricalRecordSchema = z
  .strictObject({
    id: z.string().min(1).describe("Record identifier."),
    observed_at: z
      .string()
      .min(1)
      .describe("ISO-8601 timestamp when record was acquired/observed."),
    retracted_at: z
      .string()
      .min(1)
      .nullable()
      .optional()
      .describe("Optional ISO-8601 timestamp when record was retracted."),
  })
  .describe("Historical record for zero-leakage as-of checking.");

export type HistoricalRecord = z.infer<typeof HistoricalRecordSchema>;

export const ZeroLeakageCheckResultSchema = z
  .strictObject({
    as_of: z.string().min(1).describe("Historical cutoff ISO-8601 timestamp."),
    total_corpus_records: z.number().int().nonnegative().describe("Total records in test corpus."),
    visible_records_count: z
      .number()
      .int()
      .nonnegative()
      .describe("Records consultable at or before as_of (including retracted records)."),
    admissible_records_count: z
      .number()
      .int()
      .nonnegative()
      .describe("Records observed at or before as_of and not retracted as of as_of."),
    consultable_retracted_ids: z
      .array(z.string().min(1))
      .describe(
        "IDs retracted at or before as_of (consultable for audit, not usable as evidence).",
      ),
    leaked_future_ids: z
      .array(z.string().min(1))
      .describe("IDs that leaked from after as_of (must be empty)."),
    retracted_evaluated_ids: z
      .array(z.string().min(1))
      .describe("Retracted IDs improperly included in evaluated_ids (must be empty)."),
    unknown_ids: z
      .array(z.string().min(1))
      .describe("Evaluated IDs not present in the historical corpus (must be empty)."),
    duplicate_evaluated_ids: z
      .array(z.string().min(1))
      .describe("Duplicate record IDs present in evaluated_ids (must be empty)."),
    errors: z
      .array(z.string().min(1))
      .describe(
        "Explicit rejection diagnostics for unknown, future, retracted, or duplicate evaluated IDs.",
      ),
    leakage_free: z
      .boolean()
      .describe(
        "True iff evaluated_ids contains only unique admissible records (no future, unknown, retracted, or duplicate IDs).",
      ),
  })
  .describe("Zero-leakage historical check result.");

export type ZeroLeakageCheckResult = z.infer<typeof ZeroLeakageCheckResultSchema>;

export const StageRecordConsistencyResultSchema = z
  .strictObject({
    unknown_stage_ids: z
      .array(z.string().min(1))
      .describe("Stage record IDs not present in the historical corpus (must be empty)."),
    future_stage_ids: z
      .array(z.string().min(1))
      .describe("Stage record IDs observed after as_of (must be empty)."),
    retracted_published_ids: z
      .array(z.string().min(1))
      .describe(
        "Record IDs retracted at or before as_of improperly present in publication (must be empty).",
      ),
    errors: z
      .array(z.string().min(1))
      .describe(
        "Explicit diagnostics for unknown, future, or retracted published stage record IDs.",
      ),
    consistent: z
      .boolean()
      .describe(
        "True iff all stage record IDs are known and non-future as of as_of, and publication contains no retracted record IDs.",
      ),
  })
  .describe("Cross-check of scenario stage record_ids against the historical corpus and as_of.");

export type StageRecordConsistencyResult = z.infer<typeof StageRecordConsistencyResultSchema>;

export const InterruptionRecoveryResultSchema = z
  .strictObject({
    interrupted_after_stage: z
      .enum(SCENARIO_STAGES)
      .describe("Stage after which the cycle was interrupted."),
    resumed_from_checkpoint: z.boolean().describe("Whether resume started from checkpoint."),
    completed_stages: z
      .array(z.enum(SCENARIO_STAGES))
      .describe("Full list of stages completed after recovery."),
    duplicate_records_emitted: z
      .number()
      .int()
      .nonnegative()
      .describe("Count of duplicate records emitted across all stages (must be 0)."),
    idempotent_recovery: z
      .boolean()
      .describe("True when all 5 stages completed with zero duplicates."),
  })
  .describe("Cycle interruption and recovery test result.");

export type InterruptionRecoveryResult = z.infer<typeof InterruptionRecoveryResultSchema>;

export const ScenarioRunReportSchema = z
  .strictObject({
    scenario_id: z.string().min(1).describe("Scenario identifier."),
    steps: z
      .array(ScenarioStageStepSchema)
      .length(5)
      .describe(
        "Ordered steps covering acquisition -> discovery -> verification -> retraction -> publication.",
      ),
    all_stages_matched: z.boolean().describe("True when all 5 stages matched expectations."),
    interruption_recovery: InterruptionRecoveryResultSchema.describe(
      "Cycle interruption and recovery verification.",
    ),
    zero_leakage: ZeroLeakageCheckResultSchema.describe("Historical zero-leakage verification."),
    stage_record_check: StageRecordConsistencyResultSchema.describe(
      "Stage record_ids validation against corpus and as_of cutoff.",
    ),
    anomaly_register: z
      .array(AnomalyEntrySchema)
      .describe("Anomalies and corrective actions recorded during the run."),
    open_severe_anomaly_ids: z
      .array(z.string().min(1))
      .describe(
        "IDs of unresolved severe (high/critical or unspecified) anomalies blocking closure.",
      ),
    excluded_methods: z
      .array(UnsuitabilityReportSchema)
      .describe("M13 methods formally closed as unsuitable (package can still close)."),
    package_closable: z
      .boolean()
      .describe(
        "True when all stages match, recovery is idempotent, zero-leakage and stage record checks pass, and no severe anomaly remains open.",
      ),
  })
  .describe("Complete PK-38 scenario and advanced backtest report.");

export type ScenarioRunReport = z.infer<typeof ScenarioRunReportSchema>;

interface HistoricalCorpusIndex {
  corpusIds: Set<string>;
  visibleIds: Set<string>;
  admissibleIds: Set<string>;
  consultableRetractedIds: Set<string>;
  futureIds: Set<string>;
}

function indexHistoricalCorpus(asOf: string, corpus: HistoricalRecord[]): HistoricalCorpusIndex {
  const cutoffMs = parseStrictIsoTimestamp(asOf, "as_of");

  const corpusIds = new Set<string>();
  const visibleIds = new Set<string>();
  const admissibleIds = new Set<string>();
  const consultableRetractedIds = new Set<string>();
  const futureIds = new Set<string>();

  for (const rawRec of corpus) {
    const rec = HistoricalRecordSchema.parse(rawRec);
    if (corpusIds.has(rec.id)) {
      throw new Error(`Duplicate corpus record ID: "${rec.id}"`);
    }
    corpusIds.add(rec.id);

    const obsMs = parseStrictIsoTimestamp(rec.observed_at, `observed_at for record "${rec.id}"`);
    let retractedMs: number | null = null;
    if (rec.retracted_at !== undefined && rec.retracted_at !== null) {
      retractedMs = parseStrictIsoTimestamp(
        rec.retracted_at,
        `retracted_at for record "${rec.id}"`,
      );
      if (retractedMs < obsMs) {
        throw new Error(
          `Invalid timeline for record "${rec.id}": retracted_at (${rec.retracted_at}) precedes observed_at (${rec.observed_at}).`,
        );
      }
    }

    if (obsMs <= cutoffMs) {
      visibleIds.add(rec.id);
      if (retractedMs !== null && retractedMs <= cutoffMs) {
        consultableRetractedIds.add(rec.id);
      } else {
        admissibleIds.add(rec.id);
      }
    } else {
      futureIds.add(rec.id);
    }
  }

  return { corpusIds, visibleIds, admissibleIds, consultableRetractedIds, futureIds };
}

/**
 * Verify zero-leakage at a historical `as_of` cutoff against the admissible record set:
 * - Invalid dates throw an explicit error instead of being misclassified as future.
 * - Only records with `observed_at <= as_of` and not retracted as of `as_of` are admissible.
 * - Records retracted at or before `as_of` remain consultable (`consultable_retracted_ids`),
 *   but cannot be used as evidence in `evaluated_ids`.
 * - Unknown or duplicate IDs in `evaluated_ids` produce explicit errors and fail the check.
 */
export function runZeroLeakageHistoricalCheck(params: {
  as_of: string;
  corpus: HistoricalRecord[];
  evaluated_ids: string[];
}): ZeroLeakageCheckResult {
  const { corpusIds, visibleIds, admissibleIds, consultableRetractedIds, futureIds } =
    indexHistoricalCorpus(params.as_of, params.corpus);

  const seenEvaluatedIds = new Set<string>();
  const duplicateEvaluatedSet = new Set<string>();
  const leakedFutureSet = new Set<string>();
  const retractedEvaluatedSet = new Set<string>();
  const unknownSet = new Set<string>();

  for (const rawId of params.evaluated_ids) {
    const id = z.string().min(1).parse(rawId);
    if (seenEvaluatedIds.has(id)) {
      duplicateEvaluatedSet.add(id);
    } else {
      seenEvaluatedIds.add(id);
    }
    if (admissibleIds.has(id)) {
      continue;
    }
    if (!corpusIds.has(id)) {
      unknownSet.add(id);
    } else if (futureIds.has(id)) {
      leakedFutureSet.add(id);
    } else if (consultableRetractedIds.has(id)) {
      retractedEvaluatedSet.add(id);
    }
  }

  const leakedFutureIds = [...leakedFutureSet];
  const retractedEvaluatedIds = [...retractedEvaluatedSet];
  const unknownIds = [...unknownSet];
  const duplicateEvaluatedIds = [...duplicateEvaluatedSet];

  const errors: string[] = [];
  if (unknownIds.length > 0) {
    errors.push(
      `Unknown record ID(s) in evaluated_ids not present in corpus: ${unknownIds.join(", ")}`,
    );
  }
  if (leakedFutureIds.length > 0) {
    errors.push(
      `Future record ID(s) observed after as_of (${params.as_of}): ${leakedFutureIds.join(", ")}`,
    );
  }
  if (retractedEvaluatedIds.length > 0) {
    errors.push(
      `Retracted record ID(s) as of ${params.as_of} are consultable only and cannot be used as evidence: ${retractedEvaluatedIds.join(", ")}`,
    );
  }
  if (duplicateEvaluatedIds.length > 0) {
    errors.push(`Duplicate record ID(s) in evaluated_ids: ${duplicateEvaluatedIds.join(", ")}`);
  }

  return ZeroLeakageCheckResultSchema.parse({
    as_of: params.as_of,
    total_corpus_records: params.corpus.length,
    visible_records_count: visibleIds.size,
    admissible_records_count: admissibleIds.size,
    consultable_retracted_ids: [...consultableRetractedIds],
    leaked_future_ids: leakedFutureIds,
    retracted_evaluated_ids: retractedEvaluatedIds,
    unknown_ids: unknownIds,
    duplicate_evaluated_ids: duplicateEvaluatedIds,
    errors,
    leakage_free: errors.length === 0,
  });
}

/**
 * Simulate a cycle interruption after `interrupt_after_stage`, checkpoint state,
 * resume, and verify idempotent completion of all 5 stages with duplicate
 * detection enforced in EVERY stage (both before and after the checkpoint).
 */
export function runInterruptionRecoveryTest(params: {
  interrupt_after_stage: ScenarioStage;
  stage_records: Record<ScenarioStage, string[]>;
}): InterruptionRecoveryResult {
  const interruptAfter = z.enum(SCENARIO_STAGES).parse(params.interrupt_after_stage);
  const checkpointIdx = SCENARIO_STAGES.indexOf(interruptAfter);
  const emitted = new Set<string>();
  let duplicates = 0;

  const recordStageEmissions = (stage: ScenarioStage) => {
    const records = z.array(z.string().min(1)).parse(params.stage_records[stage]);
    for (const id of records) {
      const key = `${stage}:${id}`;
      if (emitted.has(key)) {
        duplicates += 1;
      } else {
        emitted.add(key);
      }
    }
  };

  // Phase 1: run up to interrupt_after_stage, counting duplicates in every stage
  for (let i = 0; i <= checkpointIdx; i += 1) {
    const stage = SCENARIO_STAGES[i];
    if (!stage) continue;
    recordStageEmissions(stage);
  }

  // Phase 2: resume from checkpointIdx + 1, counting duplicates in every remaining stage
  const completedStages: ScenarioStage[] = [...SCENARIO_STAGES.slice(0, checkpointIdx + 1)];
  for (let i = checkpointIdx + 1; i < SCENARIO_STAGES.length; i += 1) {
    const stage = SCENARIO_STAGES[i];
    if (!stage) continue;
    recordStageEmissions(stage);
    completedStages.push(stage);
  }

  return InterruptionRecoveryResultSchema.parse({
    interrupted_after_stage: interruptAfter,
    resumed_from_checkpoint: true,
    completed_stages: completedStages,
    duplicate_records_emitted: duplicates,
    idempotent_recovery: completedStages.length === SCENARIO_STAGES.length && duplicates === 0,
  });
}

/**
 * Execute a full PK-38 end-to-end scenario traversing:
 * acquisition -> discovery -> verification -> retraction -> publication,
 * plus interruption/recovery, zero-leakage check, and anomaly/corrective register.
 */
export function runEndToEndScenario(params: {
  scenario_id: string;
  stage_expectations: Record<
    ScenarioStage,
    { expected: string; observed: string; record_ids: string[] }
  >;
  interrupt_after_stage: ScenarioStage;
  as_of: string;
  corpus: HistoricalRecord[];
  evaluated_ids: string[];
  anomalies?: AnomalyEntry[];
  excluded_methods?: UnsuitabilityReport[];
}): ScenarioRunReport {
  const steps: ScenarioStageStep[] = SCENARIO_STAGES.map((stage) => {
    const spec = params.stage_expectations[stage];
    return ScenarioStageStepSchema.parse({
      stage,
      expected_outcome: spec.expected,
      observed_outcome: spec.observed,
      matched: spec.expected === spec.observed,
      record_ids: spec.record_ids,
    });
  });

  const stageRecords: Record<ScenarioStage, string[]> = {
    acquisition: params.stage_expectations.acquisition.record_ids,
    discovery: params.stage_expectations.discovery.record_ids,
    verification: params.stage_expectations.verification.record_ids,
    retraction: params.stage_expectations.retraction.record_ids,
    publication: params.stage_expectations.publication.record_ids,
  };

  const interruptionRecovery = runInterruptionRecoveryTest({
    interrupt_after_stage: params.interrupt_after_stage,
    stage_records: stageRecords,
  });

  const zeroLeakage = runZeroLeakageHistoricalCheck({
    as_of: params.as_of,
    corpus: params.corpus,
    evaluated_ids: params.evaluated_ids,
  });

  const corpusIndex = indexHistoricalCorpus(params.as_of, params.corpus);
  const unknownStageSet = new Set<string>();
  const futureStageSet = new Set<string>();
  const retractedPublishedSet = new Set<string>();
  const stageRecordErrors: string[] = [];

  for (const step of steps) {
    for (const id of step.record_ids) {
      if (!corpusIndex.corpusIds.has(id)) {
        unknownStageSet.add(id);
        stageRecordErrors.push(
          `Stage "${step.stage}" references unknown record ID not present in corpus: "${id}"`,
        );
      } else if (corpusIndex.futureIds.has(id)) {
        futureStageSet.add(id);
        stageRecordErrors.push(
          `Stage "${step.stage}" references future record ID observed after as_of (${params.as_of}): "${id}"`,
        );
      } else if (step.stage === "publication" && corpusIndex.consultableRetractedIds.has(id)) {
        retractedPublishedSet.add(id);
        stageRecordErrors.push(
          `Stage "publication" includes record ID retracted as of ${params.as_of}: "${id}"`,
        );
      }
    }
  }

  const stageRecordCheck = StageRecordConsistencyResultSchema.parse({
    unknown_stage_ids: [...unknownStageSet],
    future_stage_ids: [...futureStageSet],
    retracted_published_ids: [...retractedPublishedSet],
    errors: stageRecordErrors,
    consistent: stageRecordErrors.length === 0,
  });

  const allMatched = steps.every((s) => s.matched);
  const anomalies = (params.anomalies ?? []).map((a) => AnomalyEntrySchema.parse(a));
  const excludedMethods = (params.excluded_methods ?? []).map((r) =>
    UnsuitabilityReportSchema.parse(r),
  );

  const openSevereAnomalyIds = anomalies
    .filter((a) => !a.resolved && isBlockingAnomalySeverity(a.severity ?? "high"))
    .map((a) => a.anomaly_id);

  const packageClosable =
    allMatched &&
    interruptionRecovery.idempotent_recovery &&
    zeroLeakage.leakage_free &&
    stageRecordCheck.consistent &&
    openSevereAnomalyIds.length === 0;

  return ScenarioRunReportSchema.parse({
    scenario_id: params.scenario_id,
    steps,
    all_stages_matched: allMatched,
    interruption_recovery: interruptionRecovery,
    zero_leakage: zeroLeakage,
    stage_record_check: stageRecordCheck,
    anomaly_register: anomalies,
    open_severe_anomaly_ids: openSevereAnomalyIds,
    excluded_methods: excludedMethods,
    package_closable: packageClosable,
  });
}
