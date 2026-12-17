export type Baseline =
  | { verdict: "incomplete" | "failed"; terminal: true; exactSlot: true }
  | { verdict: "delivered" | "verified_empty"; terminal: true; exactSlot: true }
  | { verdict: "unknown"; terminal: boolean; exactSlot: boolean };

export interface ConnectedPilotEvidence {
  baseline: Baseline;
  githubReadable: boolean;
  confirmedNoOtherBRun: boolean;
  confirmedNoEditorialWrite: boolean;
  confirmedNoPendingEditorial: boolean;
  dispatch: "none_proved" | "accepted" | "uncertain";
}

export function connectorPilotDecision(input: ConnectedPilotEvidence) {
  if (input.dispatch !== "none_proved") return "observe_only_dispatch_already_attempted";
  if (!input.baseline.exactSlot || !input.baseline.terminal)
    return "observe_only_baseline_uncertain";
  if (
    !input.githubReadable ||
    !input.confirmedNoOtherBRun ||
    !input.confirmedNoEditorialWrite ||
    !input.confirmedNoPendingEditorial
  )
    return "observe_only_overlap_or_unverified";
  if (input.baseline.verdict !== "failed" && input.baseline.verdict !== "incomplete")
    return "observe_only_no_recovery_needed";
  return "one_dispatch_allowed";
}
