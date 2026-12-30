# AI release of a relationship

Owner decision, 29 December 2026. A relationship can be published as `ai_verified`, an AI verification that is never human approval. The code checks form, sources and transition. It cannot check truth: that stays with the two executions that read the sources.

| Lane | Relationships | State |
| --- | --- | --- |
| A | Between states, institutions, organizations, companies and assets | Open |
| B | Reaching a natural person in any way | Closed: refused everywhere. It needs a legal opinion and the owner's confirmation |
| C | Deduced from the graph or by an algorithm | Never public. An internal lead that starts a search for a source |

No candidate is picked by hand. The same rules apply to every country and actor, and every refusal records its reason.

## Requirements

All are checked by `src/pipeline/relationship-release.ts`. One missing requirement withholds the relationship from site, exports and MCP.

1. **Evidence:** E1 or E2 with its matching `evidence_status`. E3, E4 and a pair that is an open hypothesis are excluded.
2. **Primary source:** `primary_url` is an HTTPS address of the cited primary source.
3. **Second source:** cited too, from another publisher and another site. The same `editorial_group`, a copy (`derived_from`) and "X via Y" count as one source. So do two publishers of one group in the [editorial register](../audit/programme-2026-12/editori/README.md). An unknown group blocks a new release.
4. **Date:** `valid_from` is present and not later than the verification.
5. **Caveat:** present. For E2 it names the attributing authority with the same words as the note.
6. **Origin:** a candidate added after the baseline (`provenance` empty). Imported and reviewed records keep their own route.
7. **Links:** both ends and every linked event already public, without known issues or suspensions.
8. **No person:** see below.
9. **Not deduced (lane C):** refused when both sources only document the steps of a path of two relationships between the same ends. The rule can also stop a direct link that one act really states: then cite a source specific to that link.

## Persons

The [person guard](PERSON_GUARD.md) governs the statements already in the corpus. It does not open lane B. Until that opens, a relationship is refused when one of these is true:

- an end is a person, belongs to the `persons` domain or has a name or alias that reads as a personal name under another kind;
- an end or a linked event is connected to a person by any relationship, even a withheld one;
- the caveat, the notes or the title of a linked event name a person of the graph;
- it carries `person_claims`, or its note says `lane=B`.

A kind and name that match the original baseline row are trusted. Doubt counts as a person, so some organizations are stopped too: today HAYI and SHAHIDKAVEH. A single name, a nickname or a person absent from the graph cannot be recognized by code (`src/persons/signals.ts`). The verifier must stop them.

## Note

One line, added last to `review.notes`. It is the [note shared by all AI releases](BATCH_RELEASE.md#note):

```text
AI-Release: lane=A; record=G-NNNN; proposer=<provider>/<model>; verifier=<provider>/<model>; reviewed_head=<40 lowercase hex>; date=YYYY-MM-DD; primary=<source ID>; crosscheck=<source ID>; authority=<E2 only>; risk=ordinary; basis=<at least 30 characters>; limits=<at least 20 characters>
```

- Omit `authority=...; ` for E1.
- **Providers:** `anthropic`, `google` or `openai`, lowercase, with the exact model name. Proposer and verifier must be different providers. Two models of one provider are refused. A new provider needs a control-plane PR.
- **Real names only:** when a platform does not report its model, the relationship cannot be released.
- `reviewed_head` is the main commit whose record the proposer read.
- No semicolon inside a field.

## Steps

1. **Propose:** on `agent/publish-G-NNNN`, or up to 25 records on a [batch branch](BATCH_RELEASE.md), change only `data/relationships/G-NNNN.json`: `needs_review` becomes `ai_verified` and the note is added. A missing second source or a wrong text needs its own earlier PR.
2. **Verify:** the second provider, in a separate execution, reopens both sources and looks for contrary evidence. Contested responsibility is not ordinary risk: stop.
3. **Merge:** `auto-merge.yml` takes it under the [usual conditions](AUTO_MERGE.md), Task C handoff included.
4. **Check** the label on the entity page, in the export and through MCP.

`pnpm data:diff` refuses any other branch, file, field or starting status, a record that changed after `reviewed_head`, and a release that would stay withheld. No waiver applies.

## After the release

- The record is frozen, except for a first complete `machine` English translation. To withdraw it use the retraction register.
- If a later change removes a requirement, the gate withholds the relationship at once. `pnpm validate` fails when the record or its sources caused it. It only warns when another record did (a person linked to the same event, a known issue, a hypothesis, a step of the same path), so that record can still enter.
- An unreviewed forbidden inference on the same pair is an error here, not a warning.
- Entities and hypotheses have [their own release](BATCH_RELEASE.md#requirements).
