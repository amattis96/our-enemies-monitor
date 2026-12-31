import { execFileSync } from "node:child_process";
import type { Dataset } from "../model/index.ts";
import { COLLECTION_NAMES } from "../model/index.ts";
import { git } from "../pipeline/changes.ts";
import { summarize } from "../pipeline/validate.ts";
import type { TaskCadence } from "../runs/cadences.ts";

/**
 * Generated blocks of README.md. The counts belong to a stated revision of
 * main and are recomputed from that revision, so an ingest PR, which may change
 * only `data/`, never makes the README false or the check red. The task table
 * comes from docs/automation/TASKS.md, the libraries from package.json: both must
 * always be current.
 */
const REPO_URL = "https://github.com/amattis96/our-enemies-monitor";

export type DataCounts = ReturnType<typeof summarize>;

/** Record counts of `data/` at a commit, read from Git, as `pnpm validate` counts them. */
export function countsAt(root: string, revision: string): DataCounts {
  const names = git(root, "ls-tree", "-r", "--name-only", "-z", revision, "--", "data/")
    .split("\0")
    .filter((name) => name.endsWith(".json"));
  const out = execFileSync("git", ["cat-file", "--batch"], {
    cwd: root,
    input: names.map((name) => `${revision}:${name}\n`).join(""),
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const dataset = Object.fromEntries(
    COLLECTION_NAMES.map((name) => [name, [] as unknown[]]),
  ) as Record<string, unknown[]>;
  let at = 0;
  for (const name of names) {
    const line = out.indexOf(10, at);
    const size = Number(out.toString("utf8", at, line).split(" ")[2]);
    if (!Number.isInteger(size)) throw new Error(`Unreadable record at ${revision}: ${name}`);
    dataset[name.split("/")[1] ?? ""]?.push(
      JSON.parse(out.toString("utf8", line + 1, line + 1 + size)),
    );
    at = line + 1 + size + 1;
  }
  return summarize(dataset as unknown as Dataset);
}

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Europe/Rome" }).format(
    new Date(iso),
  );

export function renderCounts(revision: string, committed: string, n: DataCounts): string {
  const link = `[\`${revision.slice(0, 7)}\`](${REPO_URL}/commit/${revision})`;
  return [
    `Records in \`data/\` at revision ${link} (${longDate(committed)}), including those withheld from the site:`,
    "",
    "| Collection | Records |",
    "| --- | ---: |",
    `| Events | ${n.events} |`,
    `| Events in the timeline | ${n.timeline_events} |`,
    `| Events waiting for integration | ${n.pending_events} |`,
    `| Entities | ${n.entities} |`,
    `| Relationships | ${n.relationships} |`,
    `| Relationships of event participation | ${n.event_participation} |`,
    `| Direct relationships between entities | ${n.direct_relationships} |`,
    `| Hypotheses | ${n.hypotheses} |`,
    `| Sources | ${n.sources} |`,
    `| Exposures | ${n.exposures} |`,
  ].join("\n");
}

export function renderTasks(
  cadences: readonly TaskCadence[],
  labels: ReadonlyMap<string, string>,
): string {
  const rows = cadences
    .filter((c) => c.status === "active")
    .map((c) => `| ${labels.get(c.task_id) ?? c.task_id} | ${c.label.en} |`);
  return ["| Active scheduled task | Schedule (Europe/Rome) |", "| --- | --- |", ...rows].join(
    "\n",
  );
}

const BLOCK = (name: string) =>
  new RegExp(
    `<!-- generated:${name}(?: revision=([0-9a-f]{40}))? -->\n([\\s\\S]*?)\n<!-- /generated:${name} -->`,
    "g",
  );

export function readBlock(text: string, name: string): { revision: string | null; body: string } {
  const found = [...text.matchAll(BLOCK(name))];
  const match = found[0];
  if (!match || found.length > 1) throw new Error(`README.md needs exactly one ${name} block`);
  return { revision: match[1] ?? null, body: match[2] ?? "" };
}

export function writeBlock(text: string, name: string, body: string, revision?: string): string {
  readBlock(text, name);
  const attribute = revision ? ` revision=${revision}` : "";
  return text.replace(
    BLOCK(name),
    () => `<!-- generated:${name}${attribute} -->\n${body}\n<!-- /generated:${name} -->`,
  );
}

/** Problems of the generated blocks; empty when README.md says what the registers say. */
export function checkReadme(
  text: string,
  root: string,
  tasks: string,
  libraries: string,
): { errors: string[]; revision: string | null } {
  const errors: string[] = [];
  let revision: string | null = null;
  try {
    const counts = readBlock(text, "counts");
    revision = counts.revision;
    if (!revision) throw new Error("the counts block of README.md has no revision");
    git(root, "merge-base", "--is-ancestor", revision, "HEAD");
    const committed = git(root, "log", "-1", "--format=%cI", revision).trim();
    if (counts.body !== renderCounts(revision, committed, countsAt(root, revision))) {
      errors.push(`counts differ from data/ at ${revision.slice(0, 7)}`);
    }
  } catch (error) {
    errors.push(`counts cannot be verified: ${(error as Error).message.split("\n")[0]}`);
  }
  try {
    if (readBlock(text, "tasks").body !== tasks) {
      errors.push("task table differs from docs/automation/TASKS.md");
    }
    if (readBlock(text, "libraries").body !== libraries) {
      errors.push("library table differs from package.json");
    }
  } catch (error) {
    errors.push((error as Error).message);
  }
  return { errors, revision };
}
