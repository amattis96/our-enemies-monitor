import type { Lane } from "./state.ts";

const rome = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
});

export interface Slot {
  lane: Lane;
  key: string;
  due: number;
}

export function eligibleSlots(now: number, lookbackMinutes = 180): Slot[] {
  if (
    !Number.isSafeInteger(now) ||
    !Number.isInteger(lookbackMinutes) ||
    lookbackMinutes < 0 ||
    lookbackMinutes > 7 * 1440
  )
    throw new Error("INVALID_WINDOW");
  const end = Math.floor(now / 60_000) * 60_000;
  const found = new Map<string, Slot>();
  for (let due = end - 60_000 * lookbackMinutes; due <= end; due += 60_000) {
    const p = Object.fromEntries(rome.formatToParts(due).map(({ type, value }) => [type, value]));
    const lane =
      p.hour === "00" && p.minute === "30"
        ? "acquire"
        : // In spring the missing 02:00 moves to 03:00; in fall lexical slot
          // deduplication guarantees a repeated wall-clock slot is one job.
          ((p.hour === "02" && p.minute === "00") || (p.hour === "03" && p.minute === "00")) &&
            ["Mon", "Wed", "Fri"].includes(p.weekday ?? "")
          ? "editorial"
          : undefined;
    if (!lane) continue;
    if (p.hour === "03") {
      const past = rome.formatToParts(due - 60_000).find((v) => v.type === "hour")?.value;
      if (past !== "01") continue;
    }
    const key = `${p.year}-${p.month}-${p.day}`;
    const identity = `${lane}:${key}`;
    if (!found.has(identity)) found.set(identity, { lane, key, due });
  }
  return [...found.values()];
}
