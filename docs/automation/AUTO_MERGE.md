# Automated integration gate (`auto-merge.yml`)

**Introduced 21 November 2026 by maintainer decision.** Replaces the merge
step of ChatGPT Task D. Task D failed every run because its GitHub connector
returns only pull-request workflow runs: it could never see the push CI and
Pages deploy of `main`, so its own gate ("stop if main CI is unverifiable")
closed every time. GitHub branch protection never blocked those merges.

## What runs

| Job | Token | Code | Does |
| --- | --- | --- | --- |
| `decide` | `GITHUB_TOKEN`, read scopes | `node src/cli/auto-merge.ts` from `main` | Collects facts, picks at most one action |
| `act` | `AUTOMERGE_TOKEN` secret, else `GITHUB_TOKEN` | none (fixed `gh api` calls) | Squash merge pinned to the HEAD SHA, branch update, or CI dispatch |

Triggers: every 30 minutes, after each `CI` / `Evidence diff` run, on a new or
edited `OEM Task C` PR comment, and manual dispatch. Runs are serialized.

## Merge conditions (all required)

Implemented and tested in `src/pipeline/auto-merge.ts`:

1. Base `main`, head branch in this repository, not draft.
2. Branch and paths: `research/*` (add under `sources/incremental/`,
   `sources/thematic/`; add or edit `content/articles/`), `agent/ingest-*`
   (add or edit `data/`), `agent/publish-ART-*` (edit `content/articles/`),
   `agent/publish-EXT-NNN` and `agent/publish-G-NNNN` (exactly one modified file, the
   event or [relationship](RELATIONSHIP_RELEASE.md) in the branch name).
   `agent/translate-*` (edit events, entities, relationships and hypotheses; `evidence-diff`
   accepts only a first, complete `machine` English text).
   Anything else, including the control plane and the [batch branches](BATCH_RELEASE.md), is never auto-merged.
3. No `evidence-waiver` or `automerge:hold` label.
4. The **latest** comment starting `OEM Task C | Review & Fix` written by the
   maintainer login contains `READY_FOR_D`, no negative token
   (`NOT READY_FOR_D`, `BLOCKED_*`, `PENDING_CHECKS`, `PENDING_C`, `STALE`)
   and names a commit of the PR. If the PR moved since that commit, the
   changed-file inventory (path, status, blob SHA) must be identical.
5. `check` and `evidence-diff` succeeded on the current HEAD.
6. The latest CI run (push or dispatch) of the current `main` succeeded,
   which includes the Pages deploy job.

One action per run, oldest PR first: a merge moves `main`, and the next merge
waits for its CI. Evidence, publication (`ai_verified` vs human `reviewed`)
and article-review rules are unchanged: they are enforced by Task C and by
the required checks.

Policy dossiers (`POL-*`, branches `policy/*`) are never merged by this workflow:
see [POLICY_DOSSIERS.md](../POLICY_DOSSIERS.md).

## Daily rebuild

Checks on persons expire by day, so the site must be rebuilt even when nothing changes. When `main` is green, no PR can be merged or updated and the newest CI run on `main` started over 20 hours ago, the gate dispatches CI, which also deploys. See the [person guard](PERSON_GUARD.md#checks-by-date). `AUTOMERGE_ENABLED=false` stops this too: rebuild by hand while it is off.

## Maintainer settings

- **Recommended:** secret `AUTOMERGE_TOKEN`, a fine-grained personal access
  token limited to this repository with *Contents*, *Pull requests* and
  *Actions* read/write. Merges and branch updates made with `GITHUB_TOKEN`
  do not trigger other workflows; with the PAT, stale PRs are updated
  automatically (`strict: true` stays) and push CI runs on merge.
- Without the secret: merges still work, CI on `main` is dispatched
  explicitly, but PRs that fall behind `main` are reported, not updated.
- Kill switch: repository variable `AUTOMERGE_ENABLED=false`.
- Per-PR hold: label `automerge:hold`.

The run summary of each `Auto-merge` run lists every open PR with its
decision and reason.

### Review binding after refresh (21 December 2026)

On #95, a later bot precheck named the refreshed HEAD. The CLI previously selected a SHA from all comments and skipped loading the original inventory. It now uses the same maintainer Task C handoff parser as the decision gate. An unrelated comment cannot select the comparison commit. Missing, truncated or changed inventories still require a new review. No permissions, prompt or schedule changes.

## Transient API errors

Both jobs use the bounded gh retry described in [DELIVERY.md](DELIVERY.md#transient-github-errors-22-december-2026). After the retry budget an API failure still exits 1: no action is ever assumed.

Commits, changed files and checks are read only for PRs whose latest handoff is ready, to save [API quota](DELIVERY.md#github-api-quota-and-pipeline-status-27-december-2026). The merge conditions above are unchanged, and a PR whose files were not read is never merged.
