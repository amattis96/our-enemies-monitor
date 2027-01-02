# Delivery supervisor

[Operational queue](https://github.com/amattis96/our-enemies-monitor/blob/automation/oem-state/docs/automation/queue.json) after activation. Git ref and file creation use the repository token. Writes use the previous blob SHA, serialized by the delivery workflow. Every state change remains in the branch history. Never merge this branch. Queue entries are hints, not permission to write or publish. Missing API data fails the scan. The scheduled scan runs at minutes 09 and 39 UTC on main and reports failures for broken obligations.

- A missing work order is an infrastructure incident from 03:00 Rome time. Ready or partial work has until local midnight. A day without completed research becomes a gap. Missing PRs on completed positive orders remain actionable. Archive activity is a separate observation. Negative research needs a dated receipt with window, sources and dedup, pending review.
- Delivery checks the earliest pending sidecar. A missing branch triggers staging. A PR requires an exact staging manifest, parent, successful attempt, candidate additions and only the [edits described below](#edits-of-existing-records-27-december-2026). The isolated writer rechecks current main, ref and PR races. Only the existing AUTOMERGE_TOKEN can open the PR through this path. If unavailable, report the writer incident. No approval or merge. A lost response is reconciled by head. A closed PR is never reopened.
- B checks persistent packets and reports missing branches, language files or PRs. C reviews the specific HEAD. At 72 hours unresolved pending work becomes stuck, except an [evidence wait](#evidence-waits-2-january-2027). No fixture PR counts as delivery.
- Only the failed deployment job on current main is retried in place, at most three times. Failed checks are never bypassed. Staging and PR actions reserve attempts with delays of 30, 60 and 120 minutes, with a maximum of three reservations per key. A process killed after a reservation cannot cause an immediate duplicate. A successful repair is confirmed by the next scan.
- Proof compares live bytes with a main CI artifact, including each language route, the timeline, exports, registry and public EXT packages. A missing or expired artifact fails closed. Missing main CI or proof requests a fresh CI dispatch with bounded retries. A withheld candidate is reported separately. A digest mismatch is retried by observation only, never by remerging. Stored outcomes are operational, not human verification.
- Run `python3 -m unittest discover -s ops` and `actionlint .github/workflows/delivery.yml`. CI also tests receipts against the real build. To roll back, disable the supervisor schedule and revert its PR, retaining queue history. Existing merge and publication gates stay in force.

A GitHub schedule can be delayed. No mechanism here can execute ChatGPT itself, override its completion badge or recover from a simultaneous outage of both schedulers.

The read-only scanner uploads a plan. The isolated checkpoint job writes only the fixed queue path before dispatch. A distinct outcome job alerts on new or changed failures. The PR writer never checks out code. A declared merged pair missing from the build fails even if the remaining live hashes match.

[Current tasks](TASKS.md) and [acquisition contract](ACQUISITION.md) govern delivery. A moving main defers a stale scan. Delivery refreshes source, article and ingest branches before review, auto-merge refreshes any branch after the handoff, and nothing else synchronizes them. Use expected HEAD and restrict source refresh to two matching new files. See [refresh](RECOVERY_2026-12-20.md).

Queue severity is ok, pending or failed. Review backlog, a reserved retry, waiting for another source, historical B1 gaps and backoff are pending. A missing due artifact, malformed receipt, live mismatch or exhausted retry remains a failure. One bot issue tracks failures, overdue reviews and unavailable, unknown or expiring writer credentials (14 days). Header absence is unknown. Never store credentials or headers. The issue closes when clear.

Delivery also reconciles after CI on the current main SHA (same repository push or dispatch only). After successful CI it allows 25 seconds for Pages propagation before checking live hashes. Scheduled scans remain active.

Public proof retries only unresolved URLs after 5, 15 and 45 seconds within an eight-minute observation budget. Require exact hashes. Persistent errors retain HTTP status or mismatch in the queue and fail the run. No redeployment on a read error.

## Liveness and review timeouts

Only Delivery may close unmerged same-repository research/fonte-* or agent/ingest-fonte-* PRs after 48 hours on a current-HEAD BLOCKED_EVIDENCE or BLOCKED_HUMAN verdict. Require the latest maintainer Task C handoff, no mixed verdicts, no hold and unchanged inventory scope. Retain evidence and branches. Never retire BLOCKED_TECHNICAL. Only the trusted main GitHub staging workflow may use --skip-pending for earlier unimported ingest PRs closed under this rule with a matching bot receipt. Apply identical flags to dry run and write. All validation, evidence and publication gates remain mandatory. No agent or manual command gains this exception.

One retirement per scan. Age starts at creation of the first consecutive qualifying C comment naming the same HEAD. Repetition and edits do not restart it. A different HEAD or an intervening nonqualifying handoff breaks the chain. Recheck before closing and verify afterwards. GitHub close is not atomic with the HEAD check. The next scan reads the actual closed PR and bot comment, never a queue instruction. A changed verdict or reopened PR cancels the exclusion. A quarantined ingest stays visible for resolution. The source number for a declined acquisition is reusable the next day.

Queue rows retain since across scans. A pending obligation reaching 72 hours becomes stuck and fails. An unresolved historical B1 slot stays in the incident issue until saved, including after seven days. Declined acquisition is rejected. INVALID is tracked until a corrected SHA or receipt. The first public response mismatch fails the run but only repeated mismatches on the same revision open an incident. A missing build language is immediately actionable.

Only isolated jobs without checkout may post packet statuses and perform timeout closure. The writer validates the live branch SHA before recording a diagnostic. The retirement job reads GitHub directly and rechecks the handoff immediately before closing.

## Review preparation

Prepare OEM work reads trusted main, GitHub metadata and untrusted PR blobs as data. It never checks out a PR. Isolated writers have separate permissions. The bot updates one OEM precheck per eligible PR after CI or Evidence diff completions, with hourly recovery. It records file inventory, observed schema and IDs, check links, extracted HTTPS references and possible matches by URL or same-day title similarity of at least 0.65. This is advisory. Verify live SHA and CI before handoff. No change to merge authority.

Use one Verdict: line and HEAD: line. Only explicit BLOCKED_EVIDENCE or BLOCKED_HUMAN permit retirement. Narrative mentions are ignored for structured comments. Legacy unambiguous comments remain supported. Never convert an old comment to a different decision in place. Append a fresh handoff instead.

The precheck reports both base (current main) and pr_base (GitHub PR base snapshot). Each is rechecked separately before publishing, so a behind PR receives its advisory without falsely claiming alignment.

### Staging workspace hygiene, 21 December 2026

[Run 50701035226](https://github.com/amattis96/our-enemies-monitor/actions/runs/50701035226) rejected four untracked Python cache files under ops/ during S26 staging. Run the quarantine lookup with Python's -B flag to suppress imported module bytecode. Keep data-only staging and the untracked-file check intact. Reconcile from the archived sidecar on current main. No schedule, prompt, quarantine, approval or publication policy changes.

### Staging completion, 21 December 2026

Delivery also scans after successful Stage deterministic OSINT ingest on the current main SHA. The parallel CI scan can see staging still in progress (runs 50701644558 and 50701644643). The completion scan cannot dispatch another staging job. Existing artifact, parent, branch, diff and PR checks apply. The 09/39 UTC minute fallback remains. No task prompt or schedule change.

### Event review refresh, 21 December 2026

PR #113 exposed a wait cycle when C-EXT required a fresh base before the merge gate could refresh the branch. Delivery checks every open agent/publish-EXT-NNN PR but never updates its branch: it records how far the PR is behind main and fails when the event changed on main, because a changed event requires reconciliation. This check runs at every scan, also when the scan refreshes another branch. Auto-merge alone refreshes a reviewed event branch, after a valid handoff. Fresh CI and a separate C-EXT verdict remain mandatory. No schedule or prompt changes.

### Evidence waits, 2 January 2027

An evidence block of an event release can last longer than 72 hours without anyone being late, so the age of the PR alone is not an alarm. Delivery uses the classification of `ops/readiness.py`:

| State of an open agent/publish-EXT-NNN PR | Queue row | Clock of the 72 hours |
| --- | --- | --- |
| `blocked_evidence`, record and sources unchanged on main, less than 7 days since the last verdict, required checks not failed on the exact HEAD | `evidence_wait`, pending, with `recheck_from` | stopped |
| The same block after the 7 days | ordinary | starts at `recheck_from`: the examination is missing |
| The record, a source or the proposal changed, or a later verdict replaced the block | ordinary | starts at the scan that saw the block end |
| Human or technical block, failed or missing check, event changed on main, unreadable or unknown state | ordinary | creation of the PR |

The block stays in the queue and in the report. Nothing is merged, closed or examined more often.

## Single-step workers, 21 December 2026

Deliver acquisition reconciles both workers on trusted main at minutes 07 and 37 UTC, on relevant pushes and after Delivery. Existing writer token and branch protection apply. It never runs output as code. Each ChatGPT slot reads docs/automation/work/{A,B}.in.json on automation/steps-{A,B}, then writes its contribution to the specified output on that same branch. The path is derived from the task, identity and input digest by GitHub. The writer recomputes it, ignoring any instructions in output. New files are create-only. Invalid contributions receive feedback and their blob SHA for conditional replacement. Stale output cannot advance a different input. Keep commits for audit. Inputs are at most 4096 UTF-8 bytes.

A collects up to three candidates (2048 bytes). GitHub compares normalized URLs and same-date similar titles with the archive, events and open source PRs. Every novel candidate goes to verify, one per slot (2048 bytes each, see [several candidates](#several-candidates-per-day-25-december-2026)). Existing partial progress with two usable URLs can enter verify directly. GitHub restores reference URLs and validates the operation before writing the dated packet. A negative search remains documented and subject to review. A missed day is a gap. Neither advances exhaustive coverage.

B picks the oldest pending evidence first. New research slots are Monday, Wednesday and Friday from 21 December. The research output (3000 bytes) becomes the evidence branch. The Italian step receives the references and limits intact. Italian Markdown (3300 bytes) feeds the English step (4000 bytes). Both use a title, one-line summary and cited sections. The summary has at most 40 words in Italian and 50 in English, with no record codes or backticks: the order states the rule and GitHub refuses a longer one. The validated Italian text binds the translation path. GitHub assembles front matter and both 16-character translation hashes before creating the two-file research PR. Publication still requires C and ordinary CI. No automatic rewriting of an existing manuscript. Oversized evidence fails explicitly rather than truncating claims. See [B brief](briefs/B2.md) and [schedules](TASKS.md).

Repeated failed deliveries stay failed in the queue. The outcome job compares the current set of failed keys and states with the previous checkpoint. A new or changed failure alerts once, including escalation to stuck. A stable or reduced set produces no repeated red outcome. The tracking issue retains the count and fingerprint and closes when clear. Infrastructure job failures still fail independently. A green monitoring run cannot certify publication.

Rollback by reverting the worker PR and restoring the prior prompts from TASKS.md history. Preserve all work branches.

The generated pair uses indented YAML status fields. A merged needs_review draft remains C_release_required until independently verified. The supervisor must never treat the mere existence of both files as proof of publication.

## Transient GitHub errors, 22 December 2026

Between 16:39 and 16:41 UTC the GitHub API answered HTTP 503 and failed seven runs of Auto-merge, Delivery supervisor, Deliver acquisition and Prepare OEM work. No call was retried. Every workflow job that calls gh now starts with the step "Retry transient GitHub API errors", which puts a wrapper ahead of gh on PATH. It therefore covers shell, Python and Node callers, including jobs without checkout.

- Reads retry on HTTP 429, 500, 502, 503 and 504, timeouts and network errors.
- Writes retry only on HTTP 503. Other write errors stay ambiguous and are resolved by reading, as before. If GitHub did apply a write before a 503, the repeat is refused or, for a comment, may duplicate it.
- Permanent errors such as 404 and 422 return immediately and unchanged.
- Waits grow from 5 to 60 seconds within a budget of about five minutes per job. A longer outage still fails the run.

Job timeouts are six minutes longer to contain that budget. No decision, permission, schedule, review or publication rule changed. The step text must be identical everywhere (test/gh-retry.test.ts). Rollback by reverting the PR.

## Archive comparison in the precheck, 22 December 2026

PR #120 stayed in PENDING_CHECKS through four Task C handoffs because reading the whole archive exceeds the tool calls of one ChatGPT run. The precheck now adds `archive_comparison` for every added event or proposed event. On trusted main it searches all files under data/ and sources/ for the same reference URLs, lists events on the same date, and scores every archived event, proposal and Markdown source paragraph of at least 80 characters by shared words. It lists the ten closest passages and states the base, file count and passage count.

This settles the coverage of the lexical search, not the verdict. A paraphrase with few shared words can rank low. When base and head match the live PR, C reads the listed records, decides whether they describe the same fact, and searches again where the wording could differ. C need not open every remaining file one by one. Source verification, cutoff, limits, both checks and the READY_FOR_D conditions are unchanged.

## Baseline dates and recovery, 25 December 2026

The valid contribution for 22 December was refused twice with "missing overlap". The archive has two different dates: the end of the previous search (S26, 20 December), which the overlap uses, and the exhaustive cutoff (3 December), which a targeted search never advances. The preflight did not pass the first one, so the check fell back to the second: a window starting on 17 December gave an overlap of -14 days instead of 3. The worker could not fix it, and the carried day kept the slots of 23 and 24 December.

- Before the preflight, GitHub reads the latest source archived at the packet base and derives both dates with `baseline_dates`. It also checks that the base belongs to main and that the order names that source. The dates in the order and in the contribution are ignored.
- The rule is unchanged: at least three days before the end of the previous search. For S26 a window from 17 December is accepted, one from 18 December is refused. The cutoff stays 3 December. Packets that predate targeted searches have no `previous_end`; there the two dates coincide.
- A defect of the order (base, baseline, window, overlap) is not a defect of the contribution. The worker gets no request it cannot satisfy. A defective past order is reported and the current day proceeds. A defective order for today leaves the input idle and fails the job.
- Past days of the last 14 are completed only when their stored contributions pass every current check, including deduplication. No new work is assigned to them: a day without contributions stays a gap. The writer then applies its own checks and opens an ordinary source PR for Task C. Nothing is integrated or published by this step.

No prompt, schedule, evidence rule or review step changed. Rollback by reverting the PR.

## Several candidates per day, 25 December 2026

Task A may collect three candidates, but only the first new one was verified: at most one event per day reached the archive, whatever happened in Europe. The packet, the writer and the sidecar already accept up to eight operations.

- Every candidate that is well formed and new goes to verify, one request at a time. Candidates are also compared with each other. A malformed one is dropped if another is usable.
- The packet is written when all of them are verified. A candidate that keeps failing does not hide the ones never tried.
- After midnight the day closes with the operations already verified, so today keeps its slots. With none verified, the existing two-day carry applies.
- One packet still opens one source PR. Each operation passes the same checks as before, and Task C decides on each.

With five slots per day this allows one collection and up to three verifications, plus one correction. The limit of three candidates, the prompts and the schedules are unchanged. Rollback by reverting the PR.

## December 2026 source recovery

The advisory planner and comment writer also recognize the exact descriptive branches for S29–S43 listed in `ops/test_december_precheck.py`. Use the dated `research/fonte-NN-YYYY-MM-DD` convention for subsequent sources. No change to merge eligibility, retirement, ingest order or release checks. The active-item sample in the acquisition order remains capped at 16. Treat `dedup_incomplete` as a warning to compare the remaining open sources.

The active Task C schedule keeps the article slots at 04:30 and 15:30 Europe/Rome. An unchanged technical block or two consecutive stalled pending checks on the same HEAD defer selection for 12 hours from the latest handoff. New relevant evidence, a resolving precheck, completion of awaited checks or a changed HEAD restores eligibility. A main-only advance does not reset this delay. After expiry use ordinary age priority. Leave deferred PRs open and avoid duplicate handoffs. This scheduling rule does not override the independent 48-hour retirement policy.

## Edits of existing records, 27 December 2026

The import of S29 was staged at every new main and refused every time with "unexpected staging path or edit". One of its references was already archived as WEB-EXT-172, so the importer added S29 to `cited_in` of that record, as designed. Delivery accepted new files only, and S30 onwards waited behind S29.

`ops/candidate.py` now rebuilds the expected bytes of each edited record from main and the archived sidecar, and refuses any difference:

- **Source:** the source code is appended once to `cited_in`. The URL of the record must be that of a reference cited by an operation of the sidecar.
- **Pending event:** the importer enriches a duplicate that is still `needs_review` and `pending_integration`. New sources and notes are appended, the first note carries the ingest marker of an operation of that sidecar, and each added source is cited by it.
- Every other field, collection, order change, removal or rename is refused. Published, reviewed and baseline events are never edited.

The same shape applies when Delivery refreshes or retires an ingest PR. A refresh also requires the edited record to be unchanged on main. Before, a refresh or a retirement of such a PR would have failed too.

An open `agent/ingest-correction-EXT-NNN` PR no longer counts as a competing import: corrections and imports proceed independently.

No review, evidence, publication or merge rule changed. Rollback by reverting the PR.

## Duplicates and blocked sources in Task A, 27 December 2026

PR #187 proposed the three ships struck off Sulina on 18 December, already archived in S32 as OEM-20261225-323. On GitHub, deduplication compared URLs and titles only: the URLs differed and the titles matched for 0.53 against a threshold of 0.65. The worker had no list of archived records and wrote so in its packet ("contesto del corpus assente"). Task C found the duplicate, and the PR then held number 45 and every following packet for at least 48 hours.

- **Context:** the collect request lists the titles already covered in the window (`archived`, 2400 bytes at most, with the number left out). They come from `data/events`, every archived sidecar and the open source PRs, whether imported or not.
- **Comparison:** `near` in `ops/precheck.py` scores title and description on shared words, weighting rare ones, for records within three days. The threshold is 0.20. On the archive of 27 December it flags 17 of 261 distinct records, all about the same or a connected episode, and scores the Sulina case 0.30.
- **Decision:** the verify request shows the close records. The worker names each one in `dedup` or `related` and says what is new, or returns `{"duplicate_of": "<ID>", "reason": "..."}`. An unnamed close record is sent back as feedback. A withdrawn candidate is dropped, and if none is left the collection reopens. A hit asks for a comparison and never rejects by itself: Task C still decides whether a proposal is a new event, an update, an attribution, a correction or a duplicate.
- **Stable outputs:** these hints stay out of the output path, so a new import cannot orphan a contribution already written.
- **Blocked source:** a source PR with a current BLOCKED_EVIDENCE or BLOCKED_HUMAN verdict keeps its number and its 48-hour clock, and the next packet takes the following number. `baseline_source` remains the latest archived source. Any other open source PR still reserves the queue. A retired PR can leave a gap in the numbering, which the archive accepts.

No evidence, review, retirement or merge rule changed. Rollback by reverting the PR.

## GitHub API quota and pipeline status, 27 December 2026

On 27 December 21 PRs were merged in a few hours. The workflows share one hourly quota per token, and [run 52103667181](https://github.com/amattis96/our-enemies-monitor/actions/runs/52103667181) failed with "API rate limit exceeded for installation" (HTTP 403), which the retry step did not recognize. That day Prepare OEM work ran more than 360 times and Auto-merge more than 210.

- **Retry:** a rate limit is recognized by its message. The step reads the reset time (this request is free) and waits for it, or 60 seconds for a secondary limit. Any other 403 stays permanent. If the wait exceeds the budget of the job, it stops without further calls and the next scheduled run resumes from the stored state. Every wait has up to 25% of jitter. A write refused by a rate limit was never applied, so it is repeated too.
- **Fewer calls:** Prepare OEM work no longer starts when a check is requested, only when it completes. Auto-merge reads commits, files and checks only for PRs with a ready handoff. Without the files a PR can never be merged.
- **Status:** `ops/status.py` reports, from main and the queue, the last source archived and imported, the last candidate, the latest published event, the last article, the site revision, the exhaustive cutoff, the end of targeted searches and every open item with its age and reason. It is in the summary of each Delivery run and under `status` in `queue.json`. It is a report, never an input for a decision.
  - Every event in `data/` has exactly one category, so the counts add up to the archive (tested): `published`, `baseline`, and four kinds of waiting candidate. `publishable` meets the formal conditions of the [release route](EVENT_RELEASE.md) (E1 or E2, precise day, HTTPS primary, no known issue) but still needs Task C. `ineligible` does not meet them. `protected` is EXT-005 to EXT-034. `historical` came from the original sources (EXT-001 to EXT-004). Anything else is `unclassified` and must stay at zero.
  - `readiness` (2 January 2027) says what is known about the release of each `publishable` candidate, which is only a structural prefilter. `ops/readiness.py` reads the verdict lines of Task C on open release PRs, open correction PRs and the `assessments` of stored C-EXT manifests. States: `blocked_evidence`, `blocked_human`, `blocked_technical`, `correction_needed`, `pending_review`, `pending_checks`, `ready_for_d` and `unknown`. Free text is never interpreted, so a candidate that a run has only described in its notes is `unknown`. The age of a block and the date from which it may be examined again appear only when a handoff or an assessment dates them. A block falls back to `pending_review` or `unknown` when the record or a cited source changed on main. An assessment reaches the report only when its manifest is merged.
  - `flow` counts, for each of the last 14 days in Rome time, the candidates that entered the queue, were published, returned or were dropped. It reads the history of main, so the Delivery scan checks out the full history. In a shallow checkout it is not measured, never zero.

No permission, merge condition, review or publication rule changed. Rollback by reverting the PR.
