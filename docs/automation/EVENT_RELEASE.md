# Incremental event verification

This is the Task C route, one event per PR. Programme branches use the [batch route](BATCH_RELEASE.md), with two different AI providers and the same requirements.

AI release is separate from ingestion. Only Task C may propose a release in a later execution after an independent source review of a merged candidate. Never during acquisition or ingestion. Keep human decisions distinct. The single GitHub account is not proof of reviewer identity.

1. Read the immutable archived proposal, the candidate and **all** cited records at one main commit. Check the original primary document, external corroboration and counterevidence, dates and procedural status. Record a claim-by-claim assessment, URLs, unresolved uncertainty and alternative interpretations in the PR. Different hosts alone do not prove independence.
2. Exclude EXT-001 through EXT-034, including the protected Fonte_09 decisions. Preserve the AI notice in the timeline and event page. Restrict to ordinary, precisely dated incremental EXT events with no known issue, original provenance, or suspended dependency. Require E1 or E2. E2 remains institutional attribution. No named-person claim, contested responsibility, sensitive personal data, unverified attribution, new relationship, hypothesis, or case requiring human judgment may use this route. Stop with BLOCKED_HUMAN or BLOCKED_EVIDENCE if uncertain. No changing an evidence level to qualify.
3. Reconcile all PR states for `agent/publish-EXT-NNN`. Change exactly one existing file `data/events/EXT-NNN.json`. Switch pending_integration to integrated and needs_review to ai_verified, append exactly one English note as below. Preserve every other field, including earlier notes and translation state. Use actual IDs and the SHA of the reviewed main commit.
   
   `AI-Event: Task C; reviewed_head=<40 lowercase hex>; date=YYYY-MM-DD; primary=WEB-EXT-NNN; crosscheck=WEB-EXT-NNN; risk=ordinary; basis=<at least 30 characters>; limits=<at least 20 characters>`

4. In a separate C run review the proposed release again against current main and the primary evidence before any READY_FOR_D. Verify both required jobs on the exact head. No manual merge. The ordinary main-side path gate accepts only a matching single modified event. The evidence diff checks ancestry, identical prior blob, exact transition and rejects substantive changes even under relaxed mode. Existing AI-released events are frozen in that diff, with one exception (owner decision, 25 December 2026): an event without English may receive a first, complete `machine` translation. Any other difference, including a later change to that translation, is rejected. Use the suspension register for retractions.
5. Check Pages after deployment. An event must be visible in timeline, export and detail package. Verify the disclaimer and original evidence level. Pending items must stay absent. Other records keep their own gates. Source metadata cited by public events follows the existing M5 rule.

The status is event-only in the canonical schemas. Validation checks structure, dates, source links, distinct publishers and hosts, not truth or personal sensitivity. On a release PR, two sources of one group in the [editorial register](../audit/programme-2026-12/editori/README.md) are refused. A source whose group is unknown is only reported: C decides whether it is independent. The Task C review and independent subsequent run are mandatory. This PR does not promote any live candidate.

C-EXT uses FIFO for eligible candidates by import date. Re-verification occurs in a separate execution of the same automation and may use the same model. This is temporal separation only. It does not establish a second independent reviewer or human approval.

## Secondary discrepancies

Before blocking an otherwise eligible candidate, test whether removing a disputed detail leaves the same independently supported event. Reconsider earlier blocks once under this rule. For example, two sources may confirm adoption and a 36-month extension while describing the expiry differently. State the duration and attribute both expiry formulations in the evidence note. Do not select an unverified day.

1. Reopen the originals and counterevidence. Record the common claims, omitted detail, URLs, locators and why the difference is immaterial. A disagreement about occurrence, event date, actor, responsibility, intent, legal outcome, scope or a material quantity is not incidental. Never hide exculpatory evidence or change evidence level. All exclusions in step 2 above remain. If the remaining claim lacks support or the omission would mislead, block.
2. For a merged pending candidate, C-EXT checks all PR states and existing corrections first. Skip active releases, holds, unchanged rejected fixes and duplicate work. Propose at most one correction per event on `agent/ingest-correction-EXT-NNN` from current main, counting against the two-proposal cap. Only edit that candidate's description and evidence note, append a dated review note with traceable sources and rationale, and align existing machine translations and hashes when needed. Preserve original notes, source records and links, archive, provenance, known issues, dates, title, evidence level and pending_integration / needs_review. Never edit a human translation or a published event. Block if a wider change is needed.
3. Task C reviews the correction independently under the ordinary ingest gate. Reject unrelated changes. Verify all retained claims, translations and exact-head checks. No change of publication state. After merge, C-EXT rereads the corrected candidate against the archive and evidence. A documented difference limited to the omitted detail does not itself block the supported claim. Follow steps 1–5 above, including the status-only release PR and fresh verification in a later run. A correction alone never authorizes publication.

## Unchanged blocks

A block is not a reason to read the same evidence again. It is also never an approval. Decide first what changed since the last handoff with `BLOCKED_EVIDENCE`, `BLOCKED_HUMAN` or a recorded assessment.

| What changed | Do |
| --- | --- |
| Only `main`, or only the base of the PR branch: same record blob on main, same cited source records, same proposed file apart from `reviewed_head` and `date` in the note | The block still holds. Skip it: do not reopen the sources or write a new comment |
| The candidate or a cited source record on main | New review from the originals |
| The proposal: another primary, crosscheck, basis or limit in the note | New review in a separate run |
| New public evidence on the blocked point, which the run can name | New review of that point, then of the whole event before any positive verdict |
| Nothing, but seven days have passed since the last handoff on a `BLOCKED_EVIDENCE` | One new search for evidence. At most one such block per run, the oldest first |

1. A skipped block does not count as a proposal waiting for verification and does not use the two-proposal cap. With only blocked PRs open, go on to the next eligible candidate in FIFO order.
2. Only negative outcomes outlive a HEAD. `READY_FOR_D` and `PENDING_CHECKS` hold for the exact HEAD they name. Any other HEAD needs the full verification of step 4, and the refresh rules of [auto-merge](AUTO_MERGE.md) do not change.
3. For a candidate examined without opening a PR, record the outcome in `assessments` of the [run manifest](../runs/README.md): event, `blocked_evidence`, `blocked_human` or `correction_needed`, and the blob SHA of the record on main. Later runs read it on main and in the open `agent/runs-C-EXT-*` PR. Never record a positive outcome there, or the details of a case about a person.
4. When in doubt about what changed, review again.
