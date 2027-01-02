import { describe, expect, it } from "vitest";
import type { Article, Dataset, PodcastEpisode } from "../src/model/index.ts";
import {
  articleSourceHash,
  readArticleFiles,
  validateArticleFiles,
} from "../src/pipeline/articles.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import {
  podcastTextHash,
  podcastTextStatus,
  readPodcastFiles,
  validatePodcastFiles,
} from "../src/pipeline/podcasts.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { publishedArticles } from "../src/site/articles.ts";
import { articleJsonLd } from "../src/site/jsonld.ts";
import { buildArticlesIndex } from "../src/site/packages.ts";
import {
  formatDurationClock,
  formatFileSize,
  isoDuration,
  pickPodcastEpisode,
  podcastDownloadName,
  podcastMediaMetadata,
  podcastMinutes,
  splitPodcasts,
} from "../src/site/podcasts.ts";
import { publishedDataset } from "../src/site/publication.ts";

const sampleArticle: Article = {
  id: "POL-0001",
  fixture: false,
  title: { it: "Titolo", en: "Title" },
  summary: { it: "Sintesi breve", en: "Short summary" },
  body: { it: "## Sezione\n\nTesto.", en: "## Section\n\nText." },
  date: "2026-12-31",
  updated: "2027-01-01",
  generated_by: { kind: "ai", tool: "Claude Code", run_date: "2026-12-31" },
  links: { events: [], entities: [], relationships: [], hypotheses: [] },
  references: [
    {
      url: "https://example.org/report.pdf",
      title: "Report",
      publisher: "Example",
      published: "2026",
      accessed: "2026-12-31",
    },
  ],
  review: { status: "reviewed", notes: [] },
};

const sampleEpisode: PodcastEpisode = {
  article_id: "POL-0001",
  lang: "it",
  audio_url:
    "https://github.com/amattis96/our-enemies-monitor/releases/download/podcast-audio/POL-0001.it.m4a",
  mime_type: "audio/mp4",
  duration_seconds: 1669,
  size_bytes: 20346183,
  sha256: "46aff5e0af802113b387427d507417f5908e7598855f8957914b957e9de566a2",
  generated_by: { kind: "ai", tool: "Gemini Notebook", date: "2027-01-02" },
  article_updated: "2027-01-01",
};

const emptyDataset: Dataset = {
  events: [],
  entities: [],
  relationships: [],
  hypotheses: [],
  sources: [],
  exposures: [],
};

describe("article companion podcasts", () => {
  it("validates the committed content/podcasts/ metadata files", () => {
    const files = readPodcastFiles();
    expect(files.length).toBeGreaterThanOrEqual(2);
    const { articles } = validateArticleFiles(readArticleFiles(), emptyDataset);
    const { podcasts, issues } = validatePodcastFiles(files, articles);
    // An outdated episode only warns: this test must never hold back a correction.
    expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
    expect(podcasts.some((p) => p.article_id === "POL-0001" && p.lang === "it")).toBe(true);
    expect(podcasts.some((p) => p.article_id === "ART-0118" && p.lang === "it")).toBe(true);
  });

  it("rejects mismatched filenames, non-https URLs, missing AI tools, and unknown articles", () => {
    const { issues } = validatePodcastFiles(
      [
        {
          path: "content/podcasts/POL-0001.en.json",
          text: JSON.stringify(sampleEpisode),
        },
        {
          path: "content/podcasts/ART-0001.it.json",
          text: JSON.stringify({
            ...sampleEpisode,
            article_id: "ART-0001",
            audio_url: "http://example.org/test.m4a",
            generated_by: { kind: "ai", tool: null, date: "2027-01-02" },
          }),
        },
      ],
      [sampleArticle],
    );
    const messages = issues.map((i) => i.message);
    expect(messages.some((m) => m.includes("does not match"))).toBe(true);
    expect(messages.some((m) => m.includes("https://"))).toBe(true);
    expect(messages.some((m) => m.includes("generated_by.tool"))).toBe(true);
    expect(messages.some((m) => m.includes("does not exist"))).toBe(true);
  });

  it("picks exact language first and flags fallback language", () => {
    expect(pickPodcastEpisode([], "it")).toBeNull();
    expect(pickPodcastEpisode([sampleEpisode], "it")).toEqual({
      episode: sampleEpisode,
      differentLanguage: false,
    });
    expect(pickPodcastEpisode([sampleEpisode], "en")).toEqual({
      episode: sampleEpisode,
      differentLanguage: true,
    });
  });

  it("formats duration, ISO-8601 duration, file size, and download filename", () => {
    expect(podcastMinutes(1669)).toBe(28);
    expect(formatDurationClock(1669)).toBe("27:49");
    expect(formatDurationClock(3661)).toBe("1:01:01");
    expect(isoDuration(1669)).toBe("PT27M49S");
    expect(formatFileSize(20346183, "it")).toBe("19,4 MB");
    expect(formatFileSize(20346183, "en")).toBe("19.4 MB");
    expect(podcastDownloadName(sampleEpisode)).toBe("POL-0001-podcast.it.m4a");
  });

  it("includes AudioObject in article JSON-LD and podcasts in articles.json", () => {
    const ld = articleJsonLd({
      siteUrl: "https://example.org",
      lang: "en",
      pageUrl: "https://example.org/en/articles/POL-0001/",
      article: sampleArticle,
      podcast: sampleEpisode,
    });
    expect(ld?.associatedMedia).toMatchObject({
      "@type": "AudioObject",
      encodingFormat: "audio/mp4",
      duration: "PT27M49S",
      inLanguage: "it",
    });

    const index = buildArticlesIndex([sampleArticle], emptyDataset, "v1", [sampleEpisode]);
    expect(index.articles[0]?.podcasts).toHaveLength(1);
    expect(index.articles[0]?.podcasts?.[0]?.generated_by.tool).toBe("Gemini Notebook");
  });
});

describe("player of the system", () => {
  it("names the article and the site, and keeps the AI label", () => {
    const shown = podcastMediaMetadata(sampleEpisode, "Titolo", "/og/POL-0001-square.jpg", "it");
    expect(shown).toMatchObject({
      title: "Titolo",
      artist: "Our Enemies Monitor",
      album: "Podcast · Generato con IA",
    });
    expect(shown.artwork?.[0]?.src).toBe("/og/POL-0001-square.jpg");
  });
});

describe("text version of an episode", () => {
  const made = (lang: "it" | "en", article: Article = sampleArticle): PodcastEpisode => ({
    ...sampleEpisode,
    source_text: { lang, hash: podcastTextHash(article, lang) ?? "", basis: "recorded" },
  });
  const edit = (change: Partial<Article>): Article => ({ ...sampleArticle, ...change });
  const { title, summary, body } = sampleArticle;

  it("uses the fingerprint of the translations", () => {
    expect(podcastTextHash(sampleArticle, "it")).toBe(
      articleSourceHash({ title: title.it, summary: summary.it, body: body.it }),
    );
  });

  it("follows title, summary and body in the language it was made from", () => {
    const italian = {
      title: edit({ title: { ...title, it: "Altro" } }),
      summary: edit({ summary: { ...summary, it: "Altro" } }),
      body: edit({ body: { ...body, it: "Altro" } }),
    };
    expect(podcastTextStatus(made("it"), sampleArticle)).toBe("current");
    for (const [part, article] of Object.entries(italian)) {
      expect(podcastTextStatus(made("it"), article), part).toBe("outdated");
      expect(podcastTextStatus(made("en"), article), part).toBe("current");
    }
    const translation = edit({ title: { ...title, en: "New" }, body: { ...body, en: "New" } });
    expect(podcastTextStatus(made("it"), translation)).toBe("current");
    expect(podcastTextStatus(made("en"), translation)).toBe("outdated");
    expect(podcastTextStatus(made("en"), edit({ body: { it: body.it } }))).toBe("outdated");
  });

  // The site removes record codes from summaries: ART-0118 was suspended by mistake for this.
  it("gives the file and the public article the same fingerprint", () => {
    const { dataset } = validateDataFiles(readDataFiles());
    const { articles } = validateArticleFiles(readArticleFiles(), dataset);
    const shown = publishedArticles(articles, publishedDataset(dataset));
    expect(shown.length).toBeGreaterThan(0);
    for (const article of shown) {
      const file = articles.find(({ id }) => id === article.id) as Article;
      for (const lang of ["it", "en"] as const)
        expect(podcastTextHash(article, lang), article.id).toBe(podcastTextHash(file, lang));
    }
  }, 30_000);

  it("does not count a new date alone as a new text", () => {
    expect(podcastTextStatus(made("it"), edit({ updated: "2027-02-01" }))).toBe("current");
  });

  it("covers the verdicts of a dossier, which are not texts", () => {
    const { articles } = validateArticleFiles(readArticleFiles(), emptyDataset);
    const dossier = articles.find((article) => article.id === "POL-0001");
    const [first, ...rest] = dossier?.policy?.measures ?? [];
    if (!dossier?.policy || !first) throw new Error("POL-0001 has no measures");
    const verdict = first.verdict === "mixed" ? "not_demonstrable" : "mixed";
    const changed = {
      ...dossier,
      policy: { ...dossier.policy, measures: [{ ...first, verdict }, ...rest] },
    } satisfies Article;
    expect(podcastTextStatus(made("it", dossier), dossier)).toBe("current");
    expect(podcastTextStatus(made("it", dossier), changed)).toBe("outdated");
  });

  it("never calls an episode current without its source text", () => {
    expect(podcastTextStatus(sampleEpisode, sampleArticle)).toBe("unverifiable");
    expect(podcastTextStatus({ ...sampleEpisode, article_updated: null }, sampleArticle)).toBe(
      "unverifiable",
    );
    expect(podcastTextStatus(sampleEpisode, edit({ updated: "2027-01-02" }))).toBe("outdated");
  });

  it("lets a correction through and suspends the audio everywhere", () => {
    const corrected = edit({ body: { ...body, it: "## Sezione\n\nTesto corretto." } });
    const episode = made("it");
    const { podcasts, issues } = validatePodcastFiles(
      [{ path: "content/podcasts/POL-0001.it.json", text: JSON.stringify(episode) }],
      [corrected],
    );
    expect(podcasts).toHaveLength(1);
    expect(issues.map((issue) => issue.severity)).toEqual(["warning"]);
    expect(splitPodcasts([episode], [corrected])).toEqual({ playable: [], suspended: [episode] });

    const ld = articleJsonLd({
      siteUrl: "https://example.org",
      lang: "it",
      pageUrl: "https://example.org/articles/POL-0001/",
      article: corrected,
      podcast: episode,
    });
    expect(ld).not.toHaveProperty("associatedMedia");

    const [entry] = buildArticlesIndex([corrected], emptyDataset, "v1", [episode]).articles;
    expect(entry).not.toHaveProperty("podcasts");
    expect(entry?.suspended_podcasts?.[0]).toMatchObject({
      sha256: episode.sha256,
      text_status: "outdated",
    });
    expect(JSON.stringify(entry)).not.toContain(episode.audio_url);
  });
});
