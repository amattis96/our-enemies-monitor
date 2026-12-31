---
name: oem-event-review
description: Check an event of Our Enemies Monitor against its sources and decide whether it can be released. Use when someone asks to verify an EXT candidate, review an agent/publish-EXT PR, settle two sources that disagree, or explain why an event is not public.
---

# Checking an event

The question is never "is it plausible?" but "do the cited sources state exactly
this?". The binding rules are in the
[event protocol](../../../docs/automation/EVENT_RELEASE.md). Read it first: where this
page is shorter, the protocol decides.

## 1. Can it be released at all?

Stop at the first "no" and write which one.

- Added after EXT-034, `needs_review`, exact date, no known issue or suspension.
- Level E1 or E2. Never change the level to qualify.
- No statement about a named person, contested responsibility, new relationship
  or hypothesis.
- A primary source and a second one from another publisher, editorial group and
  site. Two outlets of one group, or an agency and its reprints, count once.

## 2. Read the evidence

Open the archived proposal, the candidate and **every** cited source, at one commit
of `main`. A search result or a summary is not the source. If a page does not open,
say so: it is not verified.

| Claim | Compare |
| --- | --- |
| What happened | Same act, and same scope |
| When | Date of the fact, not of the publication |
| Who says it | The named authority, in its own words |
| Who did it | Only what is attributed, with "according to" |
| Outcome and numbers | Same figure, unit and legal status |

Then look for contrary evidence and later news: denials, corrections, rulings.
Write one line for each claim with the address and the passage.

## 3. When sources disagree

| The difference concerns | Do |
| --- | --- |
| A detail the event does not need | Follow [secondary discrepancies](../../../docs/automation/EVENT_RELEASE.md#secondary-discrepancies): remove the detail in a separate correction PR and record both versions |
| Fact, date, actor, responsibility, outcome or an important number | Block with `BLOCKED_EVIDENCE` |

Never pick the more convenient version, and never hide what clears someone.

## 4. Propose, then verify in another run

- **Proposal:** one `agent/publish-EXT-NNN` PR that changes one file: the two
  statuses and one note, in the format of the protocol. No other field.
- **Verification:** a later, separate run starts again from the sources, without
  trusting the first assessment. Two runs of one model are two passes, not two
  independent reviewers: do not claim more.
- **Real names only.** If you do not know which model ran, stop.

```bash
pnpm validate     # record and note
pnpm data:diff    # refuses anything but the exact transition
```

## 5. Say what you found

Outcome first, then the claims checked, what you could not open, contrary evidence and
limits. Verdict format: [ROLES.md](../../../docs/automation/ROLES.md#c-review-and-fix).
A released event stays frozen. After the deploy, check that it appears in the timeline
with its level and AI label.
