# Discovery queue (PK-09, PK-10)

The authoritative discovery queue lives in this public repository (owner
decision D1, 26 November 2026). Storing an item here is **not** publishing
it: the portal's Laboratory shows only items with `visibility: "publishable"`,
through `projectPublicQueue` and its own moderation rules. Items are
candidates and questions, never facts.

## Layout

```text
docs/discovery/
  meta.json                     { schema_version, updated_at }
  queue/<item id>.json          one file per item (QueueItemSchema)
  negative/<sha256(dedup_key)>.json   permanent negative-verification memory
  samples/<name>.json           results of shadow generators to be evaluated; not queue items
```

## Integrity guarantees (`src/discovery/queue/`)

- **Deduplication**: `dedup_key` against existing items and the permanent
  negative memory; a refuted or insufficient lead is not re-proposed without
  material novelty.
- **Concurrency**: the state machine checks `revision` and `lease_generation`
  on lease, start and finalize; the store (`store.ts`) rewrites a file only if
  it still holds the revision the run started from, otherwise it refuses.
- **Late outputs**: a result from an expired or superseded lease never
  overwrites the authoritative outcome; it is kept in `late_outputs`.
- **No deletion**: items and negative records are never deleted.
- **Separate fields**: `status`, `disposition` and `epistemic_outcome`
  (`confirmed`, `contradicted`, `insufficient_evidence`, `undeterminable`).
- **Validation**: `pnpm validate:discovery` (part of `pnpm check`).

## Commands

```bash
pnpm discovery:shadow                      # read-only generator run, counts only
pnpm discovery:shadow --sample <file>      # also writes up to 20 results per structural method; then pnpm lint:fix
pnpm discovery:queue list
pnpm discovery:queue enqueue --run <run_id>
pnpm discovery:queue lease <id> --run <run_id> [--seconds 7200]
pnpm discovery:queue start <id> --run <run_id>
pnpm discovery:queue finalize <id> --run <run_id> --status in_review|closed|failed_technical \
  [--disposition ...] [--outcome ...] [--refs ID,ID] [--reason text]
```

`enqueue` adds only candidates of generators whose activation is not
`shadow` or `disabled`. **Today every generator is `shadow`**, so the stored
queue stays empty: Task E works read-only and reports its outcomes in its Run
Manifest. Promoting a generator out of `shadow` is a recorded owner decision
after the ex-ante/ex-post gate (plan §5.13).

## Structural methods

Four `shadow` generators (`src/discovery/generators/structural.ts`, on the pure
functions of `src/discovery/structural.ts`) read the public projection and
return questions, best first:

| Generator | Result | What it does not show |
| --- | --- | --- |
| `critical_bridges` | Direct relationships and entities whose removal splits the graph, to recheck first | The importance of anybody: a bridge may only reflect missing records |
| `concept_recurrence` | At least 3 events with the same specific entity and theme | Authorship: the entity may be a target or a source |
| `event_hypergraph` | Pairs of events with a specific entity in common, weighted with Adamic-Adar | Coordination |
| `verification_queue` | 20 unreviewed events: 3 places in 4 for coverage, 1 in order of arrival | Gravity of the event or doubts about it |

- `evidences` lists the records each question comes from.
- States and institutions are not specific entities. They only add their small weight to a pair of events.
- Events that concern a natural person are not read, and a relationship of a person is never a result. Persons stay in the graph of `critical_bridges`, so that a link through them is not mistaken for a gap.
- Techniques are supported (`techniquesOf`) but no event records one yet.
- The Laboratory shows the methods and their totals only.

## Samples

`samples/structural-v1.json` holds up to 20 results per method, each with
`evaluation: null`. A reviewer of a different provider sets it to `useful` or
`not_useful`. The useful share is what the promotion gate needs. A
sample is not a queue: nothing in it is enqueued, and the Laboratory does not
show it.

## Authorized persistence path

Changes reach `main` only on `agent/discovery-<YYYYMMDD>[-suffix]` branches
that add or modify files under `docs/discovery/` (never delete, never touch
`data/`), through a non-draft PR reviewed by Task C and merged by
`auto-merge.yml` after `READY_FOR_D`.
