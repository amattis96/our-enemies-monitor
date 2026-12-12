import { parseArgs } from "node:util";
import { z } from "zod";
import { reviewKey } from "../automation/contracts.ts";
import { eligibleSlots } from "../automation/slots.ts";
import { LocalQueue } from "../automation/state.ts";

const Pulls = z.array(
  z.object({
    number: z.number().int().positive(),
    draft: z.boolean(),
    base: z.object({ ref: z.string() }),
    head: z.object({
      ref: z.string(),
      sha: z.string(),
      repo: z.object({ full_name: z.string() }).nullable(),
    }),
  }),
);
const repository = "amattis96/our-enemies-monitor";

async function openPulls() {
  const all: z.infer<typeof Pulls> = [];
  for (let page = 1; page <= 10; page += 1) {
    const res = await fetch(
      `https://api.github.com/repos/${repository}/pulls?state=open&per_page=100&page=${page}`,
      {
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(20_000),
        redirect: "error",
      },
    );
    if (!res.ok) throw new Error(`PUBLIC_PR_READ_${res.status}`);
    const rows = Pulls.parse(await res.json());
    all.push(...rows);
    if (rows.length < 100) return all;
  }
  throw new Error("PUBLIC_PR_READ_PAGINATION_INCOMPLETE");
}

const { values } = parseArgs({
  options: {
    "live-read": { type: "boolean", default: false },
    at: { type: "string" },
  },
});
if (values["live-read"] && values.at) throw new Error("LIVE_AND_REPLAY_MUTUALLY_EXCLUSIVE");
if (!values["live-read"] && !values.at) throw new Error("USE_LIVE_READ_OR_EXPLICIT_REPLAY_TIME");
if (values.at && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z$/.test(values.at))
  throw new Error("USE_UTC_REPLAY_TIME");
const now = values.at ? Date.parse(values.at) : Date.now();
const database = new LocalQueue(":memory:");
try {
  for (const slot of eligibleSlots(now)) database.enqueue(slot.lane, slot.key, slot.due);
  const pulls = values["live-read"] ? await openPulls() : [];
  // Namespace is preliminary eligibility ONLY. Full immutable changed-file
  // inventory and gates remain the responsibility of C/auto-merge.
  for (const pr of pulls) {
    const key = reviewKey(
      {
        number: pr.number,
        head: pr.head.sha,
        draft: pr.draft,
        base: pr.base.ref,
        headRepo: pr.head.repo?.full_name ?? "",
        namespaceEligible: /^(research\/|agent\/(ingest-|publish-ART-))/.test(pr.head.ref),
      },
      repository,
    );
    if (key) database.enqueue("review", key, now);
  }
  process.stdout.write(
    `${JSON.stringify(
      {
        mode: values["live-read"] ? "read_only_shadow" : "clock_replay",
        externalWrites: 0,
        providerCalls: 0,
        observedOpenPulls: values["live-read"] ? pulls.length : null,
        proposed: database.snapshot().map(({ lane, key, state }) => ({ lane, key, state })),
      },
      null,
      2,
    )}\n`,
  );
} finally {
  database.db.close();
}
