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
| Parts overlap wrongly, or float | They do not touch in space, or the scene has more than one `solids` call | the scene, see [Solids](#solids-one-space-real-contact) |
| Odd background | The second subject, or its backdrop | `cover-subjects.ts`, `cover-backdrops.ts` |

## Correct the words

- `names` are words that name the subject (3 points), `suggests` only hint at it (1). The title counts 2.5 times.
- Words are regular expressions that start at the beginning of a word. End with `\\b` when a longer word means something else: `gas\\b`, not `gas`.
- Exclude the wrong sense instead of removing the word: "voto del Congresso" is not an election, so `vot[oi]` has a negative lookahead.
- Cover the forms: "energia" and "energetiche" need `energ(?:i|etic)`.
- Add the sentence that failed to `test/cover.test.ts`. Do not lower the threshold of the sixty events read by hand, and do not change their expected subjects to pass.

## Add a scene

1. Write it in `src/site/cover-scenes.ts`: in `OTHER_SCENES` for a subject that exists, in `NEW_SCENES` for a new one. `OTHER_SCENES` holds one scene for each subject.
2. Use the helpers of `cover-solid.ts` for solids, as explained in the next section, and `range` and `pick` for repetition. Take every variation from `random`, never from `Math.random` or the date: the same ID must always give the same drawing.
3. Start with `...(behind ?? ruled)`, so that the second subject can lie behind.
4. Keep the subject in the middle and whole. The site crops the drawing to a wide strip on the article page and to a tall one on the featured card.
5. Mark one thing with `accent: true`, visible in every variation. Colours come from the ground: never write a colour.

**What a cover may never show:** words, real places, flags, people, weapons in
use, victims, damage, or anything that looks like a chart with data. It must not suggest who is
guilty. When in doubt choose an object, not an action.

## Solids: one space, real contact

Never fix an overlap by moving a line of code up or down: the order has no effect.
What hides what comes only from where things are.

1. **One call of `solids` for the whole scene**, with pieces and marks together. Only the shadows on the ground come before it.
2. **Parts that meet must touch or enter one another.** Let a post go a little into its base: the hidden part is cut away and the line of the joint is drawn by itself. A gap is seen as a gap.
3. Choose the piece:
   - `block`, `drum`, `cone`, `ball`, `sheet` (a thin plate from its corners), `rod` (two radii make it taper);
   - `pipe` for anything bent: handle, hose, shackle. Never a row of `rod`;
   - `lathe` for anything turned, from its outline: bottle, glass, tower. `dome` gives a round end;
   - `weld` joins other pieces into one body, without a line between them.
4. Every piece must be convex. Build a hollow or bent thing from several pieces.
5. **Drawings on a surface are marks, not paths:** `drawn` for lines, `laid` for flat areas, `strip` for an area that follows a curve. Place them about 0.002 to 0.01 outside the surface. `trace` and `patch` ignore the solids: only for the ground, or for a scene without solids.
6. `clear: true` is glass: it shows what is inside and behind. Put the content inside it with a small gap.
7. Put the ground at `y = 0` and stand things on it. Keep things apart that are not one: two solids in the same place draw a joint.
8. `test/cover-solid.test.ts` finds a part that hangs in the air. If it must, because glass or a string holds it, add it to `HELD` with the reason. Do not use the list to hide a gap.
9. Look at the scene enlarged, where the parts meet, in all three variations.

## Add a subject

It needs all of these, and TypeScript or the tests complain about most of them:

1. an entry in `SUBJECTS`, with `names` and, if useful, `suggests` and `themes`;
2. a scene in `NEW_SCENES`;
3. a backdrop in `cover-backdrops.ts`;
4. a word in `test/cover.test.ts`;
5. the number of subjects in `docs/design/COMPONENTS.md`.

## Check the result

```bash
pnpm vitest run test/cover.test.ts test/cover-solid.test.ts
pnpm covers --out /tmp/after.html
```

Compare with the "before" page. **A published cover should change only if that was
the purpose:** a new word can move other articles, and a scene added to a subject
can change the articles that shared one. Then run `pnpm check` and `pnpm build`,
and look at `articles/` and one article at 402 and 1280 px, light and dark. In the
pull request list the covers that changed and show them before and after.
