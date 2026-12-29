import { readFileSync } from "node:fs";
import { repoPath } from "../pipeline/paths.ts";
import type { ScheduledSlot } from "./missed.ts";

/**
 * Cadences of the scheduled tasks (PK-08, PK-16). `docs/automation/TASKS.md`
 * is the only source: the calendar rules read back from ChatGPT Automations and
 * the table of the other activities. The site, the engine manifest, the README
 * and the missed-run detector all derive from it.
 */
export const TASKS_PATH = repoPath("docs/automation/TASKS.md");
export const TASKS_TIMEZONE = "Europe/Rome";

export type CadenceStatus = "active" | "paused" | "event_driven";
export const CADENCE_STATUS_LABELS = {
  active: { it: "Attivo", en: "Active" },
  paused: { it: "Sospeso", en: "Paused" },
  event_driven: { it: "Su evento", en: "Event-driven" },
} satisfies Record<CadenceStatus, { it: string; en: string }>;
export type CadenceRule = {
  freq: "DAILY" | "WEEKLY";
  /** iCalendar weekday codes, Monday first; empty for a daily rule. */
  days: string[];
  /** Local times `HH:MM`, sorted. */
  times: string[];
};
export type TaskCadence = {
  task_id: string;
  /** Task code used in run manifests (`A`, `C-EXT`), or null for a workflow. */
  code: string | null;
  role: string;
  status: CadenceStatus;
  timezone: string;
  /** Local start of the calendar rule (`YYYY-MM-DDTHH:MM`), when it has one. */
  start: string | null;
  rule: CadenceRule | null;
  label: { it: string; en: string };
};

const ACTIVITIES: Record<string, { code: string | null; role: string }> = {
  task_a_osint_ingest: { code: "A", role: "acquisition_and_ingest" },
  task_b_editorial: { code: "B", role: "editorial_drafting" },
  task_c_review_fix: { code: "C", role: "review_and_verification" },
  task_c_ext_events: { code: "C-EXT", role: "event_release" },
  task_d_legacy_merge: { code: "D", role: "merge_retired" },
  auto_merge_workflow: { code: null, role: "automated_integration" },
  task_e_discovery: { code: "E", role: "discovery" },
  task_f_ai_benchmark: { code: "F", role: "benchmark" },
};

/** Headings of the sections that hold a calendar rule. */
const HEADINGS: Record<string, string> = {
  "Our Enemies Monitor OSINT & Ingest": "task_a_osint_ingest",
  "Our Enemies Monitor Editorial": "task_b_editorial",
  "Our Enemies Monitor | C Review & Fix": "task_c_review_fix",
  "Our Enemies Monitor | C-EXT Eventi": "task_c_ext_events",
};

const DAYS = [
  { code: "MO", it: "lunedì", en: "Monday" },
  { code: "TU", it: "martedì", en: "Tuesday" },
  { code: "WE", it: "mercoledì", en: "Wednesday" },
  { code: "TH", it: "giovedì", en: "Thursday" },
  { code: "FR", it: "venerdì", en: "Friday" },
  { code: "SA", it: "sabato", en: "Saturday" },
  { code: "SU", it: "domenica", en: "Sunday" },
];

const list = (items: string[], and: string) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`;

export function parseCadenceRule(text: string): CadenceRule {
  const parts = new Map<string, string>();
  for (const pair of text.split(";")) {
    const [key = "", value = ""] = pair.split("=");
    if (!["FREQ", "BYDAY", "BYHOUR", "BYMINUTE"].includes(key) || value === "" || parts.has(key)) {
      throw new Error(`Unsupported calendar rule: ${text}`);
    }
    parts.set(key, value);
  }
  const numbers = (key: string, limit: number) =>
    (parts.get(key) ?? "").split(",").map((raw) => {
      if (!/^\d{1,2}$/.test(raw) || Number(raw) >= limit) {
        throw new Error(`Unsupported calendar rule: ${text}`);
      }
      return raw.padStart(2, "0");
    });
  const freq = parts.get("FREQ");
  const wanted = parts.get("BYDAY")?.split(",") ?? [];
  const days = DAYS.map((d) => d.code).filter((code) => wanted.includes(code));
  if (
    (freq !== "DAILY" && freq !== "WEEKLY") ||
    days.length !== wanted.length ||
    (freq === "WEEKLY") !== days.length > 0
  ) {
    throw new Error(`Unsupported calendar rule: ${text}`);
  }
  const times = numbers("BYHOUR", 24).flatMap((h) =>
    numbers("BYMINUTE", 60).map((m) => `${h}:${m}`),
  );
  return { freq, days, times: [...new Set(times)].sort() };
}

function ruleLabel(rule: CadenceRule): { it: string; en: string } {
  const days = DAYS.filter((d) => rule.days.includes(d.code));
  const it =
    rule.freq === "DAILY"
      ? "ogni giorno"
      : `ogni ${list(
          days.map((d) => d.it),
          "e",
        )}`;
  const en =
    rule.freq === "DAILY"
      ? "every day"
      : `every ${list(
          days.map((d) => d.en),
          "and",
        )}`;
  const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  return {
    it: `${upper(it)} alle ${list(rule.times, "e")}`,
    en: `${upper(en)} at ${list(rule.times, "and")}`,
  };
}

function activity(task_id: string): { code: string | null; role: string } {
  const found = ACTIVITIES[task_id];
  if (!found) throw new Error(`Unknown activity in TASKS.md: ${task_id}`);
  return found;
}

/** Parse TASKS.md; a section, rule or row the code does not know is an error, never skipped. */
export function parseTaskCadences(markdown: string): TaskCadence[] {
  const found = new Map<string, TaskCadence>();
  const add = (cadence: TaskCadence) => {
    if (found.has(cadence.task_id)) throw new Error(`Duplicate cadence: ${cadence.task_id}`);
    found.set(cadence.task_id, cadence);
  };

  for (const section of markdown.split(/^## /m).slice(1)) {
    const heading = section.split("\n", 1)[0]?.trim() ?? "";
    const events = section.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? [];
    if (events.length === 0) continue;
    const task_id = HEADINGS[heading];
    const start = /^DTSTART;TZID=Europe\/Rome:(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)\d\d$/m.exec(
      events[0] ?? "",
    );
    const rule = /^RRULE:(\S+)$/m.exec(events[0] ?? "")?.[1];
    if (!task_id || events.length > 1 || !start || !rule) {
      throw new Error(`Unreadable schedule in TASKS.md: ${heading}`);
    }
    const parsed = parseCadenceRule(rule);
    add({
      task_id,
      ...activity(task_id),
      status: "active",
      timezone: TASKS_TIMEZONE,
      start: `${start[1]}-${start[2]}-${start[3]}T${start[4]}:${start[5]}`,
      rule: parsed,
      label: ruleLabel(parsed),
    });
  }

  for (const row of markdown.matchAll(/^\| `([a-z_]+)` \|(.*)\|$/gm)) {
    const task_id = row[1] ?? "";
    const [status = "", rule = "", it = "", en = ""] = (row[2] ?? "")
      .split("|")
      .map((c) => c.trim());
    if (!["active", "paused", "event_driven"].includes(status) || (rule === "" && !(it && en))) {
      throw new Error(`Unreadable activity in TASKS.md: ${task_id}`);
    }
    const parsed = rule === "" ? null : parseCadenceRule(rule.replaceAll("`", ""));
    add({
      task_id,
      ...activity(task_id),
      status: status as CadenceStatus,
      timezone: TASKS_TIMEZONE,
      start: null,
      rule: parsed,
      label: parsed ? ruleLabel(parsed) : { it, en },
    });
  }

  const missing = Object.keys(ACTIVITIES).filter((id) => !found.has(id));
  if (missing.length > 0) throw new Error(`TASKS.md does not describe: ${missing.join(", ")}`);
  return Object.keys(ACTIVITIES).map((id) => found.get(id) as TaskCadence);
}

export function readTaskCadences(file: string = TASKS_PATH): TaskCadence[] {
  return parseTaskCadences(readFileSync(file, "utf8"));
}

/** UTC instant of a local wall-clock time; a time skipped by daylight saving moves forward. */
function toUtc(day: string, time: string, timeZone: string): Date {
  const local = Date.parse(`${day}T${time}:00Z`);
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    dateStyle: "short",
    timeStyle: "medium",
  });
  const offset = (at: number) => Date.parse(`${format.format(at).replace(" ", "T")}Z`) - at;
  const guess = local - offset(local);
  return new Date(local - offset(guess));
}

/** Expected slots of the active cadences between two UTC instants (from included, to excluded). */
export function expectedSlots(
  cadences: readonly TaskCadence[],
  from: string,
  to: string,
): ScheduledSlot[] {
  const [first, last] = [Date.parse(from), Date.parse(to)];
  if (Number.isNaN(first) || Number.isNaN(last)) throw new Error(`Invalid window: ${from} ${to}`);
  const slots: ScheduledSlot[] = [];
  for (const cadence of cadences) {
    if (cadence.status !== "active" || !cadence.rule || !cadence.code) continue;
    // One day of margin on both sides covers the distance between UTC and local dates.
    for (let at = first - 86_400_000; at < last + 86_400_000; at += 86_400_000) {
      const day = new Date(at).toISOString().slice(0, 10);
      const weekday = DAYS[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7]?.code ?? "";
      if (cadence.rule.freq === "WEEKLY" && !cadence.rule.days.includes(weekday)) continue;
      for (const time of cadence.rule.times) {
        if (cadence.start && `${day}T${time}` < cadence.start) continue;
        const utc = toUtc(day, time, cadence.timezone);
        if (utc.getTime() < first || utc.getTime() >= last) continue;
        const scheduled_at = utc.toISOString().replace(".000Z", "Z");
        slots.push({
          slot_id: `${cadence.code}-${scheduled_at.replace(/[-:]/g, "")}`,
          task: cadence.code,
          role: cadence.role,
          provider: "openai-chatgpt",
          model: "none",
          scheduled_at,
        });
      }
    }
  }
  return slots.sort(
    (a, b) => a.scheduled_at.localeCompare(b.scheduled_at) || a.task.localeCompare(b.task),
  );
}
