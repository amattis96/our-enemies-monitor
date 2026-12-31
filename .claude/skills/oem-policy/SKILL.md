---
name: oem-policy
description: Research, write, verify or update a public policy dossier (POL-NNNN) of Our Enemies Monitor. Use when the maintainer commissions an article on a policy, law, budget, subsidy or reform, asks whether a public choice helps or harms Europe, or wants a second instance to verify such a dossier. Never for a scheduled task.
---

# Public policy dossier

A long, exhaustive article that a policy maker could use. It ends with clear verdicts
and costed alternatives. Rules and format: [POLICY_DOSSIERS.md](../../../docs/POLICY_DOSSIERS.md),
which decides when this page is shorter. Sources, people and translation:
[oem-article](../oem-article/SKILL.md).

**Start only on an explicit request of the maintainer.** The topics listed in the
document are examples, not a queue.

## 1. Turn the request into a test

1. Copy the request into `policy.request` with its opinions.
2. Write the neutral question and at least two findings that would disprove the thesis.
3. Split the policy into single measures and give each its goal, taken from the law or
   the official document when there is one.
4. Show the maintainer the question and the measures before a long research.

## 2. Research

- **Order:** official statistics and legal texts, evaluations by courts of auditors and
  independent fiscal bodies, peer-reviewed studies and systematic reviews, then think
  tanks and industry, with who funds them.
- **For every key figure:** definition, year, unit, denominator, source. Two sources
  that quote the same dataset count as one.
- **Cause, not coincidence.** What would have happened without the measure? Compare with
  similar countries, before and after, and name the other causes.
- **Search the opposite** with the words its supporters use. Report the best version of it.
- **Case studies:** at least one success and one failure, and why they may not transfer.
- **Who gains abroad:** look for dependencies already in OEM (`data/`), and link existing
  public records only.

## 3. Write

Use as many words as the evidence needs: no filler, no fixed length. A useful order:

1. The answer in short · 2. How it works today, with numbers · 3. What it achieved
· 4. What it cost and who paid · 5. Case studies · 6. The strongest defence of the
policy · 7. Alternatives, with costs and losers · 8. What to do first · 9. Limits

- **Say it as it is.** If the evidence is clear, write "it is a harm", not "it might
  raise some questions". If it is not clear, write that with the same frankness.
- Attack choices, not people or voters. No irony, no slogans.
- Tell apart in the text: a **fact**, an **estimate** (with its range) and a **value
  choice** (which goal matters more).
- Explain each technical term once. Short sentences.
- **Figures:** one message each, said in the title. Choose a table for exact values, `bar`
  to compare, `line` for time, `area` for parts of a total over time, `flow` for money or steps,
  `numbers` for the two to four figures to remember.
  Never two different units in one chart.
- **Rhythm:** a figure, a table or a quotation every few paragraphs, never two charts with the
  same message. One quotation (`>`) for each main section at most.
- The summary stays within 40 words and states the main verdict.

## 4. Verify, in another run

The verifier has not written the text and starts from the question, not from the
conclusions. Its job is to break the dossier.

1. Reopen every source of a verdict and of a figure. Compare number, unit, year, definition.
2. Recalculate every percentage, total and comparison.
3. Search for one strong study against each `proven_*` verdict.
4. Try the dossier's own test on its alternatives.
5. Check motives, causes and named people against the rules.
6. Compare the two languages, then list what could not be checked.

Send all findings once. If the author disagrees, the text shows the disagreement or the
verdict goes down one step. Then follow
[Verification and release](../../../docs/POLICY_DOSSIERS.md#verification-and-release).
Write only names of models that really ran.

## 5. Check

```bash
pnpm articles:hash POL-0001 --write   # both hashes; also prints the fingerprint
pnpm validate:articles                # format, figures, verdict requirements, verification
pnpm covers --read "title" "introduction"
pnpm build && pnpm check:links && pnpm check:seo
```

Look at the page at 402 px and 1280 px, in both languages and themes. Open the PR from
`policy/POL-NNNN`, list verdicts, sources and verification, and leave the merge to the maintainer.

## Improve this page

After each dossier, note what slowed the work or let an error through, and propose the
change to this skill in its own PR.
