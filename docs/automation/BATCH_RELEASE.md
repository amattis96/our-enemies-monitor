# Batch release by two AI providers

Owner delegation, 29 December 2026 ([DELEGA](https://github.com/amattis96/our-enemies-monitor/blob/agent/programme-2026-12/docs/programme/DELEGA.md)). A second route to `ai_verified`, next to the Task C route, which is unchanged. One provider proposes, a different one verifies. It is an AI verification, never human approval: `reviewed` and `human_approved` stay out of reach.

The code checks form, sources and transition. It cannot check truth, nor that the named verifier really read the sources: that is recorded by the review in the programme state.

## Branches and lists

| Branch | May release | Per PR |
| --- | --- | --- |
| `agent/prog-e1` to `e6` | Events after EXT-034 | 10 |
| `agent/prog-e7`, `e8` | EXT-001 to EXT-034, open since the [person guard](PERSON_GUARD.md). Events that reach a person stay excluded | 10 |
| `agent/prog-e8` | Entities, hypotheses | 25, 10 |
| `agent/prog-i1` to `i8` | `ART-0101` to `ART-0108`, each on its own branch | 1 |
| `agent/prog-a4` | The twelve pilot relationships | 25 |
| `agent/prog-l1` to `l4` | Relationships | 25 |
| `agent/prog-n5` | Events after EXT-034, or relationships | 10 or 25 |

One PR releases one record type and changes no other file. Corrections, new candidates and new sources go first, in a PR of their own. The lists are in `src/pipeline/batch-release.ts`.

## Note

One line, added last to `review.notes`, the only AI note of the record:

```text
AI-Release: lane=A; record=<ID>; proposer=<provider>/<model>; verifier=<provider>/<model>; reviewed_head=<40 lowercase hex>; date=YYYY-MM-DD; primary=<source>; crosscheck=<source>; authority=<E2 only>; risk=ordinary; basis=<at least 30 characters>; limits=<at least 20 characters>
```

- `lane` and `authority` belong to [relationships](RELATIONSHIP_RELEASE.md) only. Omit them elsewhere.
- **Providers:** `anthropic`, `google` or `openai`, lowercase, with the exact model name. Two models of one provider are refused. When a platform does not report its model, the record cannot be released.
- **Sources:** `primary` and `crosscheck` are source IDs. In an article they are `R<n>`, the position in `references`, starting at 1.
- `reviewed_head`: the commit whose text was examined. For events and relationships it belongs to `main`. For an article it is a commit of the PR branch where both language files are complete and the status is `needs_review`.
- No semicolon inside a field.

## Requirements

- **All:** two sources from different publishers, editorial groups and sites, neither a copy of the other. Groups come from the [editorial register](../audit/programme-2026-12/editori/README.md): two outlets of one group count once, and so do an agency and its reprints. An unknown group is not an independent confirmation: it blocks a new event or relationship release, and does not withdraw what is already public. Register the publisher first, in a PR of its own. The record would really be public after the release: every linked record already is.
- **Events:** the [event requirements](EVENT_RELEASE.md): E1 or E2, exact date, evidence note, no known issue, primary URL cited, pending candidate. Only `timeline_status`, `review.status` and the note change. An event linked to a natural person, or naming one of the graph, is refused. Persons unknown to the graph appear in the report as possible names: the verifier decides on each one.
- **EXT-005 to EXT-034:** no human approval is needed since 30 December 2026. The M5 audit still decides which are events: a candidate marked to merge, split, correct or keep as a source is refused.
- **Entities:** added after the baseline, never a natural person, two known and distinct editorial groups. Its public sources are the two of the note.
- **Hypotheses:** they name no person of the graph and cite both sources of the note. A question asserts nothing, so the groups must be distinct only when it is `promoted` or `refuted`. `promoted` also needs the relationship that states the fact. To correct a released entity or hypothesis, return it to `needs_review`.
- **Relationships:** the [relationship requirements](RELATIONSHIP_RELEASE.md), lane A only.
- **Articles:** Italian and English files, text identical to the examined commit. Only `review.status` and the note differ.

`pnpm data:diff` refuses an oversize batch, one provider, a record off the list and any other change. No waiver applies. Contested responsibility, persons unknown to the graph and European relevance cannot be recognized by code: the verifier must stop them.

## Steps

1. **Propose** with the note, naming the provider and model that will verify.
2. **Verify:** the other provider reopens every source, looks for contrary evidence and later developments, and checks that the note names itself. A wrong name means changes requested.
3. **Merge** with the programme command after green `check` and `evidence-diff`. `auto-merge.yml` ignores these branches.
4. **Check** page, export, search and label, which names both providers.

After the release a record is frozen, except for a first complete `machine` English translation in a later PR. To withdraw it use the retraction register.

This route closed on 30 December 2026 with the delegation (job Z1). The code still recognises the branches so that past releases stay verifiable; a new batch needs a new owner decision.
