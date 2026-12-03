# Deterministic OSINT ingest staging runbook

**Scope:** staging unreviewed canonical candidates only. This workflow cannot publish records or merge pull requests.

## Problem this solves

ChatGPT Task A can research and open source/sidecar pull requests through the connected GitHub app, but its scheduled runtime may not have a checkout, DNS access or Node/pnpm. Consequently the earliest merged sidecar (S12 on 18 November 2026) remains pending even when source PRs and GitHub Pages builds succeed. No change to the ChatGPT subscription or a paid model API is required to run a deterministic importer on GitHub Actions.

The `.github/workflows/stage-ingest.yml` workflow is the **execution bridge**, not a review bypass:

1. After a successful `CI` workflow on a `main` push, it runs on the **current trusted main tip**, skipping stale triggering commits. It is also manually dispatchable.
2. It chooses the first archived sidecar in source-number order for which the corresponding `data/sources/SNN.json` corpus document is absent or does not reference that source Markdown.
3. If any `agent/ingest-*` PR is already open or the intended `agent/ingest-fonte-NN-<40-hex-main-sha>` branch already exists, it stops without creating duplicate work. The branch is keyed by the exact trusted main commit: old candidates cannot block a new staging run. Old refs are retained, never force-updated or automatically deleted.
4. It runs `pnpm ingest <sidecar> --json` (dry run) and **stops** on any unresolved `conflict`, `rejected`, fatal issue or validation error. No `--skip-pending`, manual sidecar edit, force import or automatic correction is allowed.
5. For an eligible plan it runs the deterministic write, `pnpm format:data`, `pnpm check`, and strict `pnpm data:diff`. It checks that only `data/` changed and that the branch still descends from the latest `main`.
6. It prepares a verified Git bundle in a read-only job, transfers it as a short-lived workflow artifact, and uses an isolated write-only job that executes no repository code to push `agent/ingest-fonte-NN-<40-hex-main-sha>` with `contents:write` permission. It does not merge or publish. A third, isolated `open-pr` job receives only the verified base, head and branch, rechecks them and the data-only diff and absence of a competing PR, and opens an ordinary PR using the existing scoped `AUTOMERGE_TOKEN` when configured. The ordinary PR checks are not suppressed; the workflow never creates a PR using `GITHUB_TOKEN`.
7. If automatic PR opening was unavailable or an existing candidate needs recovery, **ChatGPT Task A** retrieves the staging run and branch through its GitHub connection. It must verify the successful run on the correct `main` commit, the latest head, candidate review statuses and the exact `data/` diff, then open a regular PR from the prepared branch to `main`. This GitHub-app-created PR triggers ordinary `check` and `evidence-diff` CI. If `main` moved, A leaves the branch unsubmitted and reports `STAGING_STALE`: a subsequent staging run creates a fresh candidate with the new main SHA suffix; no blind rebase of canonical data. Read `Staging-Base` and `Staging-Run` from the candidate commit, then retrieve the exact run's jobs and verify its actual success. The metadata is a locator, not a substitute for the run result.
8. Task C performs the same independent substantive review as for other `agent/ingest-*` PRs. Task D can merge after a corresponding current-head handoff and both required checks, with no administrator bypass. New canonical records remain `needs_review` and **are excluded from the public timeline and graph until separately authorized**.

## Regression test fix, 20 November 2026

The first staging attempts (18–19 November) reached S12 but failed after
writing candidates locally, because historical acceptance tests reused S12/S13
as synthetic fixtures and asserted frozen S09-era dataset counts. PR #39
modified only the tests to isolate fixtures and derive withheld-count assertions
from the current dataset; its exact-HEAD `check` and `evidence-diff` jobs
passed, and it was merged on 20 November. The next staging run identified a
second frozen assumption: `test/genealogy.test.ts` incorrectly required
`origin_type: corpus_synthesis` on every `corpus_document`, whereas M6 newly
registered documents may lawfully leave `origin_type` unset pending genealogy
classification. The follow-up test correction retains positive assertions
for the original S00–S08 syntheses and validates declared genealogies.
Do not remove `pnpm check` from staging: correct tests to reflect the typed
schema and persistent invariants rather than bypassing validation.
Confirm the first subsequent successful staging run and its
candidate branch independently before declaring ingestion operational.

## Failure handling and observability

- **No pending sidecar:** successful no-op.
- **Earlier sidecar blocked:** the workflow fails with the source number, reconciliation classifications, and validation errors in its logs. It cannot skip S12 to ingest S13 or later.
- **Existing prepared branch for current main:** successful no-op; Task A must inspect and either open its PR or document why it cannot. A branch for an earlier main (including the historical unsuffixed branch) is ignored for staging; it is not a valid current candidate.
- **Existing ingest PR:** successful no-op; the PR must complete review/merge first.
- **Branch lacks evidence of a successful staging run:** Task A must not create an ingest PR on its own.
- **CI on the staged PR fails:** C repairs only justified faults; never weakens schemas, review rules or ignores rejections.
- **Actions lacks push permissions:** the workflow fails visibly, and a maintainer must inspect repository Actions permission settings. Never add long-lived tokens or expose secrets to work around this blindly.
- **GitHub Pages:** the existing main CI/deploy continues unchanged. Successful staging or merging an unreviewed ingest PR must not claim that proposed facts became public.

## One-time activation and expected backlog

This is a control-plane change and is **not eligible for autonomous Task D merge**. The maintainer must check and merge the workflow PR after its `check` and `evidence-diff` checks pass. Its first successful execution should stage the oldest archived sidecar, initially S12. It may reveal real sidecar conflicts; these must be resolved through a separately reviewed data or sidecar-policy process, not bypassed.

No additional paid API or new secret is necessary. Automatic PR opening reuses the already-configurable scoped AUTOMERGE_TOKEN; Task A remains the fallback if it is absent or unusable. The publication-health workflow independently reports pending sidecars and content PR age.

Task C runs daily; Task D is paused since 21 November and `auto-merge.yml` handles ordinary merges after the C handoff and mandatory checks. The source and ingest queues must still be monitored for backlog growth.
