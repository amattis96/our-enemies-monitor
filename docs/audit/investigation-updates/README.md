# Investigation updates

Dated reviews of the open hypotheses, one file per review (`RI-NNNN.json`). Model and checks: `src/editorial/investigation-updates.ts`. They never change the hypothesis: its question, limit and evidence needed keep the original wording.

## A review holds

- the day the sources were read, and a summary of what is known on that day;
- new evidence and counterevidence, each statement with its sources and events;
- what remains to be proven;
- who proposed it and, once verified, who verified it.

Write it from the sources, never from `review.notes`. Name no person and no record ID in the texts. There is no outcome label such as "strengthened": the project has no method that defines one, so the text says it in words.

## When it is public

Today never: `INVESTIGATION_UPDATES_OPEN` is `false`, because no release route has been decided. Opening it is a decision of the maintainer. Before opening it, look at a hypothesis page with a review: no test renders the section while the route is closed.

Once open, a review is public only when all of this holds:

1. It is `verified` by a provider other than the one that proposed it, and `content_hash` still matches its content.
2. Its hypothesis and every event it cites are public.
3. Every source it cites exists and is valid. Citing it makes its metadata public.
4. It names no person, is not dated in the future and is not suspended by the retraction register.

A review is shown whole or not at all, because dropping one statement could drop the contrary evidence.
