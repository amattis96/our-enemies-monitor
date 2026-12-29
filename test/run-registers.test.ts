import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkEngineManifestCoherence,
  engineCadences,
  loadPublicRunManifests,
  readEngineManifest,
} from "../src/engine/manifest.ts";
import { REPO_ROOT, repoPath } from "../src/pipeline/paths.ts";
import {
  DEFAULT_RUN_MANIFESTS_DIR,
  DELIVERY_REGISTER_FILE,
  detectMissedRuns,
  expectedSlots,
  parseCadenceRule,
  parseTaskCadences,
  projectAcquisitionDays,
  readAcquisitionRegister,
  readTaskCadences,
  TASKS_PATH,
  visibleAcquisitionDays,
} from "../src/runs/index.ts";

const page = (file: string) => readFileSync(repoPath(`web/src/pages/[...lang]/${file}`), "utf8");

// Rows of automation/oem-state at 079325d (29 December 2026), copied unchanged.
const REGISTER = {
  queue: {
    "A:2026-12-19": { status: "missing" },
    "A:2026-12-21": { pr: 120, severity: "ok", since: 1798203011, status: "merged" },
    "A:2026-12-22": { pr: 158, severity: "ok", since: 1798299260, status: "merged" },
    "A:2026-12-23": { progress: "ready", severity: "gap", since: 1798081730, status: "gap" },
    "A:2026-12-24": { progress: "ready", severity: "gap", since: 1798166661, status: "gap" },
    "A:2026-12-26": { pr: 187, severity: "ok", since: 1798566014, status: "rejected" },
    "A:2026-12-29": { pr: 226, severity: "pending", since: 1798566014, status: "pr_open" },
    "B1:2026-12-23": { severity: "ok", since: 1797996930, status: "saved" },
    ingest: { severity: "ok", since: 1798472246, status: "empty" },
  },
  status: { blocks: [] },
};

describe("recorded runs on /stato/ (D02)", () => {
  it("reads every manifest of the run store by default", () => {
    const stored = readdirSync(DEFAULT_RUN_MANIFESTS_DIR).filter((n) => n.endsWith(".json"));
    expect(stored.length).toBeGreaterThan(0);
    expect(
      loadPublicRunManifests()
        .map((r) => `${r.run_id}.json`)
        .sort(),
    ).toEqual(stored.sort());
  });

  it("fails on an unreadable manifest instead of publishing a lower count", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "oem-runs-"));
    try {
      writeFileSync(path.join(dir, "bad.json"), JSON.stringify({ run_id: "bad" }));
      expect(() => loadPublicRunManifests(dir)).toThrow("Invalid run manifest: bad.json");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("daily acquisition gaps (D02)", () => {
  it("derives the gaps of 23 and 24 December from the register", () => {
    const days = projectAcquisitionDays(REGISTER);
    expect(days.map((d) => d.day)[0]).toBe("2026-12-29");
    expect(days.filter((d) => d.outcome === "gap").map((d) => d.day)).toEqual([
      "2026-12-24",
      "2026-12-23",
    ]);
    expect(Object.fromEntries(days.map((d) => [d.day, d.outcome]))).toMatchObject({
      "2026-12-19": "unrecorded",
      "2026-12-21": "archived",
      "2026-12-26": "declined",
      "2026-12-29": "open",
    });
    expect(days).toHaveLength(7);
  });

  it("follows the register, with no day written in the code or in the page", () => {
    const queue = {
      "A:2027-01-05": { status: "gap" },
      "A:2026-12-23": { status: "merged", pr: 9 },
    };
    expect(projectAcquisitionDays({ queue })).toEqual([
      { day: "2027-01-05", outcome: "gap", pr: null },
      { day: "2026-12-23", outcome: "archived", pr: 9 },
    ]);
    for (const text of [
      page("stato.astro"),
      readFileSync(repoPath("src/runs/acquisition-days.ts"), "utf8"),
    ]) {
      expect(text).not.toMatch(/2026-12-2|2[34] dic|2[34] Dec/i);
    }
  });

  it("keeps old gaps visible and rejects malformed rows", () => {
    const days = Array.from({ length: 30 }, (_, i) => ({
      day: `2026-11-${String(30 - i).padStart(2, "0")}`,
      outcome: i === 25 ? ("gap" as const) : ("archived" as const),
      pr: null,
    }));
    expect(visibleAcquisitionDays(days).map((d) => d.day)).toEqual([
      ...days.slice(0, 14).map((d) => d.day),
      "2026-11-05",
    ]);
    expect(() => projectAcquisitionDays({ queue: { "A:2026-12-23": {} } })).toThrow();
    expect(() => projectAcquisitionDays({})).toThrow();
  });

  describe("from Git", () => {
    afterEach(() => vi.restoreAllMocks());
    const git = (cwd: string, ...args: string[]) => {
      const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
      );
      return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.org", ...args], {
        cwd,
        env: { ...env, GIT_COMMITTER_DATE: "2026-12-29T17:41:55Z" },
        encoding: "utf8",
      }).trim();
    };

    it("reads the fetched register, and reports a missing or broken one as unavailable", () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const dir = mkdtempSync(path.join(tmpdir(), "oem-register-"));
      const file = path.join(dir, DELIVERY_REGISTER_FILE);
      try {
        git(dir, "init", "-q");
        expect(readAcquisitionRegister(dir, "HEAD")).toBeNull();
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify(REGISTER));
        git(dir, "add", "-A");
        git(dir, "commit", "-qm", "queue");
        const found = readAcquisitionRegister(dir, "HEAD");
        expect(found?.commit).toBe(git(dir, "rev-parse", "HEAD"));
        expect(found?.recorded_at).toBe("2026-12-29T17:41:55.000Z");
        expect(found?.days).toEqual(projectAcquisitionDays(REGISTER));
        writeFileSync(file, "{");
        git(dir, "commit", "-qam", "broken");
        expect(readAcquisitionRegister(dir, "HEAD")).toBeNull();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});

describe("one source for the schedules (D03)", () => {
  const cadences = readTaskCadences();
  const find = (id: string) => cadences.find((c) => c.task_id === id);

  it("reads the calendar rules of TASKS.md", () => {
    const rules = [...readFileSync(TASKS_PATH, "utf8").matchAll(/^RRULE:(\S+)$/gm)];
    const active = cadences.filter((c) => c.status === "active").map((c) => c.task_id);
    // Every rule in the file is one active task, plus the weekly benchmark in the table.
    expect(active).toHaveLength(rules.length + 1);
    expect(find("task_e_discovery")?.status).toBe("paused");
    expect(find("task_d_legacy_merge")?.status).toBe("paused");
    expect(find("task_a_osint_ingest")?.label).toEqual({
      it: "Ogni giorno alle 00:30, 01:30, 09:30, 13:30 e 16:30",
      en: "Every day at 00:30, 01:30, 09:30, 13:30 and 16:30",
    });
    expect(find("task_f_ai_benchmark")?.label.it).toBe("Ogni domenica alle 07:00");
  });

  it("keeps the engine manifest equal to TASKS.md", () => {
    const manifest = readEngineManifest();
    expect(manifest.cadences).toEqual(engineCadences(cadences));
    const drifted = structuredClone(manifest);
    const first = drifted.cadences[0];
    if (!first) throw new Error("no cadence");
    first.schedule = "Every day at 00:30";
    expect(checkEngineManifestCoherence(drifted).errors.join()).toContain("cadences drift");
  });

  it("renders both pages from that source, with no schedule written in them", () => {
    for (const file of ["stato.astro", "metodo/motore.astro"]) {
      expect(page(file)).toContain("readTaskCadences()");
      expect(page(file)).not.toMatch(/\b\d\d:\d\d\b/);
      expect(page(file)).not.toContain("manifest.cadences");
    }
    expect(page("stato.astro")).not.toContain("operational_metrics");
  });

  it("refuses rules, sections and rows it cannot read", () => {
    const text = readFileSync(TASKS_PATH, "utf8");
    expect(() => parseCadenceRule("FREQ=MONTHLY;BYHOUR=1;BYMINUTE=0")).toThrow("Unsupported");
    expect(() => parseCadenceRule("FREQ=DAILY;INTERVAL=2;BYHOUR=1;BYMINUTE=0")).toThrow();
    expect(() => parseCadenceRule("FREQ=DAILY;BYHOUR=24;BYMINUTE=0")).toThrow("Unsupported");
    expect(() => parseTaskCadences(text.replace("| C-EXT Eventi", "| New task"))).toThrow(
      "Unreadable schedule",
    );
    expect(() => parseTaskCadences(text.replace(/^\| `task_e_discovery`.*\n/m, ""))).toThrow(
      "does not describe: task_e_discovery",
    );
  });

  it("derives the expected slots in Rome time across daylight saving", () => {
    const winter = expectedSlots(cadences, "2026-12-29T00:00:00Z", "2026-12-30T00:00:00Z");
    expect(winter.filter((s) => s.task === "A").map((s) => s.scheduled_at)).toEqual([
      "2026-12-29T00:30:00Z",
      "2026-12-29T08:30:00Z",
      "2026-12-29T12:30:00Z",
      "2026-12-29T15:30:00Z",
      "2026-12-29T23:30:00Z",
    ]);
    const summer = expectedSlots(cadences, "2027-07-04T00:00:00Z", "2027-07-05T00:00:00Z");
    expect(summer.find((s) => s.task === "F")?.scheduled_at).toBe("2027-07-04T05:00:00Z");
    expect(new Set(winter.map((s) => s.slot_id)).size).toBe(winter.length);
    // Nothing is expected before a rule starts.
    expect(
      expectedSlots(cadences, "2026-12-10T00:00:00Z", "2026-12-11T00:00:00Z").map((s) => s.task),
    ).not.toContain("C");
  });

  it("compares those slots with the stored manifests", () => {
    const slots = expectedSlots(cadences, "2026-12-29T00:00:00Z", "2026-12-30T00:00:00Z");
    const first = slots[0];
    if (!first) throw new Error("no slot");
    const [missed] = detectMissedRuns([first], [], { now: "2026-12-30T00:00:00Z" }).missed;
    if (!missed) throw new Error("slot not detected");
    const again = detectMissedRuns(slots, [{ ...missed, status: "partial" }], {
      now: "2026-12-30T00:00:00Z",
    });
    expect(again.matched_slot_ids).toEqual([first.slot_id]);
    expect(again.missed).toHaveLength(slots.length - 1);

    const out = JSON.parse(
      execFileSync(
        process.execPath,
        ["src/cli/check-missed-runs.ts", "--now", "2026-12-29T18:00:00Z", "--days", "1"],
        { cwd: REPO_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
      ),
    );
    expect(out.slots_checked).toBeGreaterThan(0);
  });
});
