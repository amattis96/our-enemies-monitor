# Coding rules: techniques, start dates, canonical predicates

Short rules for optional fields. When in doubt, leave the field out: absent means
"not determined", never "none".

## Technique of an event (`techniques[]`)

1. Code the **conduct a cited source describes**, not the category, the theme or
   the presumed author. A technique is never an attribution.
2. `basis: source_stated` when a cited source names the technique or its code;
   `basis: editorial` when the project classified the described conduct.
3. Use only active codes of [manifest.v1.json](manifest.v1.json), with the version
   registered there. No close match is chosen instead: no code, no field.
4. One code per distinct conduct. A reaction (sanction, arrest, closure, report)
   has no technique.
5. `pnpm validate` rejects unknown, deprecated and repeated codes and a version
   other than the registered one.

| What the source says | Coding |
| --- | --- |
| An agency reports phishing messages sent to officials | `mitre_attack` `T1566`, `editorial` |
| The report itself lists T1486 | `mitre_attack` `T1486`, `source_stated` |
| A public site was unreachable because of a denial-of-service attack | `mitre_attack` `T1498`, `editorial` |
| A court describes a person recruited online and paid for one arson | `internal_sabotage` `SAB-003`, `editorial` |
| "A cyber attack", with no method | no field |
| A fire of undetermined origin near a railway | no field: sabotage is not established |
| New sanctions against a hacker group | no field: the event is the measure |

## Start of a relationship (`valid_from`)

1. It is the start **the source states for the link**, at the precision it gives.
   The publication date, the acquisition date and the date of a report never
   replace it.
2. When the source was read again and there is no date, set `valid_from_absence`:
   `not_stated_by_source`, `conflicting_sources`, `source_unavailable`,
   `dated_by_event` (needs a linked event, tested) or `not_applicable`.
3. No date and no reason means **not examined yet**. `/copertura/` counts the
   three cases on public relationships.

## Canonical predicate (`predicate_mapping`)

`predicate` stays the original text. A canonical predicate reads
**subject → object** as a sentence; when the record states it the other way
round, set `inverted: true` and leave the endpoints alone.

| Statement | Canonical reading | Not to be confused with |
| --- | --- | --- |
| Public accusation | accused `ACCUSED_OF` act | the accuser, who is never the subject |
| Formal charge | accused `CHARGED_WITH` act | conviction |
| Conviction | convicted `CONVICTED_OF` act, E1 only | charge, sanction, attribution |
| Attribution, seen from the act | act `ATTRIBUTED_TO` actor | charge, conviction |
| Attribution, seen from the authority | authority `ATTRIBUTED_BY_AUTHORITY` act or actor | the attributed actor |
| Target, topic, issuer, place | act `TARGETED` / `ABOUT` / `ISSUED_BY` / `LOCATED_IN` entity | a role in the act |
| Sanction | act or designated party `SANCTIONED_BY` authority | conviction |

Example: `OFAC SANCTIONING_AUTHORITY TL-0014` reads `TL-0014 SANCTIONED_BY OFAC`,
so `inverted` is true. `pnpm validate` checks the kinds of both endpoints in the
canonical direction, so an authority that charges an actor cannot be stored as
the accused.
