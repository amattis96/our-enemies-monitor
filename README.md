# Our Enemies Monitor

**Evidence-based mapping of foreign interference, hybrid threats, geopolitical pressure and strategic dependencies affecting Europe.**

Our Enemies Monitor is an independent, open-source and open-data OSINT (open-source intelligence) project. It turns documents, investigations and official acts into a timeline, network graphs, country pages and articles in which every statement leads back to its source.

**Live site:** [Italian](https://amattis96.github.io/our-enemies-monitor/) · [English](https://amattis96.github.io/our-enemies-monitor/en/) (machine translation, not reviewed by a person).

> **Important distinction:** "Enemies" is the name of the research project, not a legal or investigative designation applied to everyone it mentions. An appearance in the database does not imply wrongdoing, hostile intent, foreign control or complicity. A commercial dependency, political disagreement, shared interest or network connection does not by itself demonstrate an illicit operation or coordination.

## What you can explore

| Section | Content |
| --- | --- |
| [Investigations](https://amattis96.github.io/our-enemies-monitor/en/articles/) | Articles in Italian and English, with sources, limits and links to the records |
| [Public policy](https://amattis96.github.io/our-enemies-monitor/en/metodo/politiche/) | Commissioned dossiers, listed among the investigations, that judge European and national policies measure by measure |
| [Timeline](https://amattis96.github.io/our-enemies-monitor/en/timeline/) | Events by date, category and evidence level |
| [Case files](https://amattis96.github.io/our-enemies-monitor/en/fascicoli/) | Events of one episode read together |
| [Network](https://amattis96.github.io/our-enemies-monitor/en/network/) | Typed and sourced relationships between people, organizations, states and events |
| [Countries](https://amattis96.github.io/our-enemies-monitor/en/paesi/) and [atlas](https://amattis96.github.io/our-enemies-monitor/en/atlas/) | The 27 EU member states one by one, and a map without rankings |
| [Dependencies](https://amattis96.github.io/our-enemies-monitor/en/dependencies/) | Raw materials, energy and supply chains, with their periods and sources |
| [Hypotheses](https://amattis96.github.io/our-enemies-monitor/en/hypotheses/) | Open questions, kept out of the factual graph |
| [Sources](https://amattis96.github.io/our-enemies-monitor/en/sources/) and [corrections](https://amattis96.github.io/our-enemies-monitor/en/rettifiche/) | Where each statement comes from, and what was corrected |

The research covers military aggression, sabotage, cyber operations, espionage, information manipulation, elections, covert funding, sanctions, critical infrastructure and raw materials. It keeps **documented hostile activities** apart from **non-hostile strategic exposures**. The geographic scope is the EU, the other European countries, Ukraine and the neighbourhood, with their links to the rest of the world.

## Records

<!-- generated:counts revision=d8ff7196074088d3fccebe148a8e43322811899c -->
Records in `data/` at revision [`d8ff719`](https://github.com/amattis96/our-enemies-monitor/commit/d8ff7196074088d3fccebe148a8e43322811899c) (1 January 2027), including those withheld from the site:

| Collection | Records |
| --- | ---: |
| Events | 274 |
| Events in the timeline | 205 |
| Events waiting for integration | 69 |
| Entities | 220 |
| Relationships | 499 |
| Relationships of event participation | 291 |
| Direct relationships between entities | 208 |
| Hypotheses | 32 |
| Sources | 560 |
| Exposures | 14 |
<!-- /generated:counts -->

Not every record is on the site: the publication gate decides one by one, and the [data catalog](https://amattis96.github.io/our-enemies-monitor/en/data/) gives the current published and withheld counts. **Not every edge of the graph represents financing, operational control or attribution.** The counts describe the structure of this archive and must not be used to measure hostility.

The corpus starts from nine research documents, `Fonte_00` to `Fonte_08`, with a cutoff of 21 October 2026 and events from 2007 onwards. They stay unchanged in `sources/original/`. Later research enters `sources/incremental/` as numbered sources. These are curated records, not a census of every incident in Europe.

## Evidence levels

Five levels describe the support for a *specific statement or relationship*, not the reputation of an entity. They are kinds of basis, not a ranking.

| Level | Meaning | Publication rule |
| --- | --- | --- |
| **E1** | Primary act, judgment, official decision, directly verified fact or technical observation. | Describe exactly what the source establishes. |
| **E2** | Formal attribution by a government, intelligence service or institution. | Attribute explicitly to the issuing authority; do not present it as a criminal conviction. |
| **E3** | Strong independent forensic research, original investigation or corroborated analysis. | Preserve methodology, scope and unresolved issues. |
| **E4** | Allegation, complaint or interested-party statement not publicly corroborated. | Label as an allegation, with source and limits. |
| **E5** | Hypothesis, correlation or scenario. | Keep separate from factual graph edges; never render as an established link. |

A separate **status** says whether a claim is established, corroborated, disputed, unverified or refuted.

1. **Connection is not causation.** Shared narratives, proximity in a graph and coinciding interests do not establish operational coordination.
2. **Event, perpetrator, sponsor and impact are distinct claims.** Each needs its own evidence.
3. **Institutional attribution is not a court verdict.** Record the exact decision or statement and its date.
4. **A finding may change.** Corrections, acquittals, new evidence and retractions must remain visible and versioned.
5. **The public graph must not imply guilt by association.** Context and participation edges must be distinguishable from control and financing edges.
6. **No false precision.** Unknown dates, figures, ownership shares and causal links should remain unknown.
7. **Counterevidence matters.** Actively seek credible alternative explanations and contradictory findings.

## How a record is published

AI does the research, the writing and the checks, and the site says so. **No record waits for a person**: what is held back needs a better source or a second check.

1. **Research.** A scheduled task looks for facts and archives them as a numbered source. An archived source is not yet a record.
2. **Import.** `pnpm ingest` turns the proposals of the source into candidates in `data/`, marked `needs_review`. The site does not show them.
3. **Verification.** Another run reopens the sources and looks for contrary evidence. An event, a relationship or an article that passes becomes `ai_verified`. A relationship needs two different AI providers, one that proposes and one that verifies.
4. **Merge.** Every change is a pull request with an evidence diff and mandatory checks. The [`auto-merge.yml` workflow](docs/automation/AUTO_MERGE.md) merges ordinary research after the review. The owner decides on code, rules and automation.
5. **Publication.** The [publication gate](docs/ARCHITECTURE.md) applies the same rules to pages, graphs and downloads.

### Public policy dossiers

Europe is also harmed by its own choices. These longer articles (`POL-NNNN`) judge single measures against a stated goal, compare case studies and propose alternatives with their costs. The owner commissions each one: no scheduled task touches them. The request is published with its opinions, next to the neutral question and to what would have disproved it. A separate AI run tries to refute the text, and the page says which model did it. Rules and planned topics: [docs/POLICY_DOSSIERS.md](docs/POLICY_DOSSIERS.md).

### Statuses

`ai_verified` is never a human approval: the site labels it. `reviewed` is kept for what a person has read. The records of the initial corpus appear as provisional until they are checked. Statements about named people need a specific primary source and an exact legal status: the [person guard](docs/automation/PERSON_GUARD.md) decides what is public.

<!-- generated:tasks -->
| Active scheduled task | Schedule (Europe/Rome) |
| --- | --- |
| Task A — OSINT acquisition and ingest | Every day at 00:30, 01:30, 09:30, 13:30 and 16:30 |
| Task B — Editorial drafting | Every day at 02:00, 03:00, 09:00 and 10:00 |
| Task C — Critical review and verification | Every day at 01:30, 03:30, 04:30, 14:30, 15:30, 16:30 and 20:30 |
| Task C-EXT — Incremental event verification | Every day at 06:30, 08:30, 17:30 and 18:30 |
| Task F — External AI benchmark | Every Sunday at 07:00 |
<!-- /generated:tasks -->

The table is generated from the [task register](docs/automation/TASKS.md). The tasks run in ChatGPT, the checks and the merge on GitHub. The [status page](https://amattis96.github.io/our-enemies-monitor/en/stato/) shows recorded runs and research gaps. The protocols are in [docs/automation](docs/automation/): [acquisition](docs/automation/ACQUISITION.md), [delivery](docs/automation/DELIVERY.md), [events](docs/automation/EVENT_RELEASE.md), [relationships](docs/automation/RELATIONSHIP_RELEASE.md), [two providers](docs/automation/BATCH_RELEASE.md) (a route now closed).

## Open data

Everything published can be downloaded from the [data page](https://amattis96.github.io/our-enemies-monitor/en/data/), with [instructions and citation](https://amattis96.github.io/our-enemies-monitor/en/api/). Under `data/v1/`:

| File | Content |
| --- | --- |
| `vocabulary.json` | Read it first: evidence levels, classes, statuses and reading rules |
| `index.json`, `manifest.json` | Catalog with freshness dates and counts, and the SHA-256 hash of each file |
| `events`, `entities`, `relationships`, `hypotheses`, `sources` | Collections, as `.json` and `.csv` |
| `exposures.json`, `articles.json` | Dependencies, and the published articles |
| `records/<ID>.json` | One published record with its citation and links |
| `graph.json`, `hypotheses-graph.json` | Evidence graph with its caveats, and hypotheses apart |
| `inferences.json` | Inferences that the sources do not support |
| `changes.feed.json` | JSON Feed of the changes |
| `withheld.json` | Records held back, by ID and generic reason only |

A local read-only [MCP server](packages/mcp/README.md) answers AI tools with the same public data. Five [skills](.claude/skills/) guide AI agents: `oem-data` to read and cite the data, `oem-article` to write an investigation, `oem-policy` to write a public policy dossier, `oem-event-review` to check an event, `oem-covers` to manage the article covers.

### Podcast sources

Published articles merged into one Markdown file per kind and language, replaced after every successful CI run on `main` in the [podcast release](https://github.com/amattis96/our-enemies-monitor/releases/tag/podcast): investigations ([it](https://github.com/amattis96/our-enemies-monitor/releases/download/podcast/oem-inchieste.it.md), [en](https://github.com/amattis96/our-enemies-monitor/releases/download/podcast/oem-inchieste.en.md)) and policy dossiers ([it](https://github.com/amattis96/our-enemies-monitor/releases/download/podcast/oem-politiche.it.md), [en](https://github.com/amattis96/our-enemies-monitor/releases/download/podcast/oem-politiche.en.md)). Locally: `pnpm export:podcast [dir]`.

## Architecture

The repository is the only source of truth. A deterministic TypeScript pipeline validates `data/` and builds a static site. **No database, map server or paid service is needed to build or mirror it.**

| Component | Technology |
| --- | --- |
| Runtime and tooling | Node.js 26, pnpm 12, TypeScript 7, Biome 2, Vitest 5 |
| Data | One JSON file per record, Zod 4 schemas exported as JSON Schema |
| Site | Astro 7, React 19 islands, Tailwind CSS 4, [Dossier design system](docs/design/README.md) |
| Graphs and maps | D3 with Natural Earth shapes, drawn as SVG |
| Article covers | [Drawing engine](docs/design/COMPONENTS.md) of the project: it reads title and introduction and draws an SVG at build time |
| Search | Pagefind static index |
| Languages | Italian (canonical) and English, with the translation status of each record |
| Publishing | GitHub Actions and GitHub Pages, portable static output |

```bash
pnpm install
pnpm check        # everything CI runs on code and data
pnpm validate     # data only
pnpm build        # static site in web/dist, with the search index
pnpm preview      # serve the built site
pnpm check:links  # internal links of the built site
pnpm ingest <Fonte_XX.proposals.json>  # dry run of an import
```

Design, data model and rules: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). All the commands and the rules for contributors and agents: [AGENTS.md](AGENTS.md).

## Libraries

The project stands on the work of others. These are all the libraries it uses directly, all free and open source. Thank you to the people who write them.

<!-- generated:libraries -->
| Library | Licence | Use |
| --- | --- | --- |
| [astro](https://astro.build) | MIT | Static site generator |
| [@astrojs/react](https://docs.astro.build) | MIT | React islands in the site |
| [@astrojs/sitemap](https://docs.astro.build) | MIT | Sitemap |
| [@biomejs/biome](https://biomejs.dev) | MIT OR Apache-2.0 | Lint and formatting |
| [circle-flags](https://github.com/HatScripts/circle-flags) | MIT | Small country flags of the atlas |
| [csv-parse](https://csv.js.org/parse) | MIT | Reading of the original CSV files |
| [d3-contour](https://d3js.org/d3-contour) | ISC | Contour lines of the article covers |
| [d3-delaunay](https://d3js.org/d3-delaunay) | ISC | Meshes and mosaics of the article covers |
| [d3-force](https://d3js.org/d3-force) | ISC | Layout of the network graphs |
| [d3-geo](https://d3js.org/d3-geo) | ISC | Map projection of the atlas |
| [d3-selection](https://d3js.org/d3-selection) | ISC | Interaction with graphs and maps |
| [d3-transition](https://d3js.org/d3-transition) | ISC | Movement of graphs and maps |
| [d3-zoom](https://d3js.org/d3-zoom) | ISC | Zoom of graphs and maps |
| [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser) | MIT | Checks on the XML exports |
| [@fontsource-variable/ibm-plex-sans](https://fontsource.org/fonts/ibm-plex-sans) | OFL-1.1 | Interface typeface (IBM Plex Sans) |
| [@fontsource-variable/newsreader](https://fontsource.org/fonts/newsreader) | OFL-1.1 | Reading typeface (Newsreader) |
| [@fontsource/ibm-plex-mono](https://fontsource.org/fonts/ibm-plex-mono) | OFL-1.1 | Typeface of codes (IBM Plex Mono) |
| [micromark](https://github.com/micromark/micromark) | MIT | Markdown of the articles |
| [micromark-extension-gfm](https://github.com/micromark/micromark-extension-gfm) | MIT | Tables and links in Markdown |
| [pagefind](https://pagefind.app) | MIT | Search in the site |
| [react](https://react.dev) | MIT | Interactive parts of the site |
| [react-dom](https://react.dev) | MIT | Interactive parts of the site |
| [sharp](https://sharp.pixelplumbing.com) | Apache-2.0 | Checks on the rendered article covers (with libvips, LGPL-3.0) |
| [simplex-noise](https://github.com/jwagner/simplex-noise.js) | MIT | Terrain and texture of the article covers |
| [svgo](https://svgo.dev) | MIT | Smaller SVG in the article covers |
| [tailwindcss](https://tailwindcss.com) | MIT | Styles |
| [@tailwindcss/vite](https://tailwindcss.com) | MIT | Tailwind in the site build |
| [three](https://threejs.org) | MIT | Geometry and camera of the article covers |
| [topojson-client](https://github.com/topojson/topojson-client) | ISC | Reading of the map shapes |
| [typescript](https://www.typescriptlang.org) | Apache-2.0 | Type checking |
| [vitest](https://vitest.dev) | MIT | Tests |
| [world-atlas](https://github.com/topojson/world-atlas) | ISC | Country shapes, from Natural Earth (public domain) |
| [yaml](https://eemeli.org/yaml) | ISC | Front matter of the articles |
| [zod](https://zod.dev) | MIT | Data model and validation |
| [@types/*](https://github.com/DefinitelyTyped/DefinitelyTyped) | MIT | Type definitions of the libraries above |
<!-- /generated:libraries -->

The libraries that draw and check the article covers work only during the build: readers receive none of their code. `pnpm check:readme` keeps this table equal to `package.json`.

## Where the project stands

**Working today:** the portal in two languages, the research and publication cycle, open data, country pages, case files, corrections and the local MCP server. The December 2026 programme is closed: results, measured error rate and limits are in the [final report](docs/programme/RAPPORTO.md) (in Italian).

**Still open:**

- Acceptance of the investigative engine: of its 44 packages 6 are completed, 33 wait for acceptance, 4 are blocked and 1 is deferred ([progress](docs/roadmap/progress/)).
- A public MCP server and a GitHub App in place of the personal token used for merges.
- A private address for corrections: for now use the [public form](https://github.com/amattis96/our-enemies-monitor/issues/new?template=correction.yml) without personal data.
- People accused or convicted without a final judgment: new cases stay withheld until a legal opinion.
- Human review of the English translations and of the queues of [mentions](docs/audit/mentions/) and [inferences](docs/audit/inferences/). It improves the archive and blocks no publication.

Milestones: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#milestones).

## Contributing and corrections

Documented additions, competing interpretations, corrections and code are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Include the primary sources, the records affected, what is known and what is inferred, and any contrary evidence.

Please do not submit unsupported allegations, personal data without a legitimate research basis, or speculative links as confirmed relationships. Give a person's legal or procedural status exactly.

## Independence and limitations

This project is an analytical and research tool, **not an official EU, NATO, intelligence, judicial or fact-checking body**. Its evidence levels are editorial classifications, not judicial findings or calibrated probabilities. The archive is selective and may contain errors, including errors made by the AI models that maintain it. A missing relationship is not proof of absence, and a hypothesis is not an established fact.

## Licensing: software and open research data

Our Enemies Monitor is intended to be **freely reproducible, forkable, redistributable, self-hostable and reusable for independent research**, including commercial uses.

- **Software:** [MIT License](LICENSE) (`SPDX: MIT`). Covers project-owned executable code, scripts, web app and automation workflows. Redistributors must retain the MIT copyright and license notices.
- **Original research, datasets and documentation:** [CC0 1.0 Universal Public Domain Dedication](LICENSE-DATA.md) (`SPDX: CC0-1.0`). To the extent the project's contributors hold the relevant rights, original analytical text, project-created structured records, compilations, annotations, original translations and documentation are dedicated to the public domain worldwide, with no mandatory attribution or share-alike condition.

CC0 covers the project's own rights only. **Third-party newspaper articles, source excerpts, images, external datasets, basemaps and other externally authored materials are not automatically relicensed.** Their original copyrights, licenses, privacy rights and other legal restrictions remain applicable. See [LICENSE-DATA.md](LICENSE-DATA.md) for the scope and exclusions.

Anyone may fork the repository, publish an independently hosted mirror, and build new analyses on project-created data. Retaining provenance, citations, warnings, corrections and modification history is **strongly encouraged for research integrity**, without adding restrictions to the CC0-dedicated material.

This project does not guarantee that an external mirror is accurate, current or endorsed by its original authors.

---

*Our Enemies Monitor: investigate the links, preserve the evidence, distinguish what is known from what is inferred.*
