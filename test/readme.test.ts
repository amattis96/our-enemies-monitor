import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { declaredLibraries, LIBRARIES, renderLibraries } from "../src/audit/libraries.ts";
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
  "<!-- generated:libraries -->",
  "",
  "<!-- /generated:libraries -->",
  "",
].join("\n");

describe("generated blocks of README.md (D04)", () => {
  let root = "";
  let revision = "";
  let readme = "";
  const tasks = renderTasks(readTaskCadences(), new Map([["task_a_osint_ingest", "Task A"]]));
  const libraries = renderLibraries(["zod"], () => "MIT", {
    zod: { url: "https://zod.dev", use: "Validation" },
  });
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
    readme = writeBlock(readme, "libraries", libraries);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });

  it("accepts the generated text", () => {
    expect(readme).toContain("| Events | 2 |");
    expect(readme).toContain("| Events waiting for integration | 1 |");
    expect(readme).toContain("| Task A | Every day at 00:30");
    expect(checkReadme(readme, root, tasks, libraries)).toEqual({ errors: [], revision });
  });

  it("fails when a count is changed by hand", () => {
    const { errors } = checkReadme(
      readme.replace("| Events | 2 |", "| Events | 183 |"),
      root,
      tasks,
      libraries,
    );
    expect(errors).toEqual([`counts differ from data/ at ${revision.slice(0, 7)}`]);
  });

  it("fails when the task register changes and the table does not", () => {
    expect(checkReadme(readme, root, tasks.replace("00:30, ", ""), libraries).errors).toEqual([
      "task table differs from docs/automation/TASKS.md",
    ]);
  });

  it("fails without a block, a revision, or a revision of this history", () => {
    expect(checkReadme("# Title\n", root, tasks, libraries).errors).toHaveLength(2);
    expect(checkReadme(TEMPLATE, root, tasks, libraries).errors[0]).toContain("has no revision");
    expect(
      checkReadme(readme.replaceAll(revision, "0".repeat(40)), root, tasks, libraries).errors,
    ).toEqual([expect.stringContaining("counts cannot be verified")]);
    git("checkout", "-q", "--orphan", "other");
    put("data/events/EXT-002.json", { id: "EXT-002" });
    commit();
    expect(checkReadme(readme, root, tasks, libraries).errors).toEqual([
      expect.stringContaining("counts cannot be verified"),
    ]);
  });

  it("stays valid after a data-only import, because the counts state their revision", () => {
    put("data/events/EXT-002.json", { id: "EXT-002", timeline_status: "pending_integration" });
    const later = commit();
    expect(checkReadme(readme, root, tasks, libraries).errors).toEqual([]);
    expect(countsAt(root, later).events).toBe(3);
  });
});

describe("libraries of README.md", () => {
  const known = { zod: { url: "https://zod.dev", use: "Validation" } };
  const mit = () => "MIT";

  it("lists every declared package with link, licence and use", () => {
    const declared = declaredLibraries({
      dependencies: { zod: "1" },
      devDependencies: { "@types/node": "1" },
    });
    const table = renderLibraries(declared, mit, known);
    expect(table).toContain("| [zod](https://zod.dev) | MIT | Validation |");
    expect(table).toContain("| [@types/*]");
  });

  it("refuses a missing line, an unused line and a licence that is not open", () => {
    expect(() => renderLibraries(["zod", "new"], mit, known)).toThrow("no line");
    expect(() => renderLibraries([], mit, known)).toThrow("unused");
    expect(() => renderLibraries(["zod"], () => "BUSL-1.1", known)).toThrow("open list");
    expect(Object.values(LIBRARIES).every(({ url }) => url.startsWith("https://"))).toBe(true);
  });
});
