import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkReadme,
  countsAt,
  renderCounts,
  renderTasks,
  writeBlock,
} from "../src/audit/readme.ts";
import { readTaskCadences } from "../src/runs/cadences.ts";

const TEMPLATE = [
  "# Title",
  "<!-- generated:tasks -->",
  "",
  "<!-- /generated:tasks -->",
  "<!-- generated:counts -->",
  "",
  "<!-- /generated:counts -->",
  "",
].join("\n");

describe("generated blocks of README.md (D04)", () => {
  let root = "";
  let revision = "";
  let readme = "";
  const tasks = renderTasks(readTaskCadences(), new Map([["task_a_osint_ingest", "Task A"]]));
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.org", ...args], {
      cwd: root,
      encoding: "utf8",
    }).trim();
  const put = (file: string, value: unknown) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), JSON.stringify(value));
  };
  const commit = () => {
    git("add", "-A");
    git("commit", "-qm", "change");
    return git("rev-parse", "HEAD");
  };

  beforeEach(() => {
    for (const key of Object.keys(process.env)) {
      if (key.startsWith("GIT_")) vi.stubEnv(key, undefined);
    }
    root = mkdtempSync(path.join(tmpdir(), "oem-readme-"));
    git("init", "-q");
    put("data/events/EXT-001.json", { id: "EXT-001", timeline_status: "pending_integration" });
    put("data/events/TL-0001.json", { id: "TL-0001", timeline_status: "integrated", note: "è" });
    put("data/relationships/G-0001.json", { id: "G-0001", relation_class: "event_participation" });
    put("data/README.json", { ignored: true });
    revision = commit();
    const committed = git("log", "-1", "--format=%cI");
    const counts = renderCounts(revision, committed, countsAt(root, revision));
    readme = writeBlock(writeBlock(TEMPLATE, "counts", counts, revision), "tasks", tasks);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });

  it("accepts the generated text", () => {
    expect(readme).toContain("| Events | 2 |");
    expect(readme).toContain("| Events waiting for integration | 1 |");
    expect(readme).toContain("| Task A | Every day at 00:30");
    expect(checkReadme(readme, root, tasks)).toEqual({ errors: [], revision });
  });

  it("fails when a count is changed by hand", () => {
    const { errors } = checkReadme(
      readme.replace("| Events | 2 |", "| Events | 183 |"),
      root,
      tasks,
    );
    expect(errors).toEqual([`counts differ from data/ at ${revision.slice(0, 7)}`]);
  });

  it("fails when the task register changes and the table does not", () => {
    expect(checkReadme(readme, root, tasks.replace("00:30, ", "")).errors).toEqual([
      "task table differs from docs/automation/TASKS.md",
    ]);
  });

  it("fails without a block, a revision, or a revision of this history", () => {
    expect(checkReadme("# Title\n", root, tasks).errors).toHaveLength(2);
    expect(checkReadme(TEMPLATE, root, tasks).errors[0]).toContain("has no revision");
    expect(checkReadme(readme.replaceAll(revision, "0".repeat(40)), root, tasks).errors).toEqual([
      expect.stringContaining("counts cannot be verified"),
    ]);
    git("checkout", "-q", "--orphan", "other");
    put("data/events/EXT-002.json", { id: "EXT-002" });
    commit();
    expect(checkReadme(readme, root, tasks).errors).toEqual([
      expect.stringContaining("counts cannot be verified"),
    ]);
  });

  it("stays valid after a data-only import, because the counts state their revision", () => {
    put("data/events/EXT-002.json", { id: "EXT-002", timeline_status: "pending_integration" });
    const later = commit();
    expect(checkReadme(readme, root, tasks).errors).toEqual([]);
    expect(countsAt(root, later).events).toBe(3);
  });
});
