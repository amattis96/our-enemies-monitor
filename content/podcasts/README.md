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
3. Create `content/podcasts/<ARTICLE_ID>.<lang>.json` with those values,
   `generated_by` credits (e.g. `"Gemini Notebook"`) and the article's
   `updated ?? date` in `article_updated`.
4. Run `pnpm check` and verify the article page in a browser.
