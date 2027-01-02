# Run Manifests & Missed-Run Detection (PK-08)

Every scheduled task (A, B, C, E, F), GitHub Action and code agent run records
a `RunManifest` validated by `RunManifestSchema` (`src/runs/schema.ts`), also
when the run has no results, is partial or fails.

## Storage in the single repository (D1, 26 November 2026)

Manifests live in this public repository, one file per run:

```text
docs/runs/manifests/<run_id>.json
```

- **run_id**: `<task>-<YYYYMMDD>T<hhmmss>Z` (actual UTC start), only letters,
  digits, `.`, `_`, `-`. The file name must equal the run_id.
- **Append-only**: a run is recorded once; `recordRunManifest`
  (`src/runs/store.ts`) refuses to overwrite an existing manifest with
  different content, so concurrent writers never overwrite each other.
- **Minimized, not hidden** (`src/runs/minimize.ts`): OSINT queries and public
  source URLs are kept. Removed: credentials and tokens, URL userinfo and
  authentication parameters, messages of errors flagged `sensitive: true`.
  Ordinary investigative terms, public URLs and source paths are not sensitive.
- **Assessments** (C-EXT, optional): negative outcomes of candidates examined
  without opening a PR, each bound to the blob SHA of the record that was read
  ([rule](../automation/EVENT_RELEASE.md#unchanged-blocks)). Example:
  `"assessments": [{ "event": "EXT-900", "outcome": "blocked_evidence", "candidate_blob": "<40 hex>" }]`.
- **Validation**: `pnpm validate:runs` (part of `pnpm check`) checks schema,
  file name, uniqueness, absence of secrets and minimized canonical form.

## Authorized persistence path

So that source, ingest, article and queue PR contracts stay unchanged, a
manifest never travels inside those PRs. It reaches `main` on its own branch:

1. Branch `agent/runs-<task>-<YYYY>-W<ww>` (one per task and ISO week), created
   from `main` if missing.
2. Add only `docs/runs/manifests/<run_id>.json` (status A); with a shell use
   `pnpm runs:record <file.json>`, which minimizes and validates.
   Never reformat the stored file: its only valid form is the one the command
   writes (`JSON.stringify` with two spaces and a final newline), and Biome
   skips this folder and the discovery store for that reason.
3. One non-draft PR per branch, `chore(runs): <task> <YYYY>-W<ww> run manifests`.
4. The path policy (`src/pipeline/policy.ts`) allows only additions under
   `docs/runs/manifests/` and `docs/audit/ai-benchmarks/runs/` on these
   branches; Task C reviews them like any `agent/*` PR and `auto-merge.yml`
   merges after `READY_FOR_D`.

Without GitHub write access the task reports the manifest JSON in its run
report and records that persistence was not available.

## Public summary

`/stato/` reads three registers and no number written by hand:

- **Recorded runs:** every manifest in `docs/runs/manifests/`, through
  `loadPublicRunManifests` (`src/engine/manifest.ts`): status, timing, versions.
  An unreadable manifest fails the build, so the count is never lower than the
  archive.
- **Daily research and its gaps:** the `A:YYYY-MM-DD` rows of the register that
  the Delivery supervisor keeps in `docs/automation/queue.json` on the branch
  `automation/oem-state` (`src/runs/acquisition-days.ts`). CI fetches every
  branch, so the page shows the register as it was at build time, with its
  commit. Only the day, a known outcome and the PR number are read. Without the
  branch (for example in a shallow clone) the page says that gaps were not
  counted. A gap is a day whose search was not completed. It is not a missed
  run: the task may have started and spent the slot on earlier work.
- **Schedules:** `docs/automation/TASKS.md`, through `src/runs/cadences.ts`.

## Independent Missed-Run Detection

A run that never starts cannot report its own failure. `detectMissedRuns`
(`src/runs/missed.ts`) reconciles expected `ScheduledSlot` entries against
recorded `RunManifest` entries and emits `status: "missed"` manifests once the
slot's grace window has elapsed. A started run is never `missed`.

```bash
pnpm check:missed-runs                 # last 7 days
pnpm check:missed-runs --days 1 --now 2026-12-29T18:00:00Z
```

By default the slots come from `docs/automation/TASKS.md` and the manifests from
`docs/runs/manifests/`, where `pnpm runs:record` stores them. The output also
lists the acquisition gaps. The command writes nothing: as long as few tasks
file a manifest, a slot without one is an unrecorded run, not proof that the
task never started. Record it as missed only after checking the task history.

## Cycle Prevention

No workflow writes manifests to `main`: they arrive through ordinary PRs, so
no commit made with a token can retrigger the pipeline. Merging a manifest PR
runs CI and deploy once, like any other PR.
