# Person guard

Owner delegation, 29 December 2026. It decides whether a statement on a natural person can be public, with which notice, and whether the profile may be indexed. The rule takes no input about name, country or party.

The code checks that the recorded facts are complete and consistent. It cannot check that they are true: comparing the status with the act is the work of the second verification.

## Where it runs

| File | Role |
| --- | --- |
| `src/persons/guard.ts` | Decides one statement (`decidePersonClaim`). Pure |
| `src/persons/gate.ts` | Applies it to a relationship. The worst statement decides |
| `src/site/publication.ts` | The only place that withholds. Site, exports, feeds, search and MCP read its result |
| `src/site/person-notices.ts` | The only wording of the notices, in both languages |

The facts are in `person_claims` of the relationship, one entry per person.

## Outcomes

| Outcome | When | Effect |
| --- | --- | --- |
| `publish` | All requirements met | Public |
| `publish_notice` | Check overdue, or objection without documents | Public with a notice |
| `suspend` | Documented objection, or open status not checked for two periods | Withheld: `person_check_suspended` |
| `hold` | A requirement is missing | Withheld: `person_check_incomplete` |
| `pending` | Original record without `person_claims` | Visible with "check in progress", `noindex` |

- A record that is not original and has no `person_claims` for each of its persons is held.
- **Two providers:** `proposer` and `verifier` are compared as providers of the closed list in `src/model/release-note.ts`. Two models of one provider count as one. An unknown name does not count.
- **Two origins** are required for a conduct described by inquiries. A victim or target is blamed for nothing: one named origin is enough.
- **Links deduced from the graph** fail `pnpm validate`. If one still arrives, it is removed before anything is counted.

## Withheld person

When the guard blocks every relationship of a person:

- the person has no page, and appears in no export, search, feed or MCP answer;
- events, relationships, hypotheses and articles that name the person are withheld (`names_withheld_person`). An event tied to the blocked statement is matched on the surname too;
- a source title or a commit subject that names the person is replaced by a neutral text;
- `withheld.json` does not list the ID, which is made from the name. `index.json` gives only the number (`withheld_unlisted_persons`).

`pnpm check:seo` searches the built site for these names, search index included. `pnpm check:links` searches the IDs. Neither prints a name.

## Checks by date

| Status | Every | If overdue |
| --- | --- | --- |
| Investigation, charge | 14 days | Notice, suspension after 14 more |
| Non-final conviction | 30 days | Notice, suspension after 30 more |
| Designation in force | 30 days | Notice |
| Office, ownership, attribution | 90 days | Notice |
| Designation lifted | 180 days | Notice |
| Final conviction, acquittal, dismissal, time bar | 365 days | Notice |

The day is the UTC day of the build. The same commit built later can withhold more. `OEM_PUBLICATION_DAY=YYYY-MM-DD` reproduces an earlier build. [`auto-merge.yml`](AUTO_MERGE.md#daily-rebuild) rebuilds the site when the last CI run on `main` is older than 20 hours. The MCP server evaluates the day again without a restart.

The queue by due date, without names, is on `/stato/` and in `pnpm audit:publication` (`person_checks`).

## Indexing

A profile is `noindex` and out of the sitemap unless every public statement on the person is checked and indexable. Investigations, charges, non-final convictions, acquittals, dismissals, time bars and lifted designations are not indexable.

## Notices

They stand beside the statement on pages, boards, traces, Markdown, CSV, JSON, STIX and MCP (`person_status`). A favourable outcome has the same place and size as an accusation. A victim or target is never counted among the roles.

## Out of this repository

Leads and objections on persons, with their documents, never enter this repository, its PRs or the programme state. Only the outcome does: `objection: received` or `documented`, without details.

## Limits

- `noindex` covers HTML pages. GitHub Pages cannot send it for `.md`, `.json` or image copies.
- Names are matched as written, without accents or case. A nickname or a transliteration that is not an alias is not found.
- Canonical data stay public in Git: this is a publication rule, not confidentiality.
- A new accused or non-finally convicted person stays withheld until the owner has the legal opinion. [Lane B](RELATIONSHIP_RELEASE.md) is closed.
