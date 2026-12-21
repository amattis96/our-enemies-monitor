# Delivery supervisor

[Operational queue](https://github.com/amattis96/our-enemies-monitor/blob/automation/oem-state/docs/automation/queue.json) after activation. Git ref and file creation use the repository token. Writes use the previous blob SHA, serialized by the delivery workflow. Every state change remains in the branch history. Never merge this branch. Queue entries are hints, not permission to write or publish. Missing API data fails the scan. The scheduled scan runs at minutes 09 and 39 UTC on main and reports failures for broken obligations.

- A missing work order is an infrastructure incident from 03:00 Rome time. Ready or partial work has until local midnight. A day without completed research becomes a gap. Missing PRs on completed positive orders remain actionable. Archive activity is a separate observation. Negative research needs a dated receipt with window, sources and dedup, pending review.
- Delivery checks the earliest pending sidecar. A missing branch triggers staging. A PR requires an exact staging manifest, parent, successful attempt and candidate-only additions. The isolated writer rechecks current main, ref and PR races. Only the existing AUTOMERGE_TOKEN can open the PR through this path. If unavailable, report the writer incident. No approval or merge. A lost response is reconciled by head. A closed PR is never reopened.
- B checks persistent packets and reports missing branches, language files or PRs. C reviews the specific HEAD. At 72 hours unresolved pending work becomes stuck. No fixture PR counts as delivery.
- Only the failed deployment job on current main is retried in place, at most three times. Failed checks are never bypassed. Staging and PR actions reserve attempts with delays of 30, 60 and 120 minutes, with a maximum of three reservations per key. A process killed after a reservation cannot cause an immediate duplicate. A successful repair is confirmed by the next scan.
- Proof compares live bytes with a main CI artifact, including each language route, the timeline, exports, registry and public EXT packages. A missing or expired artifact fails closed. Missing main CI or proof requests a fresh CI dispatch with bounded retries. A withheld candidate is reported separately. A digest mismatch is retried by observation only, never by remerging. Stored outcomes are operational, not human verification.
- Run `python3 -m unittest discover -s ops` and `actionlint .github/workflows/delivery.yml`. CI also tests receipts against the real build. To roll back, disable the supervisor schedule and revert its PR, retaining queue history. Existing merge and publication gates stay in force.

A GitHub schedule can be delayed. No mechanism here can execute ChatGPT itself, override its completion badge or recover from a simultaneous outage of both schedulers.

The read-only scanner uploads a plan. The isolated checkpoint job writes only the fixed queue path before dispatch. A distinct outcome job fails on outstanding obligations. The PR writer never checks out code. A declared merged pair missing from the build fails even if the remaining live hashes match.

[Current tasks](TASKS.md) and [acquisition contract](ACQUISITION.md) govern delivery. A moving main defers a stale scan. Only Delivery refresh before review and auto-merge after handoff synchronize branches. Use expected HEAD and restrict source refresh to two matching new files. See [refresh](RECOVERY_2026-12-20.md).

Queue severity is ok, pending or failed. Review backlog, a reserved retry, waiting for another source, historical B1 gaps and backoff are pending. A missing due artifact, malformed receipt, live mismatch or exhausted retry remains a failure. One bot issue tracks failures, overdue reviews and unavailable, unknown or expiring writer credentials (14 days). Header absence is unknown. Never store credentials or headers. The issue closes when clear.

Delivery also reconciles after CI on the current main SHA (same repository push or dispatch only). After successful CI it allows 25 seconds for Pages propagation before checking live hashes. Scheduled scans remain active.

Public proof retries only unresolved URLs after 5, 15 and 45 seconds within an eight-minute observation budget. Require exact hashes. Persistent errors retain HTTP status or mismatch in the queue and fail the run. No redeployment on a read error.

## Liveness and review timeouts

Only Delivery may close unmerged same-repository research/fonte-* or agent/ingest-fonte-* PRs after 48 hours on a current-HEAD BLOCKED_EVIDENCE or BLOCKED_HUMAN verdict. Require the latest maintainer Task C handoff, no mixed verdicts, no hold and unchanged inventory scope. Retain evidence and branches. Never retire BLOCKED_TECHNICAL. Only the trusted main GitHub staging workflow may use --skip-pending for earlier unimported ingest PRs closed under this rule with a matching bot receipt. Apply identical flags to dry run and write. All validation, evidence and publication gates remain mandatory. No agent or manual command gains this exception.

One retirement per scan. Age starts at creation of the first consecutive qualifying C comment naming the same HEAD. Repetition and edits do not restart it. A different HEAD or an intervening nonqualifying handoff breaks the chain. Recheck before closing and verify afterwards. GitHub close is not atomic with the HEAD check. The next scan reads the actual closed PR and bot comment, never a queue instruction. A changed verdict or reopened PR cancels the exclusion. A quarantined ingest stays visible for resolution. The source number for a declined acquisition is reusable the next day.

Queue rows retain since across scans. A pending obligation reaching 72 hours becomes stuck and fails. An unresolved historical B1 slot stays in the incident issue until saved, including after seven days. Declined acquisition is rejected. INVALID is tracked until a corrected SHA or receipt. The first public response mismatch fails the run but only repeated mismatches on the same revision open an incident. A missing build language is immediately actionable.

Only isolated jobs without checkout may post packet statuses and perform timeout closure. The writer validates the live branch SHA before recording a diagnostic. The retirement job reads GitHub directly and rechecks the handoff immediately before closing.

## Review preparation

Prepare OEM work reads trusted main, GitHub metadata and untrusted PR blobs as data. It never checks out a PR. Isolated writers have separate permissions. The bot updates one OEM precheck per eligible PR after CI or Evidence diff requests and completions, with hourly recovery. It records file inventory, observed schema and IDs, check links, extracted HTTPS references and possible matches by URL or same-day title similarity of at least 0.65. This is advisory. Verify live SHA and CI before handoff. No change to merge authority.

Use one Verdict: line and HEAD: line. Only explicit BLOCKED_EVIDENCE or BLOCKED_HUMAN permit retirement. Narrative mentions are ignored for structured comments. Legacy unambiguous comments remain supported. Never convert an old comment to a different decision in place. Append a fresh handoff instead.

The precheck reports both base (current main) and pr_base (GitHub PR base snapshot). Each is rechecked separately before publishing, so a behind PR receives its advisory without falsely claiming alignment.

### Staging workspace hygiene, 21 December 2026

[Run 50701035226](https://github.com/amattis96/our-enemies-monitor/actions/runs/50701035226) rejected four untracked Python cache files under ops/ during S26 staging. Run the quarantine lookup with Python's -B flag to suppress imported module bytecode. Keep data-only staging and the untracked-file check intact. Reconcile from the archived sidecar on current main. No schedule, prompt, quarantine, approval or publication policy changes.

### Staging completion, 21 December 2026

Delivery also scans after successful Stage deterministic OSINT ingest on the current main SHA. The parallel CI scan can see staging still in progress (runs 50701644558 and 50701644643). The completion scan cannot dispatch another staging job. Existing artifact, parent, branch, diff and PR checks apply. The 09/39 UTC minute fallback remains. No task prompt or schedule change.

### Event review refresh, 21 December 2026

PR #113 exposed a wait cycle when C-EXT required a fresh base before the merge gate could refresh the branch. Delivery may now request a native branch update before review for agent/publish-EXT-NNN above 034, with only the matching modified event and identical event blob at merge base and scanned main. A changed event requires reconciliation. Fresh CI and a separate C-EXT verdict remain mandatory. No schedule or prompt changes.
