---
name: oem-newsroom
description: Run a multi-agent virtual newsroom in closed editorial waves for Our Enemies Monitor. Use when coordinating parallel OSINT research, articles, ingest, translations, publisher registry updates, or Task C releases across isolated branches and workspaces in any IDE or orchestrator.
---

# Virtual newsroom

Coordinate parallel editorial work in short, bounded waves without lowering
evidentiary standards or burning context tokens. Binding rules live in
[AGENTS.md](../../../AGENTS.md) and [ROLES.md](../../../docs/automation/ROLES.md).
Where this page is shorter, those documents decide.

## 1. Hierarchy and role separation

Keep each role separate. Whoever writes a record or article never verifies it.

| Role | Owns | Does not do |
| --- | --- | --- |
| **Director / Coordinator** | Short turns, pre-filtering candidate IDs and open PRs, deconflicting branch names and ID allocations, launching and closing waves, optional second-provider check | Long drafting sessions, editing desk branches directly, merging failing PRs |
| **Production desks** (isolated workspace per desk) | Focused slices: `osint` (sources/candidates), `inchieste` (articles in `content/articles/`), `rilasci` (eligible `agent/publish-*` PRs), `ingest/i18n` (sidecar ingest and first `machine` English translations), `dossier/editori` (`publishers.v1.json` and dossier audits) | Self-approving, touching another desk's branch or IDs, mixing fixes with release transitions |
| **Managing Editor / Task C** | **One** substantive review per PR on a diff already green in CI, primary source verification (HTTP 200 where reachable; record WAF/403 limits honestly), `ai_verified` promotion when eligible, handoff `OEM Task C | Review & Fix` with `READY_FOR_D` for `auto-merge.yml` | Re-opening reviewed PRs for cosmetic edits, inventing unverified checks, trusting search snippets alone |
| **Anti-stall monitor** (where supported) | Periodic check for idle/stalled desks or blocked checks, waking only the owner who can unstick them | Editing files, reviewing evidence, waking everyone with `@all` |

## 2. Multi-IDE and multi-provider portability

The method works in any orchestrator that supports isolated branches or
worktrees (Antigravity Swarm, Claude Code, Codex, Cursor, or equivalent). Pair a
stronger model for orchestration and substantive review with a faster model for
scoped desk execution:

| Orchestrator / family | Director & Task C (review/regia) | Production desks (draft/exec) |
| --- | --- | --- |
| **Gemini** (e.g. Antigravity Swarm) | **Gemini Neon** | **Gemini Helium** |
| **Anthropic** (e.g. Claude Code) | **Claude Opus** | **Claude Sonnet** |
| **Multi-tier flagship/fast** (e.g. Codex / Cursor) | **Astra / Sol** (or flagship tier) | **Terra / Luna** (or fast tier) |

**Two-provider rule:** for records requiring independent verification — such as
relationships without natural persons under
[RELATIONSHIP_RELEASE.md](../../../docs/automation/RELATIONSHIP_RELEASE.md) —
use **two genuinely distinct AI providers** (not two models or two runs from the
same provider). Always record the real provider and model names that actually
ran; never claim cross-provider review when only one provider was used.

## 3. Closed waves, usage monitoring and context hygiene

- **Cap each wave at 4–5 active desks.** Pre-assign non-overlapping branches,
  record IDs and files before launching so desks never collide.
- **Close and reset between waves.** When a wave lands, shut down finished
  workers and start the next wave with fresh context instead of keeping long
  threads alive. This avoids quadratic token growth across turns.
- **Track both rolling and weekly quotas.** Watch the short rolling window
  (for example, 5 hours) and the weekly cap. Leave a safety buffer before a hard
  limit and pause cleanly with a micro-stop when nearing exhaustion.
- **Switch models in place on HTTP 429 / low quota.** Reassign the worker's
  model without discarding its worktree or branch so completed diffs survive.
- **One serious review per PR — zero ping-pong.** Wait until the branch has
  passing local or CI checks before invoking Task C. Send all findings in one
  structured comment (`OEM Task C | Review & Fix`) so the desk fixes once.

## 4. Per-wave workflow

1. **Pre-filter (Coordinator):** inspect open PRs, `main` HEAD and eligible IDs;
   reserve exact branch prefixes per [AGENTS.md](../../../AGENTS.md#branches-and-pull-requests).
2. **Launch desks in parallel:** each desk gets one isolated branch/worktree,
   one bounded scope, and explicit verification commands (`pnpm check`,
   `pnpm validate`, `pnpm validate:articles`, `pnpm validate:sidecars`,
   `pnpm data:diff`).
3. **CI gate before review:** wait for both required checks (`check` and
   `evidence-diff`) to be green on the exact PR HEAD.
4. **Task C review:** open every cited primary source, verify distinct publisher
   groups in
   [publishers.v1.json](../../../docs/audit/programme-2026-12/editori/publishers.v1.json),
   emit `READY_FOR_D` (or block with exact gaps and required fixes).
5. **Merge and wave close:** let `auto-merge.yml` perform ordinary squash
   merges on eligible branches, or run an ordinary squash merge only when
   explicitly instructed on exact HEAD with green CI. Clean up finished desks
   and write a compact handoff for the next wave.

## 5. Non-negotiable governance guardrails

Never relax or bypass any project rule to keep a wave moving:

- **Canonical rules & roles:** [AGENTS.md](../../../AGENTS.md) and
  [ROLES.md](../../../docs/automation/ROLES.md).
- **Auto-merge policy:** [AUTO_MERGE.md](../../../docs/automation/AUTO_MERGE.md)
  — no direct pushes to `main`, no `--admin`, no `--approve`, no force pushes.
- **Event & relationship releases:**
  [EVENT_RELEASE.md](../../../docs/automation/EVENT_RELEASE.md) and
  [RELATIONSHIP_RELEASE.md](../../../docs/automation/RELATIONSHIP_RELEASE.md)
  — release PRs change status and verification note only.
- **Named persons & publication gate:**
  [PERSON_GUARD.md](../../../docs/automation/PERSON_GUARD.md) — cite only
  public canonical IDs in article `links` to prevent `withheld_leak` failures;
  never expose withheld records or unverified person claims.
- **Publisher independence:** verify distinct editorial owner groups in
  [publishers.v1.json](../../../docs/audit/programme-2026-12/editori/publishers.v1.json)
  before counting two sources as independent corroboration.

## Related skills

- [oem-article](../oem-article/SKILL.md) — drafting, translating and reviewing investigations.
- [oem-event-review](../oem-event-review/SKILL.md) — checking an event against its primary sources.
- [oem-covers](../oem-covers/SKILL.md) — cover subject rules and visual checks.
- [oem-data](../oem-data/SKILL.md) — reading and citing public records.
