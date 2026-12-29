import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  detectMissedRuns,
  expectedSlots,
  loadRunManifests,
  type RunManifest,
  RunManifestSchema,
  readAcquisitionRegister,
  readTaskCadences,
  type ScheduledSlot,
  ScheduledSlotSchema,
} from "../runs/index.ts";

function usage(): string {
  return [
    "Usage: node src/cli/check-missed-runs.ts [options]",
    "",
    "Compares the scheduled slots of docs/automation/TASKS.md with the manifests stored by",
    "pnpm runs:record, and lists the acquisition gaps of the Delivery register. Writes nothing.",
    "A slot without a manifest is an unrecorded run: check that it never started before",
    "recording it as missed.",
    "",
    "Options:",
    "  --slots <path>           JSON array of ScheduledSlot objects (default: slots of TASKS.md)",
    "  --manifests <path>       JSON array of RunManifest objects (default: docs/runs/manifests/)",
    "  --days <n>               Days before --now covered by the default slots (default: 7)",
    "  --now <utc>              Reference UTC ISO-8601 timestamp (defaults to now)",
    "  --grace-minutes <n>      Default grace window in minutes (default: 30)",
    "  --dry-run                Evaluate and print JSON summary without writing files",
    "  -h, --help               Show this help message",
  ].join("\n");
}

function readJsonArray<T>(filePath: string, parseItem: (raw: unknown) => T): T[] {
  const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error(`Expected JSON array in ${filePath}`);
  }
  return parsed.map(parseItem);
}

function run(): void {
  const { values } = parseArgs({
    options: {
      slots: { type: "string" },
      manifests: { type: "string" },
      now: { type: "string" },
      days: { type: "string", default: "7" },
      "grace-minutes": { type: "string", default: "30" },
      "dry-run": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    console.log(usage());
    return;
  }

  const now = values.now ?? new Date().toISOString();
  const days = Number(values.days);
  if (!Number.isInteger(days) || days < 1 || Number.isNaN(Date.parse(now))) {
    throw new Error("--days must be a positive integer and --now a UTC timestamp");
  }
  const from = new Date(Date.parse(now) - days * 86_400_000).toISOString();
  const slots: ScheduledSlot[] = values.slots
    ? readJsonArray(values.slots, (raw) => ScheduledSlotSchema.parse(raw))
    : expectedSlots(readTaskCadences(), from, now);
  const manifests: RunManifest[] = values.manifests
    ? readJsonArray(values.manifests, (raw) => RunManifestSchema.parse(raw))
    : loadRunManifests().manifests;
  const graceMinutes = Number.parseInt(values["grace-minutes"], 10);
  if (Number.isNaN(graceMinutes) || graceMinutes < 0) {
    throw new Error(`Invalid --grace-minutes value: ${values["grace-minutes"]}`);
  }

  const result = detectMissedRuns(slots, manifests, {
    now,
    defaultGraceMinutes: graceMinutes,
  });

  console.log(
    JSON.stringify(
      {
        dry_run: values["dry-run"],
        checked_at: result.checked_at,
        slots_checked: slots.length,
        matched_count: result.matched_slot_ids.length,
        pending_count: result.pending_slot_ids.length,
        missed_count: result.missed.length,
        acquisition_gaps:
          readAcquisitionRegister()?.days.flatMap((d) => (d.outcome === "gap" ? [d.day] : [])) ??
          null,
        missed: result.missed,
      },
      null,
      2,
    ),
  );
}

run();
