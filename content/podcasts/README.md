# Article companion podcasts

Each JSON file in this directory registers one podcast episode linked to a
published editorial article (`content/articles/<ID>.it.md`), without modifying
the frozen article text or its translation hashes.

- **File name**: `<ARTICLE_ID>.<lang>.json` (e.g. `POL-0001.it.json`).
- **Schema**: `schemas/podcast.schema.json` (`src/model/podcast.ts`).
- **Audio binaries**: hosted outside Git in the `podcast-audio` GitHub Release
  (`https://github.com/amattis96/our-enemies-monitor/releases/download/podcast-audio/<ARTICLE_ID>.<lang>.m4a`).
- **Validation**: `pnpm validate:articles` (included in `pnpm check`).

## Adding a new episode

1. Upload the audio file to the `podcast-audio` release:
   `gh release upload podcast-audio <ARTICLE_ID>.<lang>.m4a --clobber`
2. Compute duration (`afinfo` or `ffprobe`), exact byte size (`stat`) and
   `sha256` (`shasum -a 256`).
3. Run `pnpm articles:hash <ID>` **on the commit whose text went to the generator**
   and copy the `podcast_text` value of that language.
4. Create `content/podcasts/<ARTICLE_ID>.<lang>.json` with those values,
   `generated_by` credits (e.g. `"Gemini Notebook"`) and the article's
   `updated ?? date` in `article_updated`, and
   `source_text: { lang, hash, basis: "recorded" }`. If nobody knows which text was
   used, leave `source_text` out: never copy the current hash as if it were proof.
5. Run `pnpm check` and verify the article page in a browser.

## When the article changes

`source_text` is the fingerprint of title, summary and body in the language given to
the generator. The summary counts as readers see it, without record codes in brackets,
so the value can differ from the `source_hash` of the translation. A dossier adds its policy texts and verdicts. The state is worked out
at every build, never stored:

| State | When | On the site |
| --- | --- | --- |
| `current` | The fingerprint matches the published text | Plays |
| `unverifiable` | No `source_text`, and the dates show no later change | Plays, and the details say so |
| `outdated` | The fingerprint differs, or without one the article has a later date | No player, card label, filter entry or `AudioObject`. A notice takes the place of the player, and `articles.json` lists it in `suspended_podcasts` without the audio address |

- An outdated episode is a **warning**, never an error: a correction of the article is
  published at once, without touching this directory.
- A new translation does not change the state of an episode made from the Italian text.
- To bring it back, make the audio again and update the whole record (hash, size,
  duration, date and `source_text`). Do not change only the fingerprint.
- `current` says which text was used. It does not say that the audio is accurate:
  no episode is `ai_verified`.
- The file stays in the `podcast-audio` release, where its address still works. Delete
  it there by hand if a correction makes it harmful.

## Episodes registered before `source_text`

Both are `reconstructed` from the public history, on 2 January 2027:

- **ART-0118** (`de2d1080ecd2dc23`): one Italian text was ever published (#322, merged on
  31 December 2026 at 08:04 UTC). The audio was made on 2 January 2027.
- **POL-0001** (`bd3aeb753ca37c23`): the record already declared the version updated on
  1 January 2027. Only one published text has that date (#364, merged on 1 January at
  20:43 UTC, the version before has none). The audio was made the next day.

The history shows the published text at that time. It cannot show the file that was
really loaded in the generator, which is why the basis is not `recorded`.
