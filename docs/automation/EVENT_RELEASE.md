# Incremental event verification

AI release is separate from ingestion. Only Task C may propose a release in a later execution after an independent source review of a merged candidate. Never during acquisition or ingestion. Keep human decisions distinct. The single GitHub account is not proof of reviewer identity.

1. Read the immutable archived proposal, the candidate and **all** cited records at one main commit. Check the original primary document, external corroboration and counterevidence, dates and procedural status. Record a claim-by-claim assessment, URLs, unresolved uncertainty and alternative interpretations in the PR. Different hosts alone do not prove independence.
2. Exclude EXT-001 through EXT-034, including the protected Fonte_09 decisions. Preserve the AI notice in the timeline and event page. Restrict to ordinary, precisely dated incremental EXT events with no known issue, original provenance, or suspended dependency. Require E1 or E2. E2 remains institutional attribution. No named-person claim, contested responsibility, sensitive personal data, unverified attribution, new relationship, hypothesis, or case requiring human judgment may use this route. Stop with BLOCKED_HUMAN or BLOCKED_EVIDENCE if uncertain. No changing an evidence level to qualify.
3. Reconcile all PR states for `agent/publish-EXT-NNN`. Change exactly one existing file `data/events/EXT-NNN.json`. Switch pending_integration to integrated and needs_review to ai_verified, append exactly one English note as below. Preserve every other field, including earlier notes and translation state. Use actual IDs and the SHA of the reviewed main commit.
   
   `AI-Event: Task C; reviewed_head=<40 lowercase hex>; date=YYYY-MM-DD; primary=WEB-EXT-NNN; crosscheck=WEB-EXT-NNN; risk=ordinary; basis=<at least 30 characters>; limits=<at least 20 characters>`

4. In a separate C run review the proposed release again against current main and the primary evidence before any READY_FOR_D. Verify both required jobs on the exact head. No manual merge. The ordinary main-side path gate accepts only a matching single modified event. The evidence diff checks ancestry, identical prior blob, exact transition and rejects substantive changes even under relaxed mode. Existing AI-released events are frozen in that diff. Use the suspension register for retractions.
5. Check Pages after deployment. An event must be visible in timeline, export and detail package. Verify the disclaimer and original evidence level. Pending items must stay absent. Other records keep their own gates. Source metadata cited by public events follows the existing M5 rule.

The status is event-only in the canonical schemas. Validation checks structure, dates, source links, distinct publishers and hosts, not truth or personal sensitivity. The Task C review and independent subsequent run are mandatory. This PR does not promote any live candidate.

C-EXT uses FIFO for eligible candidates by import date. Re-verification occurs in a separate execution of the same automation and may use the same model. This is temporal separation only. It does not establish a second independent reviewer or human approval.
