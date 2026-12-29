import { execFileSync } from "node:child_process";
import { z } from "zod";
import { REPO_ROOT } from "../pipeline/paths.ts";

/**
 * Daily outcome of the acquisition task, from the register the Delivery
 * supervisor writes on its own branch (docs/automation/DELIVERY.md). The branch
 * is never merged and its content is a hint: only the day, a known outcome and
 * the PR number are read, never a free text.
 */
export const DELIVERY_REGISTER_REF = "refs/remotes/origin/automation/oem-state";
export const DELIVERY_REGISTER_FILE = "docs/automation/queue.json";

export const ACQUISITION_OUTCOMES = [
  "archived",
  "declined",
  "no_results",
  "gap",
  "unrecorded",
  "open",
] as const;
export type AcquisitionOutcome = (typeof ACQUISITION_OUTCOMES)[number];
export type AcquisitionDay = { day: string; outcome: AcquisitionOutcome; pr: number | null };
export type AcquisitionRegister = {
  /** Commit of the register, and its UTC time. */
  commit: string;
  recorded_at: string;
  days: AcquisitionDay[];
};

/** Any status not listed here is work in progress. */
const OUTCOME_OF_STATUS: Record<string, AcquisitionOutcome> = {
  merged: "archived",
  rejected: "declined",
  negative_pending_review: "no_results",
  gap: "gap",
  missing: "unrecorded",
  missing_order: "unrecorded",
};

const RegisterSchema = z.object({ queue: z.record(z.string(), z.unknown()) });
const RowSchema = z.object({
  status: z.string().min(1),
  pr: z.number().int().positive().optional(),
});

/** One entry per day (`A:YYYY-MM-DD` rows), most recent first. Malformed input throws. */
export function projectAcquisitionDays(register: unknown): AcquisitionDay[] {
  return Object.entries(RegisterSchema.parse(register).queue)
    .flatMap(([key, value]) => {
      const day = /^A:(\d{4}-\d\d-\d\d)$/.exec(key)?.[1];
      if (!day) return [];
      const row = RowSchema.parse(value);
      return [{ day, outcome: OUTCOME_OF_STATUS[row.status] ?? "open", pr: row.pr ?? null }];
    })
    .sort((a, b) => b.day.localeCompare(a.day));
}

/** Days to show: the latest ones, and every gap however old. */
export function visibleAcquisitionDays(days: readonly AcquisitionDay[], latest = 14) {
  return days.filter((day, index) => index < latest || day.outcome === "gap");
}

/**
 * Read the register from the fetched branch. Null when the checkout does not
 * have it or it is unreadable: the site then says so instead of showing zero.
 */
export function readAcquisitionRegister(
  root: string = REPO_ROOT,
  ref: string = DELIVERY_REGISTER_REF,
): AcquisitionRegister | null {
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  try {
    const [commit = "", time = ""] = git("log", "-1", "--format=%H %ct", ref, "--")
      .trim()
      .split(" ");
    const days = projectAcquisitionDays(
      JSON.parse(git("show", `${commit}:${DELIVERY_REGISTER_FILE}`)),
    );
    return { commit, recorded_at: new Date(Number(time) * 1000).toISOString(), days };
  } catch (error) {
    console.warn(`Delivery register unavailable: ${(error as Error).message.split("\n")[0]}`);
    return null;
  }
}
