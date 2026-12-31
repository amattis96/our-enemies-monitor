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

## Format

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
  foreign_gain: null
  verification: null
```

The English block has `request`, `question`, `refutation`, `measures` (without
`verdict` and `evidence`) and `foreign_gain`, with the same items in the same order.
Cite in the text with `[R1]`: the page links it to the reference.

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

1. The author run finishes both languages and `pnpm articles:hash POL-0001 --write`.
2. A **separate run** that did not write the text reopens the sources and tries to
   disprove it. The maintainer chooses it: a second instance of the same model is the
   minimum, another model or provider is stronger. The page shows which one it was.
3. After the last fix, `pnpm articles:hash POL-0001` prints the fingerprint of the exact
   content. The verifier fills in the block and sets `review.status: ai_verified`:

```yaml
  verification:
    author: "anthropic/claude-opus-5-6"     # real names of the models that ran
    verifier: "<provider>/<model>"          # anthropic, google or openai
    date: "2027-01-03"
    fingerprint: "<64 hex characters>"
    basis: "Fonti riaperte e controlli fatti"
    limits: "Che cosa non è stato possibile verificare"
```

Any later change of a word, a figure or a reference changes the fingerprint and
withdraws the dossier until a new verification. An update of a published dossier also
needs a new `updated` date. The fingerprint proves which text was verified, not that
the verifier was right or really ran: never write a verification that did not happen.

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
