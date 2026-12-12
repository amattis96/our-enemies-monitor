import { describe, expect, it } from "vitest";
import {
  type ConnectedPilotEvidence,
  connectorPilotDecision,
} from "../../src/automation/connected-pilot.ts";

const confirmed: ConnectedPilotEvidence = {
  baseline: { verdict: "incomplete", terminal: true, exactSlot: true },
  githubReadable: true,
  confirmedNoOtherBRun: true,
  confirmedNoEditorialWrite: true,
  confirmedNoPendingEditorial: true,
  dispatch: "none_proved",
};

describe("pilot with the connected scheduler only", () => {
  it("allows one retry only for a terminal incomplete baseline", () => {
    expect(connectorPilotDecision(confirmed)).toBe("one_dispatch_allowed");
    expect(
      connectorPilotDecision({
        ...confirmed,
        baseline: { terminal: true, exactSlot: true, verdict: "failed" },
      }),
    ).toBe("one_dispatch_allowed");
  });

  it("refuses unknown, in-progress, or negative-but-complete baselines", () => {
    for (const baseline of [
      { verdict: "unknown", terminal: false, exactSlot: true },
      { verdict: "unknown", terminal: true, exactSlot: false },
      { verdict: "verified_empty", terminal: true, exactSlot: true },
      { verdict: "delivered", terminal: true, exactSlot: true },
    ] as const) {
      expect(connectorPilotDecision({ ...confirmed, baseline })).toMatch(/^observe_only_/);
    }
  });

  it("takes no second action even when the first dispatch receipt is uncertain", () => {
    for (const dispatch of ["uncertain", "accepted"] as const) {
      expect(connectorPilotDecision({ ...confirmed, dispatch })).toBe(
        "observe_only_dispatch_already_attempted",
      );
    }
  });

  it("stops on every source of unverified or overlapping execution", () => {
    for (const key of [
      "githubReadable",
      "confirmedNoOtherBRun",
      "confirmedNoEditorialWrite",
      "confirmedNoPendingEditorial",
    ] as const) {
      expect(connectorPilotDecision({ ...confirmed, [key]: false })).toBe(
        "observe_only_overlap_or_unverified",
      );
    }
  });
});
