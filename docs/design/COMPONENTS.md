# Components

Specifications for the shared components. Names are the planned Astro
component (or React island) names. All copy exists in IT and EN; all
components work in both themes, from 320 px, with keyboard and with reduced
motion.

## 1. Evidence grammar (the heart of the system)

### `EvidenceStamp`

Replaces today's `EvidenceBadge`. A small rubber-stamp label:

```
[■ E1 Atto primario]   [▲ E2 Attribuzione]   [◐ E3 Corroborato]   [○ E4 Accusa]   [◇ E5 Ipotesi]
```

| Level | Glyph (`ev-*`) | Short label IT / EN | Board thread | Notes |
| --- | --- | --- | --- | --- |
| E1 | filled square | Atto primario / Primary act | double solid | |
| E2 | filled triangle | Attribuzione / Attribution | solid, heavier | Attribution is not conviction: label never says "proven" |
| E3 | half circle | Corroborato / Corroborated | dashed 9/5 | |
| E4 | ring | Accusa / Allegation | dotted | |
| E5 | dashed diamond | Ipotesi / Hypothesis | dash-dot, **signal red only** | Only on hypotheses; dashed border + signal wash |

- Variants: `compact` (glyph + code, for tables and dense rows), `default`
  (glyph + code + short label), `full` (adds the definition from
  `EVIDENCE_LEVEL_LABELS`, used in legends and tooltips).
- Ink colour for E1–E4; no colour difference between levels. The glyph,
  code and label carry the level; the optional 4-segment **ordinal meter**
  (E1 = 4 … E4 = 1, E5 = 0) may appear in legends only, captioned "ordinal
  scale, not a score".
- Interaction: focusable when it has a tooltip; popover shows the full
  definition and a link to the methodology anchor.
- Accessibility: text is real text; the glyph is `aria-hidden`.

### `ThreadSwatch`

A 96 × 12 SVG showing the board line style for a level (legend use).

### `RelationChip`

Relation group chip: `RelationMark` + label. `RelationMark` is one medallion:
the colour of the group (`--series-n`) with its `rel-*` icon inside in the
surface colour, never a dot beside an icon, and always next to the name. Used
in legends, filters and the case-file drawer. Filters use the same chip as a
toggle (`aria-pressed`).

### `ClaimLink` (articles)

*Deferred (needs a Markdown extension in the article contract).* Inline
claim in article prose: underline-highlight in accent wash + dotted
underline, followed by an `EvidenceStamp compact` that links to the record.

### `LimitsNote`

Standard "what this does not prove" block: small illustration (left on
desktop, top on mobile), kicker "Limiti di lettura / Reading limits", 1–3
sentences. Replaces the ad hoc `.notice` boxes on network, atlas and
dependencies.

## 2. Provenance and status

### `StatusLabel`

Icon + text label, `radius-1`, wash background:

| Status | Icon | Tone |
| --- | --- | --- |
| `reviewed` | `st-reviewed` | ok |
| `imported_unreviewed` | `st-unreviewed` | neutral |
| `needs_review` | `st-needs-review` | caution |
| pending integration (EXT) | `st-pending` | neutral, dashed item outline |
| machine translation | `st-machine` | neutral |
| primary source available | `st-primary` | neutral |
| person link restricted by M5 gate | `st-restricted` | neutral |
| DEMO / TEST fixture | `st-fixture` | fixture magenta, dashed outline, always with the word "DEMO / TEST" |

### `RecordFooter` (restyled)

Bottom of every record page, Console register: record ID (mono, copy
button), review status, translation status, sources count, "View history on
GitHub", "Report a correction" (prefilled issue), permalink copy, "Cite"
popover (record ID + title + URL + access date).

### `FixtureBanner` (restyled)

Full-width dashed magenta tape across the top of fixture articles with the
`st-fixture` icon; unchanged semantics.

## 3. Cover and navigation

### Cover (home)

Headline, tagline and two actions beside `HeroLens` (see
[BRAND_AND_ICONS.md](BRAND_AND_ICONS.md#wordmark-and-cover)), then three cards
with the dates of the data.

### `NavBar`

One strip fixed to the top, from edge to edge (owner decision, 30 December 2026:
no floating bar). No corners or side borders, a `--rule` line below, translucent
raised paper with backdrop blur and `--shadow-2`. Its content is centred on
`--page-wide` and keeps the left and right edges of the cards. Left: mark
+ wordmark. Centre: primary items, each with its icon above the label in
the colour of its collection; the active one has a filled capsule and
`aria-current="page"`. Right: `SearchTrigger`, `LanguagePicker`, `ThemeSwitch`.

### `CollectionMark`

Icon in the colour of its collection; surfaces and borders stay neutral. `COLLECTION_ICON` in
`src/site/visual.ts` gives the icon, `[data-tone]` in `global.css` the colour:
timeline `--series-1`, board `--series-6`, entities `--series-2`, hypotheses
`--series-5`, sources `--series-4`, dependencies `--series-3`.
Every other section is ink; red stays scarce. Used in the home figures, the Explore
cards, the menu sheet, the archive tabs and the title of each collection page,
always with the label.

- **Desktop (≥ 1180 px):** seven direct items — Investigations, Timeline,
  Board, Atlas, Dependencies, Archive (entities, hypotheses, sources,
  events), Method (methodology, data, changes); the home is the brand link.
  *Deferred:* an Explore disclosure menu.
- **Below 1180 px:** mark + wordmark, search button, menu button (language
  and theme controls also stay in the bar from 760 px).
  Menu = full-height sheet with the three areas as large rows with icons,
  then Method links, then language and theme controls. Native `<dialog>`
  (`showModal`): focus trapped, `Esc` closes, focus returns to the button.
  *Deferred:* a bottom console tab bar on phones.

### `ThemeSwitch`

Segmented control with three icon buttons: Light (`ui-sun`), System
(`ui-system`), Dark (`ui-moon`); `role="group"` with label "Tema / Theme",
each button `aria-pressed`, tooltip and visually hidden text. Default is
System. Persisted in `localStorage`; inline head script prevents flash;
dispatches `themechange` for islands. In the mobile sheet it shows labels.

### `LanguagePicker`

Two languages today, so a **segmented toggle `IT | EN`** (mono, 600) rather
than a dropdown: both options visible, current pressed. Each option is a
link to the alternate page (`alternatePath`) with `hreflang` and `lang`
attributes and an accessible name in its own language ("Italiano",
"English"). If a page has no translation, the other option is disabled with
a tooltip. When a third language arrives, the same component becomes a
popover listbox (globe `ui-language` + current code + chevron) with native
names and a check on the current one.

### `SelectMenu`

Single-choice list used instead of the native select (`SelectMenu.tsx`, no
library). A button shows the current value; the panel holds the options and,
from 7 options on, a search box that ignores case and accents. Arrow keys,
Home, End, Enter and Escape work; on touch screens the keyboard opens only
when the search box is tapped. Native `<select>` elements are not used
(tested).

### `ExportMenu`

Ghost button «Esporta / Export» (`ui-download` + chevron) opening a
disclosure panel (`radius-3`, `shadow-2`, `z-popover`), right-aligned by
default (`export-start` aligns it left). Items are grouped under a kicker
(«Vista corrente», «Questa pagina», «Dataset completo»); each item shows a
mono format tag (CSV, JSON, MD, PDF), a label and a one-line detail (row
count, languages). Closes on Escape (focus back to the button), outside
click and after a choice; hidden in print and ignored by Pagefind. Static
pages use `ExportMenu.astro`, islands `ExportMenu.tsx` with the same
classes.

### `ReadingTools`

One row above the text of an article or dossier, with the export menu in its
slot: «Ascolta / Listen», text size (A, A), «Condividi / Share». Rules in
`src/site/reading.ts` (tested), browser side in `web/src/lib/reading-tools.ts`,
styles in `web/src/styles/reading.css`. Without JavaScript only the export menu
and the reading time show.

- **Time:** 220 words a minute, from the rendered text, at build time. Source
  codes `[R3]` do not count. Closed details of a dossier are counted apart.
- **Progress:** a 3 px line on the lower edge of the site header and a number
  beside the search button (line only below 383 px). Never a floating box. It
  measures the text, so sources and linked records do not count.
- **Listening:** speech synthesis of the browser, in the language of the text,
  **only through voices declared `localService`**: a remote voice would send
  what is being read to its provider. No local voice, no button. Codes, tables,
  charts and closed details stay silent. The paragraph being read is
  highlighted; a small bar with pause and stop shows only while listening, when
  the row is out of sight. Esc stops.
- **Text size:** 100, 115, 130, 150 %, kept in `localStorage` (`oem-text-size`).
  It scales the type tokens inside the text; titles grow by half.
- **Share:** `navigator.share` (the sheet of iOS and Android), else «Copia link».
  No third-party script.

### `Flag`

Round flag of `circle-flags`, 20 px, self-hosted at `/flags/<code>.svg`, beside
a country name that is always in the text (`alt=""`). Only states and the
European Union have one: a sea, a strait or a mixed area shows none.
`large` (40 px) makes it the picture of a card: one circle per country, never a
flag next to a second circle with the code. The pages of a state, of the
European Union and of `/paesi/` carry it beside the title, from the baseline to
the top of the capitals; a company or a person never takes the flag of its country.

### `SearchTrigger` and `CommandPalette`

Button styled as a search field ("Cerca nel monitor", `⌘K` on Apple
platforms, `Ctrl K` elsewhere; the modifier comes from `data-platform` on
`<html>`, set before paint, and the hint sits in a fixed-height box so the
platform glyph fallback cannot shift it). Opens a modal command palette using the Pagefind JS API (not the
default UI) with `kind-*` / `nav-*` icons per result type,
keyboard navigation (↑ ↓ Enter Esc, `/` also opens it), "Go to" section
shortcuts when the query is empty, top 8 results with a type icon and a
two-line excerpt. `/search/` stays as the full page. *Deferred:* grouping
by type and recent searches.

## 4. Content components

> Implemented: kicker, section titles, `KpiTile`, stacked `DataTable`
> (sortable on the atlas), `Callout`, `LimitsNote`, `EmptyState`, `Button`,
> `Tabs`, chips, `StatusLabel`, `RecordFooter` (copy ID, report a
> correction). *Deferred:* `Citation` popovers, `Pagination`, story-card
> variants beyond the home and investigations grids, `Sparkline`.

| Component | Spec |
| --- | --- |
| `Kicker` | Mono 11 px uppercase, `--ink-3`; signal red only for the article section kicker |
| `SectionHeader` | Kicker + serif H2 + optional "see all" link with `ui-arrow-right` |
| `ArticleCard` (Press) | Cover, serif title, summary, date and review status; the whole card opens the article. Variant `featured`: display title, wide cover |
| `Cover` | Abstract drawing made at build time, see [Article covers](#article-covers) |
| `.rows` | Grouped list in one panel: optional code, text, arrow; the whole row is the target (menu, start page, latest events, sources) |
| `.card-link`, `.card-cta` | The single link of a clickable card, stretched over it; other links in the card stay reachable above it |
| `PodcastCard` | Companion podcast, a small living cover in the brass colours: round play button, title, AI label and a landscape of ridges that is also the time line. Before the first play it rests like a cover; then the mountain stands at the listening point, under an upright needle that moves only sideways, and the marked ridge is coloured up to there. Three washes give depth: far ridge, marked ridge (blue where heard) and near ridge. Opening it unfolds the controls under the title and the credits with the download below; the landscape stays in its place and grows. Away from the mountain the marked ridge follows the stored loudness; the mountain is drawn, not measured. An invisible range input gives keyboard and screen reader access. A listener who comes back finds the landscape at the saved position, the play button named after it and «Dall'inizio» beside the time. On phones the landscape goes below the title |
| `KindBadge` | «Politiche pubbliche» on a policy dossier; an investigation is the ordinary case and has no badge |
| `DossierHero` | Opening of a dossier: title beside the cover, date, reading time and, always in view, who verified the text |
| `PodcastSuspended` | A `.notice` in the place of the player, with the same `#podcast` anchor, when the article changed after the audio was made. No audio link |
| `.answer` | After the opening: the question beside the first section of the text, the answer in short |
| `Verdict` | Five steps from harm to benefit, always with the word beside them |
| `PolicyBrief` | How many measures have each verdict, then one compact row per measure in a `.rows` panel: name and verdict. It opens on reason, effects judged one by one, goal with its source, objection, alternative and sources. Then who gains abroad |
| Dossier index (`.toc` in `ArticlePage`) | From 1000 px it stays beside the text and marks the section being read. Below that it is a closed card before the first section that scrolls away with the page: never a bar over the text |
| `PolicyMandate` | End of a dossier: the request as made, what would have disproved it, what was checked and what was not, who did what, when to check the figures again |
| `.detail` | A `####` part of a dossier, closed on screen and open on paper. Figures and tables directly inside it have no frame, and `corners.css` paints no layer on them; a figure title is smaller than the title of its detail |
| `RecordCard` (Console) | Icon of kind, title, mono ID, counts (relationships, events), status; `radius-panel` panel, hover `--shadow-2` |
| `RelationshipCards` | Same content as the relationship table, one `.card` per relationship; for the few links of a single record, while long lists stay tables. A restricted relationship shows only its subject, level, codes and the restriction label |
| `KpiTile` | Serif tabular figure, mono uppercase caption, optional sparkline; separate `.card` boxes with a gap |
| `DataTable` | Inside a `.table-wrap` panel. Sticky header, mono IDs, tabular numbers, zebra-free with hairlines, sortable headers (`aria-sort`), row hover, horizontal scroll inside a labelled region with shadow cues; on < 760 px rows collapse into stacked cards via `display: grid` per row |
| `FilterBar` | Console: sticky under the nav; segmented controls, chips, selects, search field; active filters summarised as removable chips + "Reset"; result count in `aria-live` |
| `Drawer` | Right-side panel (bottom sheet on mobile), `radius-3`, scrim, focus trap, close button and Esc, deep-linkable via URL hash |
| `CountryTile` | One country, one link: large flag (ISO code where there is none), name, then a dot in the map colour of its event count, events and direct relationships. Same component on the atlas and in `/paesi/` |
| `RecordTiles` | Grid of small linked cards: icon of kind, name, one line of meta |
| `ArchiveFilter`, `ArchiveGroup` | Search, order, type tiles and initials over grouped tiles. A group shows eight records and a button for the rest; without JavaScript every record is listed |
| `Popover / Tooltip` | Popover API + CSS anchor positioning with fallback; tooltip only for supplementary text, never essential |
| `Tabs` | Segmented control with icon and count for the archive; chips for the tabs of an entity |
| `Callout` | Variants: info (accent wash), caution (caution wash), limits (`LimitsNote`), fixture |
| `EmptyState` | Illustration + one sentence + action ("Reset filters") |
| `Button` | Primary (ink fill), secondary (outline), ghost, icon-only (with name); 40 px tall (44 on touch) |
| `Pagination / LoadMore` | Console lists: "Show 50 more", with count, never infinite scroll |
| `DateWithPrecision` | Date text + precision cue: day = plain, month = short fuzzy band, year = longer fuzzy band; `title`/tooltip states the precision in words; ranges as "apr 2007 – mag 2007" |
| `PlaceLabel` | Country name with flag-free `kind-state` icon; supranational places with `ui-no-location` |
| `Citation` | Footnote-style source reference: superscript code (`S06`) opening a popover with title, publisher, date, primary URL |
| `Footer` | Three columns (project, explore, method & data) + licences + disclaimer + last build commit/date |

## 5. Data-visualisation components

| Component | Spec |
| --- | --- |
| `DensityBar` | Events per year as thin bars (newest left), 2 px gaps, selected year in signal; hover tooltip with count; acts as year scrubber |
| `Sparkline` | 2 px line, no axes, end dot; in KPI tiles |
| `ExposureMeter` | Dependencies: horizontal bar with value label always visible, denominator stated under it in words; target values drawn hatched; never a combined index |
| `Choropleth` | Atlas: sequential tokens, 0.5 px paper borders, selected country ink outline 2 px, hover outline accent |
| `Legend` | Always present for ≥ 2 series; uses `RelationChip`, `ThreadSwatch`, sequential ramp with numeric labels |

All charts follow the dataviz rules in [FOUNDATIONS.md](FOUNDATIONS.md#data-palettes):
text in ink tokens (never series colours), legends always, a table or list
twin always.

### Dossier figures (`web/src/styles/policy.css`)

`.figure` card drawn at build time by `src/site/figures.ts`: bar, line, stacked area and flow, series colours from `--series-1..6` in fixed order, text in ink tokens, legend from two series, one axis only. Three drawings, from a phone to a wide column; `numbers` shows two to four figures in large type; tooltip on lines and areas; table and CSV under every figure. The last value of every line is always shown: close ones move apart, each tied to its line by a short stroke in its colour. In a bar chart with negative values the zero line stops around a name that crosses it.

`.dossier-table`: on a phone a table of prose with three or more columns becomes a list of cards (`table.stack`, each value under its heading): only the values count, a long name in the first column wraps. Any other wide table, data tables of the figures included, scrolls with a shade on the side that has more.

A source code such as `R4` never starts a line: a no-break space ties the first one to the word before it. On paper a verdict keeps its word beside the scale and a title never stays alone at the foot of a page.

## Article covers

Every article gets its own drawing at build time, from its Italian title and introduction. No image service, no stored file, no external AI.

1. **Subject** (`src/site/cover-subjects.ts`): each of the 53 subjects has words that name it and words that only suggest it. The title weighs more than the introduction. The article body is not read, because it names everything the article touches. The best score is the main subject, the next one is what lies behind. The themes of the cited events only settle a doubt. Without a subject the cover is an abstract drawing (`threads`), and `pnpm validate:articles` says so.
2. **Scene** (`cover.ts`, `cover-drawings.ts`, `cover-scenes.ts`): the main subject has one or more scenes, the article ID varies the composition and picks one of six muted grounds. Solids come from three.js geometry (`cover-solid.ts`), see *Solids* below. The second subject chooses a faint backdrop (`cover-backdrops.ts`) where the scene has an open ground.
3. **Choice** (`cover-choice.ts`): articles choose by date, so a new one never changes the earlier covers. Each takes the next scene of its subject. If that image looks too much like one already chosen, or its subject or accent does not show, it takes another scene, or a mirrored one. When the main subject has no unused drawing left and a second subject is at least half as strong, that one steps in front. SVGO shortens the paths.

**Solids:** all the things of a scene stand in one space and are drawn by one call of `solids`. What the eye sees of each is computed exactly (`cover-sight.ts`): a convex solid hides the volume behind it, so far, touching, crossing and circular overlaps all come out right, and the order in which a scene is written does not matter. Where one solid enters another, the line of the joint is computed and drawn. Lines, labels and windows are marks in the same space, hidden by what is in front. Glass hides nothing. `test/cover-solid.test.ts` compares every scene with rays cast by three.js, and checks that parts touch and stand on something.

**Rules:** decorative and `aria-hidden`; no words, real places, flags or people; nothing that reads as data, blame or damage; engraving style, one light, one accent; colours from the tokens. The subject stays in the middle, which every crop keeps.

**Link previews** (`cover-social.ts`, `/og/<ID>.jpg`): the same drawing at 1200 × 630 in the light colours, without words. The blends repeat `.cover-*` of `global.css`: change both. Articles with a podcast also get `/og/<ID>-square.jpg`, 1024 × 1024, for the player of the system.

**Notice:** the evidence diff of a PR lists the subject and score of each new or retitled article. ⚠️ marks a cover without a subject, with only a hint, or with two subjects almost equal. It never blocks.

`pnpm covers --out <file>` shows all the covers without a build. The skill [`oem-covers`](../../.claude/skills/oem-covers/SKILL.md) explains how to correct one.

**New subject:** a word list, a scene, a backdrop and a word in `test/cover.test.ts`. The tests ask for at least nine right subjects out of ten on sixty events read by hand, legible scenes under 120 KB and no two alike covers among the published articles.
