---
name: oem-article
description: Write, translate or review an investigation of Our Enemies Monitor. Use when someone asks for a new article, a rewrite of an introduction, an English translation, a check of a draft before release, or asks why an article is withheld.
---

# Writing an investigation

An article explains a question to a reader who knows nothing of OEM, and never
says more than its sources. Rules: [AGENTS.md](../../../AGENTS.md). File format:
[article contract](../../../docs/M6_CHATGPT_OSINT_WORKFLOW.md#article-contract-what-task-b-must-output).
As a scheduled Task B follow only the prepared step: this page explains its quality.

## Before writing

1. **Is it new?** Search `content/articles/` and the open PRs for the same question.
2. **Two to four original sources,** independent of each other. Open each one. A
   wire story and its reprints count once. Note the exact passage and the date.
3. **Look for the opposite:** a denial, a correction, a later ruling, a simpler
   explanation. If you find none, say where you looked.
4. **Stop** if the central fact has one source or none. A smaller true article is
   better than a larger doubtful one.

## Write in Italian

- **Title:** the fact or the question, without blame the sources do not carry.
- **Introduction** (`summary`): one or two sentences, at most 40 words (50 in
  English), clear on its own. No record codes, no backticks. It is also the text of
  the card, of link previews and of the cover choice.
- **Body:** at least three `##` sections, the last one on limits. No raw HTML.
- **Each claim** says who states it, when, and has its reference near it.
- **Keep apart** event, author, sponsor, motive and impact. An accusation is not a
  conviction. Closeness in time or in the graph is not coordination.
- **People:** only with public relevance, the exact legal status, its date and a
  primary source. Otherwise leave the name out.
- **Unknown stays unknown:** no guessed dates, figures or places.
- Plain words and short sentences. Explain a technical term the first time.

## Links and references

- `links` holds existing canonical IDs only. One withheld record keeps the whole
  article withheld.
- `references` holds each source with the date you opened it. Every address must
  support the sentence that cites it.
- A new fact goes in a separate evidence proposal, never in `data/`.

## Translate

Translate the final Italian text: same sections, same claims, same caution, same
number and order of references. Do not improve the content in English. Use the
[glossary](../../../docs/TRANSLATION_GLOSSARY.md). Status `machine`.

## Check

```bash
pnpm articles:hash ART-0001 --write   # after the last change to either language
pnpm validate:articles                # format, state and reasons of a withheld article
pnpm covers --read "title" "introduction"  # which cover the text will get
```

The evidence diff of the PR lists the cover subject and warns when it is unsure. Fix the
cover rules with the [oem-covers](../oem-covers/SKILL.md) skill, never the text.

## Review a draft

Read it as someone who wants to disprove it. For each sentence that states a fact:
open the source, find the passage, compare date, actor, number and verb. Then read
the English next to the Italian. Fix proven errors only, narrow a doubtful detail
and write down why. If the central claim does not hold, block and name the missing
evidence. Release rules: [ROLES.md](../../../docs/automation/ROLES.md#article-release).

Leave a new article in `needs_review`. Whoever wrote it does not verify it.
