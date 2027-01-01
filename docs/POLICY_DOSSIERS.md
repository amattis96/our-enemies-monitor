# Public policy dossiers

Owner decision, 31 December 2026. Europe is also harmed by its own choices. A
dossier judges a policy with the method of the investigations and reaches a clear
answer: this measure harms, this one helps, this alternative costs less.
Public version of the method: `/metodo/politiche/`. Practical guide:
[oem-policy skill](../.claude/skills/oem-policy/SKILL.md).

## What makes it different

| | Investigation | Policy dossier |
| --- | --- | --- |
| ID | `ART-NNNN` | `POL-NNNN` |
| Starts | Task B, on its own | The maintainer asks for one topic |
| Answers | What happened and who says so | Does the measure reach its goal, at what cost, and what works better |
| Branch | `research/*`, `agent/publish-ART-*` | `policy/POL-NNNN` only |
| Second reading | Task C | A separate AI run chosen by the maintainer each time |
| Merge | `auto-merge.yml` | The maintainer, or an agent on the maintainer's explicit request |
| After release | Frozen | Can be updated, with a new date and a new verification |

No scheduled task may write, review, change or merge a dossier. Their file
patterns do not match `POL-`, and `pnpm data:diff` refuses a dossier on any other branch.

## Rules

1. **The request is a mandate, not a finding.** It is published as given, opinions
   included. The research may prove it wrong, and then the dossier says so.
2. **A question that can fail.** Write the neutral question and what would disprove
   the thesis before searching.
3. **One verdict per measure, against a stated goal.** Never one for a whole policy.
   The goal comes from the law or the official document, cited in `goal_source`. If no
   document states it, the goal says who formulated it. A reviewer may correct a goal that
   misquotes its source, never change it to make a verdict easier.
4. **Plain words when the evidence is plain.** "Proven harm" may go in the title.
   Do not hide a clear result behind balance, and do not invent balance.
5. **`proven_harm` and `proven_benefit` must be earned:** two references of
   independent publishers, a compared alternative, an answer to the strongest
   objection. Validation checks the first two. Otherwise use `likely_*`.
6. **Motive is a separate claim.** "Ideological", "lobby" or "vote-buying" need acts,
   statements or documents. A bad outcome proves harm, not intent.
7. **A small share is not an argument alone.** Compare cost per unit of effect, and
   apply the same test to the alternative.
8. **Alternatives have a price:** cost, funding, who loses, how long, what can fail.
9. **Policies, not people.** Name decision-makers only for public acts. Never create
   entities or relationships from a dossier.
10. **Who gains abroad** (`foreign_gain`) needs a source. A gain does not prove influence.
11. **Effects are judged apart:** public accounts, wages and work, the group in question,
    fairness. A cost for the budget does not by itself prove harm to people. Use `effects`
    when they point in different directions.
12. **`mixed` is not "we do not know".** `mixed` needs evidence of a good effect *and* of a
    bad one: a bonus that studies show raising hiring in one region and only bringing it
    forward in another. `not_demonstrable` means the evidence is missing: nobody has
    measured how many jobs on a list of heavy work really wear people out.

## Research

### Coverage map

Before a long research the maintainer sees the question, the measures and this map. For
each row: **to investigate**, or **left out and why**. A row left out without a reason is
how the first dossier lost a whole round. A row closes with its evidence, or with "searched,
not found" and the words used. A row nobody searched is not closed.

| Aspect | What to settle |
| --- | --- |
| The whole family | Measures with the same effect, added up: every early exit, not only the best known |
| Who pays | Taxpayers, workers, firms, debt |
| Who receives | How many, how much, of what income |
| Generations | Those who paid before, pay now and will pay |
| Women and men | Different careers, amounts and effects |
| Territories | Regions, cities and rural areas |
| Other causes | What else could explain the same outcome |
| Abuse | Measured cases and amounts, not impressions |
| National evidence | Studies on this country, not only on similar ones |
| Demography | When age, births or migration change the result |
| Alternatives | Cost, funding, who loses |
| Political feasibility | Who must agree, past reversals, and what the courts said of similar measures, both struck down and accepted |

### Close the research before the text

POL-0001 went out without its strongest evidence and needed a second edition within hours.
The map did not exist yet when it was researched, and every later check asked whether the text
was right, never what was missing. So the gaps are looked for here, where one costs a row.

1. **Empty the documents already open.** Search the whole report for the words of the map,
   appendices and sister chapters included, before looking for another source. The total cost of
   Italy's early exits was in a document the first edition already cited.
2. **Search in both directions with equal effort:** the best evidence that the effect is larger
   than it seems, and the best that it is smaller. Checks that only try to weaken a verdict make
   a dossier timid, not accurate.
3. **A choice, a cost or a loser without a figure is an open search.** The first edition said
   whom the 1995 law protected and never asked what it cost. Look for the figure, or write that
   we did not find it.
4. **The gap reading.** The verifier gets question, map, register and leads, and no text. For
   each row of the map it asks what would make the answer stronger, weaker or different, searches
   for it, and returns leads with document and page. The author opens them and writes the rows.
5. **More AIs, if the maintainer wants them, work here:** same question and map, separately,
   answering in rows and leads. After the text they only repeat the work. One of them may still
   be the verifier, if the limits say which sources it found.
6. **Then stop.** Research closes when every row of the map is closed and the leads of the gap
   reading are settled. Later evidence follows the
   [rules of an update](#update-of-a-published-dossier), even before the release.

### Evidence register

One row per claim, written **when the page is open**, in the scratchpad and never in the
repository. The verifier receives the file, so that no check starts from zero.

```yaml
- ref: R58                # null for a calculation or an assumption of our own
  claim: "Fine dei freni: deficit 2050"
  values: [3.77]          # every form used in the text; rounding is accepted
  unit: "punti di PIL"
  period: "2050"          # the year of the figure, not of the document
  scope: "Solo questa misura; modello FEDEA; rispetto alle regole del 2013"
  where: "PDF p. 41, tabella 5"   # and which model opened it, when another one cannot
  passage: "Le parole o la riga della tabella"
  read: full              # full, summary or blocked
  against: "P. 2 e 43: il ministero stima meno di 1 punto per l'intera riforma"
  calc: null              # for example "1476 - 153"
  check: null             # only the verifier: held, failed or blocked
```

- **`scope` says what the figure counts:** one measure or the whole reform, one year or
  every year, gross or net, due or paid, which fund, which workers, who made the estimate.
- **`against` is what the same document says that limits or contradicts the claim.** Read the
  pages around the figure and search the document for the name of the measure. Write "nothing
  found" only after doing it.

`pnpm policy:check POL-0001 --ledger <file>` finds the figures without a row, redoes the
calculations and lists the verdicts without evidence read in full. It cannot tell whether a
source is well read. The PR body carries only the rows behind the verdicts, the dossier's own
calculations and what was not opened in full.

### Leads, and pages only one model can open

- **Nothing found is thrown away in silence.** What does not enter goes in a list of leads, a
  file beside the register: claim, who found it, document and page if known, why it is out. A
  figure with the wrong label is corrected, not dropped.
- **`blocked` is about the reader, not about the claim.** When one model read a page and another
  cannot open it, the datum stays. The first supplies the page as a file with its address, or the
  maintainer is asked for it. Without it the row stays `blocked` and the limits name it.
- **Attach before the check** the pages behind verdicts and totals that sit on sites known to
  refuse automatic reading. Say when a page was read in a copy.
- **At the release the maintainer receives the final register and the leads.** They stay out of
  the repository, and the next update starts from them instead of reopening everything.

### Mistakes already made

| Mistake | Check |
| --- | --- |
| Different years in one calculation | Every term has the same `period`, or the text says why not |
| A forecast shown as a final figure | "Estimated", "planned" and "final" appear beside the number |
| A foreign result applied here | The text names the country and why the result may not transfer |
| A study on the opposite reform read with its sign reversed | State what the study changed and in which direction. A rise and a cut need not mirror each other |
| One model behind a whole verdict | Look for a second method. Otherwise say so and lower the verdict |
| A frequency or a legal privilege shown as abuse | Abuse needs a finding of abuse: many cases, or a generous law, are not one |
| The right figure with the wrong label: the whole reform for one measure, one window for every year | `scope` and `period` stand beside the figure in the text, not only in the register |
| A step beyond the source: "it does not reduce the deficit", "workers would have paid" | Write what the source says. An inference of ours is marked as ours, or goes |
| "Nobody has measured", "the only estimate" | "We did not find", unless a source says it |
| A calculation of ours that joins figures of different kinds: a transfer and a final account, one population and another | It enters only if a verdict or a total needs it, and every term counts the same thing. Otherwise give the source's figure |
| An average of groups told as what happens to one person | Say which groups, what was observed and what was simulated |
| A ruling or a rule on one case shown as general | Name the law it judged, its exceptions, and a ruling that went the other way |

### Sources: starting points, not blinkers

This list is a basic idea. It is **neither closed nor mandatory**, and no validator checks
against it. The researcher chooses the sources from the question and the country, is
expected to go beyond the list, and looks on purpose for voices outside it and against the
thesis. A source is not right because it is listed, nor wrong because it is not.

- **Evidence:** INPS, Ragioneria generale dello Stato, UPB, Corte dei conti, Banca d'Italia,
  Istat, Eurostat, OECD, national fiscal bodies such as COR and AIReF, peer-reviewed studies.
- **Analyses with a declared viewpoint,** named as such in the text: FEDEA, Liberi Oltre le
  Illusioni, Osservatorio CPI, Itinerari previdenziali, Sbilanciamoci!, the research offices
  of trade unions and employers. Read at least two that disagree.
- **Leads to follow back to the original,** never the source of a verdict: the press and
  popular sites such as economia-italia.com, dovevannoinostrisoldi.com and
  economia-italia.it.

The maintainer may also hand over files: a saved page, an explainer, a data sheet. They are
examples and ideas like the rest of this list. Say what kind of source each one is, check its
date, follow its figures back to the original and cite that. The files stay out of the
repository. If a site blocks automatic reading, do not bypass the block: look for the
original elsewhere, or ask the maintainer for the page.

## Format

The cover must show the topic. If `pnpm covers --read` finds none, or only the generic
`money`, add a subject with a recognisable object ([covers skill](../.claude/skills/oem-covers/SKILL.md)).

The [article contract](M6_CHATGPT_OSINT_WORKFLOW.md#article-contract-what-task-b-must-output)
applies, plus a `policy` block in both languages (`src/model/policy.ts`):

```yaml
policy:
  commissioned: "2027-01-02"
  request: "La richiesta così come è stata fatta."
  question: "La domanda neutra."
  refutation: ["Che cosa avrebbe smentito la tesi."]
  measures:
    - measure: "La singola misura"
      goal: "L'obiettivo rispetto al quale è giudicata"
      reason: "Perché, con la cifra decisiva [R1]."
      objection: "L'obiezione più forte e la risposta [R3]."
      alternative: "Un'opzione migliore con il suo costo, o null"
      verdict: likely_harm   # proven_harm, likely_harm, mixed, likely_benefit, proven_benefit, not_demonstrable
      evidence: [R1, R2]     # positions in `references`
      goal_source: [R3]      # optional: the law or document that states the goal
      effects:               # optional: up to six, each with its own verdict
        - { effect: "Conti pubblici", verdict: likely_harm, reason: "La cifra decisiva.", evidence: [R1] }
        - { effect: "Lavoro dei giovani", verdict: not_demonstrable, reason: "Che cosa manca.", evidence: [R2] }
  foreign_gain: null
  contributors:              # optional: see "Who wrote what"
    - { model: "<provider>/<model>", role: wrote, part: "Testo e figure", checked_by: null }
  recheck: { date: "2027-06-30", event: "Che cosa porterà cifre nuove" }   # optional, date may be null
  verification: null
```

The English block has `request`, `question`, `refutation`, `measures` (without
`verdict`, `evidence` and `goal_source`) and `foreign_gain`, with the same items in the
same order. When the Italian block has them, it also has `effects` (`effect` and `reason`),
`contributors` (the list of the `part` texts) and `recheck` (the text of `event`).
Cite in the text with `[R1]`: the page links it to the reference.

A verdict on an effect meets the same requirements as the overall one, and an overall
`proven_*` needs at least one effect with that verdict. The optional fields enter the hashes and the
fingerprint. A dossier without them keeps the ones it had.

### Two reading levels

The open text is for a decision maker with about ten minutes. The rest stays one tap away.

- **The first `##` section is the answer in short.** The page shows it beside the question,
  before the verdicts, with its figure of `numbers` if it has one.
- **A `####` heading opens a detail:** everything up to the next heading is folded under it.
  Use it for methods, single studies, single countries and secondary tables. Its title says
  what is inside. `###` stays open.
- Never fold a caveat that changes the reading of an open sentence, a main figure or a loser
  of the proposal.
- Folded text stays in the page: search, print and the Markdown file contain it, and it
  opens without JavaScript.
- `pnpm validate:articles` warns on a draft whose open text takes more than 12 minutes.

### Preview of a draft

`pnpm dev`, then `/our-enemies-monitor/preview/POL-0001/` (English under `/en/`). The page is
the real one, with the reasons that keep it off the site on top; a reload shows the last
edit. The route exists only in the local development server: `web/src/preview/integration.ts`
never adds it to a build or in CI, and `pnpm check:seo` fails if a built file belongs to a
withheld article.

### Figures

A figure is a fenced block with its data inside, so hashes, evidence diff and
verification cover every number. It is drawn at build time (`src/site/figures.ts`),
with a data table and a CSV. No chart library reaches the reader.

````markdown
```chart
type: bar            # bar, line or area (area adds its series)
title: "Titolo che dice che cosa mostra"
unit: "TWh, 2025"
x: [Francia, Italia]
series:
  - name: "Nucleare"
    values: [1, null]   # null = unknown
note: "Ipotesi o rottura della serie"
sources: [R1]
```

```flow
title: "Chi paga e chi riceve"
unit: "miliardi di euro"
links:
  - { from: "Contributi", to: "Pensioni", value: 1 }
sources: [R2]
```

```numbers
title: "Tre cifre per capire"
items:                # two to four, in large type
  - { value: 1.4, before: "", after: "", label: "Che cosa conta il numero, con l'anno" }
  - { value: 33, after: "%", label: "Un'altra misura" }
sources: [R1]
```
````

`line` and `area` need increasing numbers in `x`. A flow without `value` shows the
steps of a process. Both languages carry the same numbers. Ordinary Markdown tables work too.
A quotation (`>`) is shown in large type: use it for the one sentence to remember, never
for a claim without its evidence nearby.

## Verification and release

The path is research, **one full check, one recheck of what changed**. The verifier is a
**separate run** that does not write the text. A second instance of the author's model is the
minimum and needs no further decision; another model or provider is stronger and is the
maintainer's choice. The page shows which one it was. Within a release it stays the same to
the end: a different one starts again from the full check.

1. **Register first, before the text. Never skipped, not even in an update.** In one run the
   verifier does the [gap reading](#close-the-research-before-the-text), reopens the rows behind
   verdicts, key figures and totals, and fills in `check`. An error costs one row here, and
   every sentence that repeats it, in two languages, later.
2. **Self-check.** The author finishes both languages, runs `pnpm articles:hash POL-0001 --write`
   and `pnpm policy:check POL-0001 --ledger <file>`, and settles every line it prints.
3. **Full check, once, on all the text.** The verifier compares every sentence with its row,
   reopens the rows still without `check` and tries to disprove the verdicts. It sends **one
   list**. With `--verified` the script refuses a register with rows nobody checked: the limits
   name those that were `blocked`.
4. **Answer, once.** For each finding the author opens the page before accepting or refusing it,
   writes the correction in its own words and brings it to every place that repeats the claim.
   Whoever passes the list on does not decide the findings.
5. **Recheck only what changed.** `pnpm policy:check POL-0001 --since <commit checked>` lists
   the changed parts and the unchanged ones that repeat their figures. The verifier reads
   those, the parts that state the same conclusion in words, and the sources they rest on. A new
   measure, or a verdict on new evidence, is checked in full with everything that cites it.
6. **Sign.** `pnpm articles:hash POL-0001` prints the fingerprint. The verifier fills in the
   block, with the commits of the full check and of the recheck in `basis`, and sets
   `review.status: ai_verified`.

### What blocks

| Blocks the release | Does not block |
| --- | --- |
| A verdict the evidence does not support | A clearer wording |
| A false or unsupported statement, or a figure with the wrong value, year or scope, wherever it is | More context that changes no reading |
| Contrary evidence known and left out | A reference to add where the source is already in the same card |
| A missing aspect that changes the answer | A different editorial choice, equally supported |

Each finding gives the place, what the text says, what the source says with page and passage,
and whether it blocks. It does **not** propose the new sentence: the verifier would be checking
its own words. What does not block is answered in the same pass and never opens another one.

### When the recheck still fails

There is no third rewrite. **The failed claim is cut** in both languages wherever it appears, or
reduced to what the source literally says, and the verifier confirms the cut in the same run.
The verifier may delete the sentence itself, because deleting adds no text, but never a caveat.
If a verdict does not stand on what remains, its measure goes back to research or leaves the
dossier, and the limits say so. If the main answer falls, the dossier stays a draft. A cap on
rounds never makes a doubtful claim publishable, and no step waits for a human signature.

### The block

```yaml
  verification:
    author: "anthropic/claude-opus-5-6"     # real names of the models that ran
    verifier: "<provider>/<model>"          # anthropic, google or openai
    date: "2027-01-03"
    fingerprint: "<64 hex characters>"
    basis: "Fonti riaperte e controlli fatti, con i commit letti"
    limits: "Che cosa non è stato possibile verificare"
```

Any later change of a word, a figure or a reference changes the fingerprint and
withdraws the dossier until a new verification. The fingerprint proves which text was verified,
not that the verifier was right or really ran: never write a verification that did not happen.

### Update of a published dossier

An update starts only on the maintainer's request. New evidence is first weighed as rows and
leads, without touching the text:

| The new evidence | What to do |
| --- | --- |
| Shows that a published statement is false | Tell the maintainer at once and correct that statement wherever it recurs |
| Changes a verdict, the main answer, a total or a proposal | One update, with all the leads collected so far |
| Anything else | Keep it in the leads until the date in `recheck` |

- **Same steps, smaller perimeter:** the new rows are checked first, then the text. New measures
  and verdicts, with everything that cites them, are checked in full. The rest is the
  perimeter printed by `--since <last commit verified>`.
- **Another model may take over as verifier.** It checks that perimeter in full, and the limits
  say that the rest stands on the earlier verification. It does not redo the whole dossier.
- With a register of the new rows only, `policy:check --ledger` also reports the old figures:
  settle the lines about the new references.
- It needs a new `updated` date, and a fingerprint of its own.

### Who wrote what

`contributors` lists who wrote (`wrote`), reviewed (`reviewed`) and added text while
reviewing (`added`), with the real model names. It is required as soon as a reviewer writes
a sentence, a figure or a calculation of its own; correcting a typo or a wrong number to
match its source is not writing.

**Nobody checks their own text.** An `added` part names in `checked_by` another model that
reopened its sources. Without it the dossier cannot be released, and the page shows who
checked the part. This comes on top of the verification above, which stays required.

### Where to spend effort

The two editions of POL-0001 took seven checks of text already written. Usage goes there, so:

- **One phase, one run, one file.** Question and map, then register and leads, then text, then
  one list of findings. The next run receives the file, not the conversation. A run that stops
  halfway leaves its file, and the next one goes on from there.
- **Search a long document first, then open the pages needed.** Keep its text in the scratchpad.
- **Write the English once,** when the Italian has passed the self-check.
- **Three pushes:** the finished text, the one answer, the signature.
- **No extra pass without a question.** One more model on a finished text needs a precise doubt.
  "The answer feels too soft" was right about POL-0001: it belongs in the gap reading, and after
  the release it is weighed on rows, as in an [update](#update-of-a-published-dossier).

High effort for research, verdicts and the review of both. Lower effort, or a smaller model,
for translation, formatting, hashes and mechanical checks. The full `pnpm check`, the build and
the look at the pages run before the full check and after the signature. In between, a
correction of words needs only `pnpm validate:articles` and `pnpm policy:check`.

## Topics the maintainer has in mind

A track, not a queue: nothing starts without an explicit request. The theses are the
maintainer's starting opinions, **not findings**. The last column lists where each one
may fail, from general knowledge: verify it too.

| Topic | Thesis to test | Look hard at |
| --- | --- | --- |
| **Green Deal and cars** | The rules on cars damaged European industry for a tiny share of world emissions; electric cars do not help with fossil power and a dirty supply chain; carmakers shaped the policy after Dieselgate | Life-cycle studies that already include batteries and the power mix; other causes of the crisis (energy prices, Chinese demand, late models); lobbying in both directions; dependence on Chinese batteries |
| **Nuclear power** | Refusing it was a mistake: it is among the safest and cleanest sources and the pivot of a mix with renewables | Deaths per TWh against wind and solar; cost and delays of recent European reactors; system costs; countries that closed or kept plants; Russian gas and nuclear fuel |
| **Pension spending** | It crushes wages and the young in Italy and France; multiple, very high and early pensions are a scandal; Spain has useful measures | Weight of the rules against that of abuses; contributions and tax wedge; poverty among the old; what Spanish reforms really did to spending |
| **Bonuses and subsidies** | Money moves from productive firms to weak ones, for votes or lobbies, with European farming as the largest case | One measure at a time; CAP as a share of the EU budget and of GDP; food security; who receives the payments; evaluations of tax credits |
| **Defence spending** | Europe, and Italy above all, spends far too little to protect itself | Current figures and commitments; quality and duplication of spending; industry and jobs; what is counted as defence |
| **AI, universities and large firms** | Europe is not even in the race: billions go to subsidies and the recovery plan, almost nothing to campuses and long projects, and talent leaves | European firms and chip equipment; capital markets and fragmentation against public spending; origin of the largest US firms; measured brain drain |
| **Managing public money: the latest Italian budget law** | The same resources could be spent far better | Same constraints as the government: deficit, EU rules, commitments already made; costed alternative by two AI models, with who loses |
