# Brand, icons and illustrations

## The mark: "The Lens"

[assets/logo-mark.svg](assets/logo-mark.svg)

An instrument bezel with a dial (the monitoring room) frames three clues
joined by thread (the investigation board). One thread is the red string; a red
sector on the rim is the hand of the instrument, as on the cover of the home
page. Flat since v2 (30 December 2026): no highlights, no shadows.

- **Construction:** 64-unit grid, centre 32/32. Bezel r 29.6 (stroke 2.6),
  glass r 21.5, majors on the cardinals, minors every 15°. Red sector from 246°
  to 306° between glass and bezel. Clues r 3.6 at (21.5,24.5) signal red,
  (43,27) and (29.5,43) ink; threads sag towards the centre.
- **Colour:** ink = `currentColor`, red = `var(--signal)` with fallback
  `#b3261e`. Works on paper, on the console background and in one colour
  (set `--signal: currentColor` for monochrome stamps and print).
- **Minimum size:** 32 px. Below that use the favicon.
- **Clear space:** one pin diameter (≈ 6 units) on all sides.
- **Don'ts:** no rotation, no gradients, no glow, no additional pins, no map
  inside the mark (only the cover art has one), never recolour the red string to a relation-group colour.

### Favicon

[assets/favicon.svg](assets/favicon.svg) keeps bezel, four cardinal ticks,
three pins and the red string; it switches ink with
`prefers-color-scheme`. The site serves it at `/favicon.svg` straight from
this folder.

Phones, launchers and lock screens do not read the SVG. The build draws the
other files from the same two marks (`src/site/app-icons.ts`), none is in Git:

| File | Mark | Use |
| --- | --- | --- |
| `favicon.ico` (16, 32, 48) | Favicon, light ink | Programs that do not read the SVG |
| `apple-touch-icon.png` (180) | Lens on paper, no transparency | iOS home screen and favourites |
| `icon-192.png`, `icon-512.png` | Lens on paper | `site.webmanifest` |
| `icon-maskable-512.png` | Lens inside the central 80% circle | Android launchers |

The manifest uses `display: browser`: a saved site keeps the address bar.

### Wordmark and cover

- **Wordmark:** "Our Enemies Monitor" in Newsreader 600, optical size 72,
  tracking −0.02em, on one line from 760 px, two lines below. Never in
  caps, never italic.
- **Cover (home):** a headline, not the wordmark again, beside the lens at
  cover size; see [PAGES.md](PAGES.md).
- **Every page** has the fixed top strip (mark + wordmark),
  which leaves the height to the content and to the console canvases.
- **Social image:** `web/public/og-default.png`, 1200 × 630: mark, wordmark and
  tagline on paper, the lens running off the right edge.

## Icon set

[assets/icons.svg](assets/icons.svg) is a sprite of 92 symbols drawn for
this project in one grammar:

- 24 × 24 grid, live area 2–22, **1.5 stroke**, round caps and joins,
  `currentColor`; fills only for evidence glyphs and small accents.
- Sizes: 16 (inline in meta), 20 (nav, buttons), 24 (default), 32 and 48
  (empty states, section headers). Stroke stays 1.5 at all sizes (use
  `vector-effect` only if an icon is scaled above 48).
- A button that changes icon uses `SwapIcon.astro`, never a new `href`: Safari
  loads the sprite again and shows nothing without a network (tested).
- Always paired with a visible label or an accessible name. Icons
  disambiguate; they never replace words.

| Prefix | Meaning | Symbols |
| --- | --- | --- |
| `nav-` | Sections | observatory, investigations, timeline, network, atlas, dependencies, entities, hypotheses, sources, methodology, data, changes, search |
| `kind-` | Entity kinds (and board card types) | state, institution, person, organization, company, asset, event |
| `rel-` | Relation groups (map 1:1 to `RELATION_GROUPS`) | participation, control, financial, influence, security, economic, institutional, context |
| `ev-` | Evidence glyphs | e1 (filled square), e2 (filled triangle), e3 (half circle), e4 (ring), e5 (dashed diamond) |
| `st-` | Record status | reviewed, needs-review, unreviewed, pending, primary (primary source), machine (machine translation), fixture (DEMO/TEST), restricted (person link withheld) |
| `th-` | Editorial themes (map 1:1 to `THEME_LABELS` keys) | all 18 themes |
| `dep-` | Exposures of the dependencies page (map in `EXPOSURE_ICON`, `src/site/visual.ts`) | one symbol per material, product or supply |
| `ui-` | Interface | sun, moon, system, language, menu, close, chevron-down, arrow-right, external, download, filter, board, list, pin, fit, zoom-in, zoom-out, no-location, copy, command, listen, play, pause, stop, share |

Mapping rule for the implementation: icon IDs are derived from the model
vocabularies (`th-${theme}`, `kind-${kind}`, `rel-${group}` with the short
names above), and a unit test asserts that every vocabulary value has a
symbol, so a new theme or kind cannot ship without an icon.

### Delivery

- Astro: `web/src/components/Icon.astro` renders
  `<svg><use href="…/icons.svg#nav-atlas"/></svg>`; `/icons.svg` is an
  endpoint (`web/src/pages/icons.svg.ts`) serving this folder's sprite (one
  cached request). `aria-hidden="true"` by default; a `label` prop switches
  to `role="img"` + `aria-label`.
- React islands receive the sprite URL as a prop and use the same `<use>`.
- `test/design.test.ts` fails if a theme, entity kind, relation group,
  evidence level or review status has no symbol.

## Explanatory illustrations

Flat drawings from the same family as the interface: raised cards with
continuous corners and a soft shadow, tinted steps, round icon discs, 1.5–3 px
strokes with round caps and one accent (`--signal`, dashed for hypotheses and
broken inferences). No hatching, tick marks or paper texture; the canvas ends
where the drawing ends, so no blank band surrounds it. *empty-board* keeps the
cork of the evidence board. Groups marked `data-step` enter one after the other
(see [Motion](MOTION.md)). Themed through CSS variables with light-mode
fallbacks, and **no words**: the only glyphs are evidence codes (E1–E5) and the
letters A/B/C, which are language-neutral. Captions and `alt` texts are HTML in
both languages.

| File | Explains | Placement |
| --- | --- | --- |
| [evidence-ladder.svg](assets/illustrations/evidence-ladder.svg) | E1–E4 as an ordinal ladder with glyph and code; E5 stands apart, dashed | Methodology hero, evidence legend popover, home "how to read" strip |
| [not-transitive.svg](assets/illustrations/not-transitive.svg) | A → B and B → C do not imply A → C | Board limits note, methodology |
| [location-not-responsibility.svg](assets/illustrations/location-not-responsibility.svg) | Where an event happened ≠ who is responsible (abstract territory, no real country) | Atlas limits note |
| [separate-claims.svg](assets/illustrations/separate-claims.svg) | Event, perpetrator, sponsor, motive and impact are separate claims with separate evidence | Event pages, methodology |
| [empty-board.svg](assets/illustrations/empty-board.svg) | Empty state: nothing matches the filters | Board, hypotheses board, any filtered list (scaled) |
| [not-found.svg](assets/illustrations/not-found.svg) | 404: the clipping is there, the story is not | 404 page |

Backlog for the implementation phase (same style): *dependency-not-coercion*
(dependencies page), *participation-not-control* (board legend),
*machine-translation* (translation notice), *how-a-record-is-reviewed*
(changes page).
