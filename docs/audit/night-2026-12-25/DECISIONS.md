# Decisions on the audit proposals, 25 December 2026

The owner delegated the evaluation of the proposals to the AI agent that wrote
the audit. Every decision below is an AI assessment, not a human review: no
record was marked `reviewed`, and nothing here publishes a candidate.

## Links (`phase2-links/proposals.json`)

40 relationships had been proposed.

- **21 selected**: they cite a primary or institutional document, reopened on
  25 December 2026. They are proposed in a separate pull request as
  `needs_review` candidates, because classifying their caveats changes the
  inference registry, which needs an explicit owner decision.
- **13 not added**: the only source reached is press (EXT-022, EXT-026,
  EXT-029, EXT-031, EXT-032, EXT-034, EXT-038, EXT-043, EXT-046). New
  relationships need a primary URL; a press article must not be passed off as
  one.
- **5 not added**: the EXT-036 negotiating format. Italy belongs to it but has
  no entity, so listing the others would misstate its composition.
- **1 not added**: EXT-037 and Starshield. The page refused access when it was
  reopened.
- The proposed event links have no field in the data model. The four hypothesis
  links would change imported hypotheses, which withholds them from the site.
  Neither was applied.

## Identity (`phase2-links/identity.json`)

External identifiers added to 115 entities: Wikidata item, official website
and, where present, LEI. Labels were compared with the Wikidata API and LEI
holders with the GLEIF API.

Left out: every person; ships classified as companies (EAGLES, NEWNEW, YIPENG);
records that name more than one thing or a concept (IRIS2, VIASAT, WAGNER,
APT31, HORMUZ, REPOWER, RUMIC, VIGINUM); QHOLD, whose Wikidata item has no
description. Acronyms and original-language names do not fit the four alias
kinds of the schema, and `country` is reserved for states.

## Corrections and translations

- The 43 events and 16 relationships corrected on 25 December were read again
  in Italian and English. Of the 49 sources behind them, 48 were opened again:
  the passages searched for agree with the corrections. This was a targeted
  check, not a full reading. WEB-EXT-153 (TL-0102) refused the request
  (HTTP 429). No further error was found.
- Numbers and negations were compared automatically in 1,796 Italian and
  English text pairs. The 49 differences were read one by one: none is an
  error. This does not check the meaning of the other texts.
- **G-0415 stays withheld.** The UK statement does not attribute the Electoral
  Commission intrusion to APT31.

## Predicates, ideas and drafts

- The 43 mappable predicates were not applied: in the simulated sample, 12 new
  candidates out of 20 were misleading and 4 useful.
- `DRAFT-01` goes to Task C as an article proposal.
- `DRAFT-02` is on hold: two of its documents came from a folder closed to
  automated clients.
- `DRAFT-03` is on hold: it names an agency on the basis of press reports only.
- The twelve article ideas remain ideas.
