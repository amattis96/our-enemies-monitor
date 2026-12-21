# Scheduled task run log contract

> **Run Manifest (PK-08), from 26 November 2026.** Besides this human-readable
> report, A, B, C, E and F emit a machine-readable `RunManifest`
> (`src/runs/schema.ts`). Its authorized persistence path is
> `docs/runs/manifests/<run_id>.json` on an `agent/runs-<task>-<YYYY>-W<ww>`
> branch, never inside source, ingest, article or queue PRs; see
> [docs/runs/README.md](../runs/README.md). The YAML report below and the
> manifest must agree. Queries and public URLs are ordinary OSINT and may be
> recorded; credentials, URL authentication parameters and unnecessary
> personal data may not.

Applies to **Tasks A, B, C and D**. The task's visible ChatGPT result is
mandatory; a dedicated maintainer-selected GitHub issue may receive
**one structured comment per execution** only once configured and
writable. As of 15 November 2026 no such issue has been configured.
An absent destination means `log_delivery: not_configured`, not
failure of the research itself; never create an issue or move logs to
another location without authorization. Logs and PR comments can be
edited and are not cryptographically independent evidence.

Each attempt gets a stable Run-ID containing its task identifier and
actual UTC start time, with an optional attempt suffix. Record the
scheduled trigger separately from actual execution. Missing values are
`null` or explicitly `unverified`; never invent timestamps, source
coverage, tests, approvals or GitHub actions.

```yaml
run_id: <A|B|C|D>-<actual-UTC-start>-<attempt>
task: <A|B|C|D>
trigger_scheduled: <ISO timestamp with offset or null>
started: <ISO timestamp with offset or null>
finished: <ISO timestamp with offset or null>
main_start_sha: <SHA or null>
instructions_commit: <SHA or null>
coverage_planned: <window or null>
coverage_actual: <actual window and limitations or null>
questions_and_queries: []
sources_consulted: []
new_material_and_duplicates: []
candidates_discarded_and_reasons: []
prs_created_or_reviewed: [] # URL, category, head/base SHA, changed files
excluded_pr_metadata: [] # C/D: URL, number, SHA, reason; no payload inspection
corrections_and_commits: [] # C: files and new SHA; D: merge commit SHA
review_handoffs: [] # C verdict / C-reviewed SHA, changed-file inventory; D re-verification
pr_readiness_transitions: [] # original draft flag, decision after factual+CI review, GitHub Ready mutation result, exact SHA; or blocker
automated_publications: [] # ARTICLE ID, original manuscript HEAD, C verification note, status-only promotion PR, D merge SHA and Pages result
branch_synchronizations: [] # D: old C-reviewed HEAD, new HEAD, main SHA, unchanged file blobs and new CI URLs
checks: [] # status, conclusion, URL and exact checked SHA; pending/not run explicit
main_ci_and_deploy: [] # D: each merge's resulting main SHA and final CI/deploy
obstacles: []
remaining_actions: []
outcome: <findings|no_material_update|partial|blocked|failed>
log_delivery: <delivered|failed|not_configured>
```

Use `no_material_update` only after the planned coverage was actually
completed and found no defensible material. An interrupted search or
unverifiable CI is `partial` or `blocked`, not a negative scan.
Report outcomes of acquisition and ingest separately when A performs both.

For **C**, also write one PR-local handoff comment beginning
`OEM Task C | Review & Fix` per reviewed eligible PR. It identifies
PR URL, exact reviewed head SHA, base SHA, evidence checked, changes
and fixes, check URLs/conclusions and one of:
`READY_FOR_D`, `PENDING_CHECKS`, `BLOCKED_HUMAN`,
`BLOCKED_EVIDENCE`, `BLOCKED_TECHNICAL`, `STALE`.
Include the exact changed paths, add/modify/delete status, mode and Git blob
SHA for every file (or a reproducible manifest tied to the exact HEAD).
Only mark READY when the necessary checks are green for the current SHA
**and the PR is no longer draft**. Eligible draft PRs must not be
ignored by C: after a complete substantive review and two current-HEAD
green checks, C marks them Ready for review, rereads `draft:false`
and reports the transition. Absence of local pnpm is recorded as
`local_checks: not_run`, not as failure if GitHub `check` succeeded.
A source-only PR does not require the later ingest dry-run.
This handoff is **not** GitHub APPROVE or editorial authorization.

For **D**, independently confirm the handoff and live GitHub data and
record `MERGED`, `PENDING_C`, `STALE`, `PENDING_CHECKS`,
`PENDING_MAIN_CI`, `BLOCKED_POLICY`, `BLOCKED_EVIDENCE`,
`BLOCKED_EDITORIAL`, `BLOCKED_TECHNICAL` or `EXCLUDED`
for each PR. A safe additions-only branch sync must record both old C-reviewed
and new D-synchronized SHA, new main base, identical blob inventory, fresh
checks and any conflict/collision recheck. This is not a second C approval.
Report the merge SHA and observed post-merge CI/deploy,
never just a generic success. If a relevant check is still running,
stop further merges and report `PENDING_MAIN_CI`.

URLs document consultation, not proof that the quoted source supports a
claim. Never include secrets or unnecessary personal information in logs,
and never put run-log files inside research PRs or source archives.

### Weekly audit PRs

As of 21 December 2026, weekly `agent/runs-*` audit PRs (A/B/C/E/F) receive an advisory file inventory and current check links without copying manifest contents. Delivery tracks review age for non-draft, unheld manifests. The existing 72-hour escalation and C verdict requirements apply. No prompt, schedule, merge permission or evidence rule changed.

## Seven-day worker measurement, from 21 December 2026

For collect, verify, research, it and en, group scheduled starts by Europe/Rome day and step assigned at start. Match the output commit on automation/steps-A or automation/steps-B to the validated step in Deliver acquisition. Count each accepted output SHA once, excluding idle slots and manual runs. Report accepted outputs / attempts by step, with missing run history separately marked unknown. A no-write failure still counts in the denominator when observed. Compare with PR and live receipt counts separately. GitHub cannot infer no-write attempts from commit history alone.

### 21 December, Rome, first scheduled worker sample

| Step | Observed attempts | Outputs written | Accepted / attempts |
|---|---:|---:|---|
| collect | 0 | 0 | n/a (legacy checkpoint) |
| verify | 1 | 1 | 1/1 (100%) |
| it | 0 | 0 | n/a |
| en | 0 | 0 | n/a |

13:30 verify finished at 13:34. Output blob a2ec1b1ef32fbe79c55b6feb895d5d5302a20896 on automation/steps-A. No editorial slot since rollout at sample time. Review the first seven days on 28 December before adjusting capacity.

[Deliver acquisition](https://github.com/amattis96/our-enemies-monitor/actions/runs/50810098906) on the push of 97cb5a1 accepted verify commit b1cc961f64e223699b018cdb48faee435bffdefc, set A idle and verified [Fonte_27 PR #120](https://github.com/amattis96/our-enemies-monitor/pull/120) at 41b20900c5ebe6169dc103439f0541c4139b56a1. The worker was scheduled, the writer was push-triggered. This single observation covers neither cron reliability nor review, ingestion or publication.
