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
3. Split the policy into single measures. The goal of each comes from the law or the
   official document, with its source. Measures with the same effect also get one total for the
   whole family.
4. Fill in the [coverage map](../../../docs/POLICY_DOSSIERS.md#coverage-map).
5. Show the maintainer question, measures, map and **who researches**, and wait for the answer
   before a long research. If more AIs take part, they work now, not on the finished text.

## 2. Research

- **Order:** official statistics and legal texts, evaluations by courts of auditors and
  independent fiscal bodies, peer-reviewed studies and systematic reviews, then think
  tanks and industry, with who funds them.
  [Starting points](../../../docs/POLICY_DOSSIERS.md#sources-starting-points-not-blinkers)
  are ideas, not a closed list: go beyond them.
- **Empty the documents already open** before looking for new ones: whole report, appendices and
  sister chapters, with the words of the map.
- **Fill in the [evidence register](../../../docs/POLICY_DOSSIERS.md#evidence-register) while
  the page is open:** what the figure counts, its year, the passage, and what the same document
  says against the claim. Two sources that quote the same dataset count as one.
- **A figure enters only if it carries a verdict, a total or an objection.** Fewer claims, each
  one solid, convince more and are checked sooner. Nothing that changes the answer is left out.
- **Cause, not coincidence.** What would have happened without the measure? Compare with
  similar countries, before and after, and name the other causes.
- **Search both directions with equal effort:** the best evidence that the effect is larger than
  the draft says, and the best that it is smaller, each with the words its supporters use.
- **A choice, a cost or a loser without a figure is an open search,** not a sentence to publish.
- **Before proposing a measure,** read what the courts said of similar ones, for and against.
- **Case studies:** at least one success and one failure, and why they may not transfer.
- **Who gains abroad:** look for dependencies already in OEM (`data/`), and link existing
  public records only.
- **Discard nothing in silence:** what stays out goes in the
  [leads](../../../docs/POLICY_DOSSIERS.md#leads-and-pages-only-one-model-can-open) with the
  reason. A page one model read and another cannot open is `blocked`, not false: attach it.
- **Before writing,** go through the
  [mistakes already made](../../../docs/POLICY_DOSSIERS.md#mistakes-already-made), then hand
  map, register and leads to the verifier for its check of the rows and the
  [gap reading](../../../docs/POLICY_DOSSIERS.md#close-the-research-before-the-text). **No text
  before this step.** A gap or an error found now costs one row. Then the research is closed.

## 3. Write

Use as many words as the evidence needs, on
[two reading levels](../../../docs/POLICY_DOSSIERS.md#two-reading-levels): about ten open
minutes for a decision maker, the rest under `####` headings. A useful order:

1. The answer in short · 2. How it works today, with numbers · 3. What it achieved
· 4. What it cost and who paid · 5. Case studies · 6. The strongest defence of the
policy · 7. Alternatives, with costs and losers · 8. What to do first · 9. Limits

- **Say it as it is.** If the evidence is clear, write "it is a harm", not "it might
  raise some questions". If it is not clear, write that with the same frankness.
- Attack choices, not people or voters. No irony, no slogans.
- **Judge effects one by one** when they differ, and choose between `mixed` and
  `not_demonstrable` by the evidence, not by caution.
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

## 4. Self-check

```bash
pnpm articles:hash POL-0001 --write   # both hashes; also prints the fingerprint
pnpm validate:articles                # format, figures, verdict requirements, verification
pnpm policy:check POL-0001 --ledger <register.yaml>  # figures without a row, sums, languages, absolute claims
pnpm covers --read "title" "introduction"  # the subject must be the topic, not `threads` or `money`
pnpm build && pnpm check:links && pnpm check:seo
```

Settle every line of `policy:check`, then read the short answer, the cards and the totals once
against the register, asking of each sentence: **does the page say this, or do I?**
Look at the [preview of the draft](../../../docs/POLICY_DOSSIERS.md#preview-of-a-draft) at
402 px and 1280 px, in both languages and themes. Open the PR from `policy/POL-NNNN` with
verdicts and the compact register.

## 5. Verify, in another run

Follow [the steps, what blocks and what happens when the recheck
fails](../../../docs/POLICY_DOSSIERS.md#verification-and-release): **one full check, one recheck
of what changed**. What is missing was settled on the register, before the text: here the
verifier starts from the question and tries to break the dossier:

1. Reopen the sources, those marked `summary` first. Compare number, unit, year and scope, read
   the pages around them, and fill in `check` for every row.
2. Search for one strong study against each `proven_*` verdict. Say also when a verdict is weaker
   than its evidence.
3. Try the dossier's own test on its alternatives, and redo its totals.
4. Check motives, causes and named people against the rules.
5. Read the two languages side by side, then list what could not be checked.

It sends **one complete list** with page and passage, and describes the problem, not the new
sentence. **The author answers from the page, not from the list:** reviewers are wrong too. Then
`pnpm policy:check POL-0001 --since <commit checked>` prints the perimeter of the recheck. If the
author disagrees, the text shows the disagreement or the verdict goes down one step.

Write only names of models that really ran, and list [who wrote
what](../../../docs/POLICY_DOSSIERS.md#who-wrote-what). After the signature run the full checks
and the delivery proof of CI (`python3 ops/proof.py "$(git rev-parse HEAD)"` after the build).
The merge stays with the maintainer, or with an agent on the maintainer's explicit request.
Hand the maintainer the final register and the leads.

## 6. Update a published dossier

Weigh the new evidence as rows first. It opens an
[update](../../../docs/POLICY_DOSSIERS.md#update-of-a-published-dossier) only if it proves a
statement false or changes a verdict, the main answer, a total or a proposal. Otherwise it waits
in the leads for the `recheck` date. Check the new rows before the text, and only the part that
changes. [Where to spend effort](../../../docs/POLICY_DOSSIERS.md#where-to-spend-effort) says how
to keep every phase small.

## Improve this page

After each dossier, note what slowed the work or let an error through, and propose the
change to this skill in its own PR.
