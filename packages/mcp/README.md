# `@our-enemies-monitor/mcp`

Read-only Model Context Protocol (MCP) server over the Our Enemies Monitor public query library (`src/query/`).

## Design Principles

- **Public projection only**: All queries run through `publicationReport` + `buildReadModel` + `suspendedRecordIds()` (PK-07). Withheld, suspended and restricted person records are never exposed, nor are PK-05 private `acquired`/`verified` modes.
- **Zero duplicated query logic**: Every MCP tool validates inputs with Zod and delegates directly to `QueryEngine` in `src/query/index.ts`.
- **Same IDs everywhere**: `test/programme-mcp.test.ts` asks the same questions to the site projections, the export files and MCP, and compares the IDs. Open questions come from the Laboratory projection.
- **Withheld means unknown**: an ID that is not published gets the same answer as one that does not exist. The totals of an answer count public records only. `get_coverage` repeats the withheld counts already in `index.json`.
- **Every answer** has `snapshot` (commit and date of the data, as in `index.json`), `evaluated_on` (day of the person checks), `canonical_ids`, `sources`, `caveats`, `staleness` and `verification` (editorial status of each record, with the site's labels). `sources` is empty for methodology and coverage. After 24 hours from the commit `staleness.stale` is `true`: update the checkout and restart.
- **Persons**: a statement on a natural person adds a `person_status` caveat with the same notice as the site. Its checks expire by day, and the server evaluates them again when the day changes.
- **Editorial status**: every relationship carries `review_status`. An event or relationship published after AI verification alone also adds an `ai_verified` caveat with the same label as the site.
- **Complexity limits**: Pagination limits (`limit <= 100`, `offset <= 10000`), query length limits (`<= 200`), and graph path limits (`max_steps <= 6`, `max_paths <= 10`, `max_visited_nodes <= 500`) are enforced.

## Tools

- `search_records` — Search public records with domain, relation class/group, period, evidence level, theme, and place filters. Words match in any order and without accents. If no record has them all, the closest ones come back with a `partial_match` caveat.
- `get_entity` — Retrieve a public entity with unrestricted relationships and hypotheses.
- `get_event` — Retrieve a public event with citing relationships.
- `get_case` — Retrieve a published editorial case and its claims. Cases still to be reviewed are not published, so today none is returned.
- `get_relations` — Query unrestricted public relationships.
- `get_evidence` — Progressive evidence retrieval (`summary`, `standard`, `full`).
- `find_paths` — Documented relationship paths with sources, B15 caveat interruptions, step limits, and optional PK-11 path grammar.
- `get_timeline` — Chronological timeline with site-parity filters.
- `get_changes` — Public Git change history.
- `get_methodology` — E1–E5 evidence levels, B15 rules, and glossary.
- `get_open_questions` — Extension tool for public E5 hypotheses and discovery queue questions.
- `get_coverage` — Extension tool for public corpus coverage counts.
- `get_counterevidence` — What the public records state against a record or to limit it: denials, limiting caveats, forbidden inferences, known issues, open limits. An empty list does not mean that none exists.
- `compare_dates` — Records added or edited in the archive between two days (`archive`), or events that began between them (`event_dates`). Relationships have no dates in the data, so they are compared only by archive.

## Running

```bash
node packages/mcp/src/server.ts   # stdio
node packages/mcp/src/http.ts     # HTTP on http://127.0.0.1:8787/mcp
```

## HTTP

**The server is not published, and publishing it is an owner decision.** `src/http.ts` is the Streamable HTTP transport in its smallest form: one JSON answer per `POST /mcp`, without sessions or event streams. It supports protocol versions `2025-06-18` and `2024-11-05`.

| Variable | Default | Use |
| --- | --- | --- |
| `OEM_MCP_PORT` | `8787` | Port on the loopback interface |
| `OEM_MCP_ORIGINS` | empty | Origins of browser clients, separated by commas. Others get 403 |
| `OEM_PUBLICATION_DAY` | today (UTC) | Only to reproduce an earlier answer |

```bash
curl -s http://127.0.0.1:8787/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_coverage","arguments":{}}}'
```

It listens on `127.0.0.1` only and has no TLS, authentication or rate limit. To expose it:

1. Put a reverse proxy with TLS in front of it, forwarding only `/mcp`. Keep the process on the loopback interface.
2. Limit requests per address in the proxy. `find_paths` is the most expensive tool.
3. Run it as a user without write access to the checkout. The process needs `git`, `data/` and the history of `main`.
4. Follow `main` and restart after each update: the engine reads the data when it starts and once a day. A withdrawal reaches clients only then.
5. Do not log request bodies: a query may name a person.
6. Before opening it, run `pnpm vitest run test/programme-mcp.test.ts` on the deployed commit.

