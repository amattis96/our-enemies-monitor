---
name: oem-covers
description: Manage the generated article covers of Our Enemies Monitor. Use when a cover shows the wrong subject, two covers look alike, a cover is hard to read or too heavy, a new subject or scene is needed, or someone asks how a cover was chosen.
---

# Article covers

A cover is an SVG drawn at build time from the Italian title and introduction of
an article. Nothing is stored and nobody picks a cover by hand: **to change one
cover, change the rule that chose it.** Never edit an article's text to obtain a
different drawing. The design rules are in
[COMPONENTS.md](../../../docs/design/COMPONENTS.md#article-covers).

## Look first

```bash
pnpm covers --out /tmp/covers.html                 # every article: subject, scene, second subject, weight
pnpm covers --read "title" "introduction"          # scores of the subjects a text names
pnpm covers --scenes energy,drone --out /tmp/s.html  # every scene of a subject, three variations each
```

The evidence diff of a PR also names the subject of each new article and marks the unsure ones.

Open the page in a browser and look at the drawings. Numbers alone do not show a
cover that is ugly or misleading. Keep the first page as the "before".

## Find the cause

| Symptom | Cause | Where |
| --- | --- | --- |
| Wrong subject | A word is missing, or matches in another sense | `src/site/cover-subjects.ts` |
| Abstract cover (`threads`) | No subject knows the words | `src/site/cover-subjects.ts` |
| Same drawing twice | The subject has no unused scene left | add a scene |
| Subject right, drawing poor | The scene | `cover-scenes.ts`, `cover-drawings.ts`, `cover.ts` |
| Odd background | The second subject, or its backdrop | `cover-subjects.ts`, `cover-backdrops.ts` |

## Correct the words

- `names` are words that name the subject (3 points), `suggests` only hint at it (1). The title counts 2.5 times.
- Words are regular expressions that start at the beginning of a word. End with `\\b` when a longer word means something else: `gas\\b`, not `gas`.
- Exclude the wrong sense instead of removing the word: "voto del Congresso" is not an election, so `vot[oi]` has a negative lookahead.
- Cover the forms: "energia" and "energetiche" need `energ(?:i|etic)`.
- Add the sentence that failed to `test/cover.test.ts`. Do not lower the threshold of the sixty events read by hand, and do not change their expected subjects to pass.

## Add a scene

1. Write it in `src/site/cover-scenes.ts`: in `OTHER_SCENES` for a subject that exists, in `NEW_SCENES` for a new one. `OTHER_SCENES` holds one scene for each subject.
2. Use the helpers: `camera`, `block`, `drum`, `rod`, `ball`, `solids` for solids, `range` and `pick` for repetition. Take every variation from `random`, never from `Math.random` or the date: the same ID must always give the same drawing.
3. Start with `...(behind ?? ruled)`, so that the second subject can lie behind.
4. Keep the subject in the middle and whole. The site crops the drawing to a wide strip on the article page and to a tall one on the featured card.
5. Mark one thing with `accent: true`, visible in every variation. Colours come from the ground: never write a colour.

**What a cover may never show:** words, real places, flags, people, weapons in
use, victims, damage, or anything that looks like a chart with data. It must not suggest who is
guilty. When in doubt choose an object, not an action.

## Add a subject

It needs all of these, and TypeScript or the tests complain about most of them:

1. an entry in `SUBJECTS`, with `names` and, if useful, `suggests` and `themes`;
2. a scene in `NEW_SCENES`;
3. a backdrop in `cover-backdrops.ts`;
4. a word in `test/cover.test.ts`;
5. the number of subjects in `docs/design/COMPONENTS.md`.

## Check the result

```bash
pnpm vitest run test/cover.test.ts
pnpm covers --out /tmp/after.html
```

Compare with the "before" page. **A published cover should change only if that was
the purpose:** a new word can move other articles, and a scene added to a subject
can change the articles that shared one. Then run `pnpm check` and `pnpm build`,
and look at `articles/` and one article at 402 and 1280 px, light and dark. In the
pull request list the covers that changed and show them before and after.
