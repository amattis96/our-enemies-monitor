# Delivery supervisor

[Operational queue](https://github.com/amattis96/our-enemies-monitor/blob/automation/oem-state/docs/automation/queue.json) after activation. Git ref and file creation use the repository token. Writes use the previous blob SHA, serialized by the delivery workflow. Every state change remains in the branch history. Never merge this branch. Queue entries are hints, not permission to write or publish. Missing API data fails the scan. The scheduled scan runs at minutes 09 and 39 UTC on main and reports failures even when a repair was requested.

- A checks today's acquisition from 03:00 Rome time. Archive activity is a separate observation. Negative research needs a dated receipt with window, sources and dedup, pending review.
- A1 checks the earliest pending sidecar. A missing branch triggers staging. A PR requires an exact staging manifest, parent, successful attempt and candidate-only additions. The isolated writer rechecks current main, ref and PR races. Only the existing AUTOMERGE_TOKEN can open the PR through this path. Without it, A1 in ChatGPT remains the writer. No approval or merge. A lost response is reconciled by head. A closed PR is never reopened.
- B checks persistent packets and reports missing branches, language files or PRs. C reviews the specific HEAD. Open work older than 24 hours fails the scan. No fixture PR counts as delivery.
- Only the failed deployment job on current main is retried in place, at most three times. Failed checks are never bypassed. Staging and PR actions reserve attempts with delays of 30, 60 and 120 minutes, with a maximum of three reservations per key. A process killed after a reservation cannot cause an immediate duplicate. A successful repair is confirmed by the next scan.
- Proof compares live bytes with a main CI artifact, including each language route, the timeline, exports, registry and public EXT packages. A missing or expired artifact fails closed. Missing main CI or proof requests a fresh CI dispatch with bounded retries. A withheld candidate is reported separately. A digest mismatch is retried by observation only, never by remerging. Stored outcomes are operational, not human verification.
- Run `python3 -m unittest discover -s ops` and `actionlint .github/workflows/delivery.yml`. CI also tests receipts against the real build. To roll back, disable the supervisor schedule and revert its PR, retaining queue history. Existing merge and publication gates stay in force.

A GitHub schedule can be delayed. No mechanism here can execute ChatGPT itself, override its completion badge or recover from a simultaneous outage of both schedulers.

The read-only scanner uploads a plan. The isolated checkpoint job writes only the fixed queue path before dispatch. A distinct outcome job fails on outstanding obligations. The PR writer never checks out code. A declared merged pair missing from the build fails even if the remaining live hashes match.

[Exact scheduler settings and rollback](SCHEDULER_2026-12-19.md). The scheduled times describe opportunities to run, not delivery guarantees.

[20 December recovery and exact runtime prompts](RECOVERY_2026-12-20.md) supersede earlier refresh and scheduler settings. The scan compares actual Git ancestry before requesting one pre-review update.

[Acquisition delivery and current A/C prompts](ACQUISITION.md). The supervisor audits actual PRs. The separate writer reconciles saved acquisition packets even after a failed supervisor run.
