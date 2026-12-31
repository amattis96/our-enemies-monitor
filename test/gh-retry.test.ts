import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { REPO_ROOT } from "../src/pipeline/paths.ts";

// On 22 December 2026 a few minutes of HTTP 503 from the GitHub API failed seven
// runs. Every job that calls gh now installs the same bounded retry wrapper.

const NAME = "Retry transient GitHub API errors";
const dir = path.join(REPO_ROOT, ".github/workflows");
type Step = { name?: string; run?: string };
const jobs = readdirSync(dir)
  .filter((f) => /\.ya?ml$/.test(f))
  .flatMap((file) => {
    const wf = parse(readFileSync(path.join(dir, file), "utf8")) as {
      jobs: Record<string, { steps?: Step[] }>;
    };
    return Object.entries(wf.jobs).map(([id, job]) => ({
      id: `${file}:${id}`,
      steps: job.steps ?? [],
    }));
  });
const installers = jobs.flatMap((j) => j.steps.filter((s) => s.name === NAME));
const CALLS_GH =
  /\bgh (api|pr|run|workflow)\b|"gh"|ops\/(supervisor|precheck|steps|acquisition)\.py|cli\/auto-merge\.ts|check:(pr|article-review)/;

const HAS_TIMEOUT = spawnSync("timeout", ["1", "true"]).status === 0;

/** Install the wrapper around a fake gh that fails `failures` times, then run one call. */
function call(
  args: string[],
  stderr: string,
  failures: number,
  input = "",
  budget = "300",
  resetIn: number | null = null,
) {
  const root = mkdtempSync(path.join(tmpdir(), "gh-retry-"));
  const bin = path.join(root, "bin");
  mkdirSync(bin);
  writeFileSync(
    path.join(bin, "gh"),
    `#!/usr/bin/env bash
if [[ "$*" == "api rate_limit"* ]]; then echo x >> "$ROOT/quota"; echo "$RESET"; exit 0; fi
echo x >> "$ROOT/calls"
body=$(cat)
if (($(wc -l < "$ROOT/calls") <= FAILURES)); then echo partial; echo "$MESSAGE" >&2; exit 1; fi
echo "ok:$body"
`,
  );
  chmodSync(path.join(bin, "gh"), 0o755);
  // macOS has no `timeout`: without it every call looked like a timeout and was retried for minutes.
  if (!HAS_TIMEOUT) {
    writeFileSync(path.join(bin, "timeout"), '#!/usr/bin/env bash\nshift\nexec "$@"\n');
    chmodSync(path.join(bin, "timeout"), 0o755);
  }
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    ROOT: root,
    RUNNER_TEMP: root,
    GITHUB_PATH: path.join(root, "path"),
    FAILURES: String(failures),
    MESSAGE: stderr,
    GH_RETRY_DELAY: "0",
    GH_RETRY_SECONDARY: "0",
    RESET: resetIn === null ? "" : String(Math.floor(Date.now() / 1000) + resetIn),
    GH_RETRY_BUDGET: budget,
  };
  const setup = spawnSync("bash", ["-e", "-c", installers[0]?.run ?? "exit 9"], { env });
  expect(setup.status).toBe(0);
  const installed = readFileSync(env.GITHUB_PATH, "utf8").trim();
  const result = spawnSync("gh", args, {
    env: { ...env, PATH: `${installed}:${env.PATH}` },
    input,
    encoding: "utf8",
  });
  const calls = readFileSync(path.join(root, "calls"), "utf8").trim().split("\n").length;
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls };
}

const UNAVAILABLE = "gh: No server is currently available to service your request. (HTTP 503)";

describe("gh retry wrapper", () => {
  it("is installed first, with the same text, in every job that calls gh", () => {
    const users = jobs.filter((j) =>
      j.steps.some((s) => s.name !== NAME && CALLS_GH.test(s.run ?? "")),
    );
    expect(users.length).toBeGreaterThan(10);
    for (const job of users) expect(job.steps[0]?.name, job.id).toBe(NAME);
    expect(new Set(installers.map((s) => s.run)).size).toBe(1);
  });

  it("recovers a read without leaking partial output", () => {
    const r = call(["api", "--paginate", "--slurp", "repos/o/r/issues/1/comments"], UNAVAILABLE, 3);
    expect(r).toMatchObject({ status: 0, stdout: "ok:\n", calls: 4 });
  });

  it("replays the request body when a write is refused with 503", () => {
    const r = call(["api", "-X", "POST", "repos/o/r/x", "--input", "-"], UNAVAILABLE, 1, "body");
    expect(r).toMatchObject({ status: 0, stdout: "ok:body\n", calls: 2 });
  });

  it("never repeats a write whose outcome is ambiguous", () => {
    for (const args of [
      ["api", "-X", "PUT", "repos/o/r/pulls/1/merge"],
      ["api", "repos/o/r/git/refs", "-f", "ref=x"],
      ["workflow", "run", "ci.yml"],
    ])
      expect(call(args, "gh: Bad gateway (HTTP 502)", 1)).toMatchObject({ status: 1, calls: 1 });
  });

  it("returns permanent errors at once, with their message", () => {
    const r = call(["api", "repos/o/r/git/ref/heads/x"], "gh: Not Found (HTTP 404)", 9);
    expect(r).toMatchObject({ status: 1, calls: 1 });
    expect(r.stderr).toContain("HTTP 404");
  });

  // Run 52103667181: the installation quota ran out while 21 PRs were merged.
  const PRIMARY = "gh: API rate limit exceeded for installation. (HTTP 403)";
  const SECONDARY = "gh: You have exceeded a secondary rate limit. (HTTP 403)";

  it("waits for the quota reset, for reads and refused writes", () => {
    const read = call(["api", "repos/o/r/commits/main"], PRIMARY, 1, "", "300", 1);
    expect(read).toMatchObject({ status: 0, calls: 2 });
    expect(read.stderr).toMatch(/retrying in [1-3]s/);
    const write = call(["api", "-X", "POST", "repos/o/r/x", "--input", "-"], SECONDARY, 1, "body");
    expect(write).toMatchObject({ status: 0, stdout: "ok:body\n", calls: 2 });
  });

  it("stops at once when the reset is beyond the budget", () => {
    const r = call(["api", "repos/o/r/commits/main"], PRIMARY, 99, "", "300", 1800);
    expect(r).toMatchObject({ status: 1, calls: 1 });
    expect(r.stderr).toContain("The next scheduled run resumes");
    expect(r.stderr).toContain("rate limit exceeded");
  });

  it("does not mistake an ordinary 403 for a rate limit", () => {
    const r = call(["api", "repos/o/r/x"], "gh: Resource not accessible (HTTP 403)", 9);
    expect(r).toMatchObject({ status: 1, calls: 1 });
  });

  it("still fails when the outage outlasts the budget", () => {
    const r = call(["api", "repos/o/r/commits/main"], UNAVAILABLE, 99, "", "-1");
    expect(r).toMatchObject({ status: 1, calls: 1 });
    expect(r.stderr).toContain("HTTP 503");
  });
});
