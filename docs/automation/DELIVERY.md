# Delivery supervisor

[Operational queue](https://github.com/amattis96/our-enemies-monitor/blob/automation/oem-state/docs/automation/queue.json) after activation. Git ref and file creation use the repository token. Writes use the previous blob SHA, serialized by the delivery workflow. Every state change remains in the branch history. Never merge this branch. Queue entries are hints, not permission to write or publish. Missing API data fails the scan. The scheduled scan runs at minutes 09 and 39 UTC on main and reports failures for broken obligations.

- A checks today's acquisition from 03:00 Rome time. Archive activity is a separate observation. Negative research needs a dated receipt with window, sources and dedup, pending review.
- Delivery checks the earliest pending sidecar. A missing branch triggers staging. A PR requires an exact staging manifest, parent, successful attempt and candidate-only additions. The isolated writer rechecks current main, ref and PR races. Only the existing AUTOMERGE_TOKEN can open the PR through this path. If unavailable, report the writer incident. No approval or merge. A lost response is reconciled by head. A closed PR is never reopened.
- B checks persistent packets and reports missing branches, language files or PRs. C reviews the specific HEAD. Open work older than 24 hours is pending and tracked. No fixture PR counts as delivery.
- Only the failed deployment job on current main is retried in place, at most three times. Failed checks are never bypassed. Staging and PR actions reserve attempts with delays of 30, 60 and 120 minutes, with a maximum of three reservations per key. A process killed after a reservation cannot cause an immediate duplicate. A successful repair is confirmed by the next scan.
- Proof compares live bytes with a main CI artifact, including each language route, the timeline, exports, registry and public EXT packages. A missing or expired artifact fails closed. Missing main CI or proof requests a fresh CI dispatch with bounded retries. A withheld candidate is reported separately. A digest mismatch is retried by observation only, never by remerging. Stored outcomes are operational, not human verification.
- Run `python3 -m unittest discover -s ops` and `actionlint .github/workflows/delivery.yml`. CI also tests receipts against the real build. To roll back, disable the supervisor schedule and revert its PR, retaining queue history. Existing merge and publication gates stay in force.

A GitHub schedule can be delayed. No mechanism here can execute ChatGPT itself, override its completion badge or recover from a simultaneous outage of both schedulers.

The read-only scanner uploads a plan. The isolated checkpoint job writes only the fixed queue path before dispatch. A distinct outcome job fails on outstanding obligations. The PR writer never checks out code. A declared merged pair missing from the build fails even if the remaining live hashes match.

[Current tasks](TASKS.md) and [acquisition contract](ACQUISITION.md) govern delivery. A moving main defers a stale scan. Only Delivery refresh before review and auto-merge after handoff synchronize branches. Use expected HEAD and restrict source refresh to two matching new files. See [refresh](RECOVERY_2026-12-20.md).

Queue severity is ok, pending or failed. Review backlog, a reserved retry, waiting for another source, historical B1 gaps and backoff are pending. A missing due artifact, malformed receipt, live mismatch or exhausted retry remains a failure. One bot issue tracks failures, overdue reviews and unavailable, unknown or expiring writer credentials (14 days). Header absence is unknown. Never store credentials or headers. The issue closes when clear.

Delivery also reconciles after CI on the current main SHA (same repository push or dispatch only). After successful CI it allows 25 seconds for Pages propagation before checking live hashes. Scheduled scans remain active.

Public proof retries only unresolved URLs after 5, 15 and 45 seconds within an eight-minute observation budget. Require exact hashes. Persistent errors retain HTTP status or mismatch in the queue and fail the run. No redeployment on a read error.
