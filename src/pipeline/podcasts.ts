import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  type Article,
  PodcastEpisode,
  type PodcastSourceText,
  type PodcastTextStatus,
} from "../model/index.ts";
import { plainSummary } from "../site/articles.ts";
import { repoPath } from "./paths.ts";
import { sourceHash, targetHash } from "./translations.ts";
import type { Issue } from "./validate.ts";

/**
 * Companion podcast metadata lives in `content/podcasts/<ARTICLE_ID>.<lang>.json`.
 * Validation never throws for content problems: every issue is collected so one
 * run reports everything at once.
 */
export const PODCASTS_DIR = repoPath("content/podcasts");

/**
 * Fingerprint of the article text in one language, as readers see it. It works like
 * the hashes of the translation, but on the plain summary: the file and the public
 * article, which has lost the record codes there, must give the same value.
 * A dossier adds its verdicts, which are codes and not texts.
 * Null when the article has no text in that language.
 */
export function podcastTextHash(
  { title, summary, body, policy }: Article,
  lang: PodcastSourceText["lang"],
): string | null {
  if (body[lang] === undefined) return null;
  const shown = {
    it: plainSummary(summary.it),
    ...(summary.en !== undefined && { en: plainSummary(summary.en) }),
  };
  const record = { title, summary: shown, body, ...(policy && { policy }) };
  const text = lang === "it" ? sourceHash(record) : targetHash(record);
  if (!policy) return text;
  const verdicts = policy.measures.map((m) => [m.verdict, (m.effects ?? []).map((e) => e.verdict)]);
  return createHash("sha256")
    .update(JSON.stringify([text, verdicts]))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Does the episode still match the article? Only the text it was made from counts,
 * so a new translation does not touch an Italian episode. Without that reference a
 * later article date shows that it is outdated; nothing can show that it is current.
 */
export function podcastTextStatus(
  episode: PodcastEpisode,
  article: Article | undefined,
): PodcastTextStatus {
  if (!article) return "unverifiable";
  const { source_text: source, article_updated: declared } = episode;
  if (source) return source.hash === podcastTextHash(article, source.lang) ? "current" : "outdated";
  return declared !== null && declared < (article.updated ?? article.date)
    ? "outdated"
    : "unverifiable";
}

export type PodcastFile = { path: string; text: string };

export function readPodcastFiles(dir = PODCASTS_DIR): PodcastFile[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => ({
      path: `content/podcasts/${name}`,
      text: readFileSync(path.join(dir, name), "utf8"),
    }));
}

export type PodcastValidation = { podcasts: PodcastEpisode[]; issues: Issue[] };

const PODCAST_FILENAME = /^(?:ART-(?:\d{4}|DEMO-\d{3})|POL-\d{4})\.(it|en)\.json$/;

export function validatePodcastFiles(
  files: readonly PodcastFile[],
  articles: readonly Article[],
): PodcastValidation {
  const issues: Issue[] = [];
  const podcasts: PodcastEpisode[] = [];
  const articleById = new Map(articles.map((article) => [article.id, article]));
  const seen = new Set<string>();

  for (const file of files) {
    const base = path.basename(file.path);
    if (!PODCAST_FILENAME.test(base)) {
      issues.push({
        severity: "error",
        file: file.path,
        message: "filename must match <ARTICLE_ID>.<it|en>.json",
      });
      continue;
    }

    let raw: unknown;
    try {
      raw = JSON.parse(file.text);
    } catch (err) {
      issues.push({
        severity: "error",
        file: file.path,
        message: `invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    const parsed = PodcastEpisode.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        issues.push({
          severity: "error",
          file: file.path,
          message: `${issue.path.join(".") || "root"}: ${issue.message}`,
        });
      }
      continue;
    }

    const episode = parsed.data;
    const expectedName = `${episode.article_id}.${episode.lang}.json`;
    if (base !== expectedName) {
      issues.push({
        severity: "error",
        file: file.path,
        message: `filename "${base}" does not match "${expectedName}"`,
      });
    }

    const key = `${episode.article_id}:${episode.lang}`;
    if (seen.has(key)) {
      issues.push({
        severity: "error",
        file: file.path,
        message: `duplicate podcast episode for ${episode.article_id} (${episode.lang})`,
      });
      continue;
    }
    seen.add(key);

    if (!episode.audio_url.startsWith("https://")) {
      issues.push({
        severity: "error",
        file: file.path,
        message: "audio_url must use https://",
      });
    }

    if (episode.generated_by.kind === "ai" && !episode.generated_by.tool) {
      issues.push({
        severity: "error",
        file: file.path,
        message: "AI-generated podcasts must name the generation tool in generated_by.tool",
      });
    }

    const article = articleById.get(episode.article_id);
    if (!article) {
      issues.push({
        severity: "error",
        file: file.path,
        message: `article_id "${episode.article_id}" does not exist in content/articles/`,
      });
    } else if (article.fixture) {
      issues.push({
        severity: "error",
        file: file.path,
        message: `podcast cannot be attached to fixture article "${episode.article_id}"`,
      });
    } else {
      // Never an error: a correction of the article must not wait for new audio.
      const status = podcastTextStatus(episode, article);
      if (status !== "current")
        issues.push({
          severity: "warning",
          file: file.path,
          message:
            status === "outdated"
              ? "the article changed after this episode: playback is suspended until the audio is made again"
              : "no source_text: the text this episode was made from cannot be verified",
        });
    }

    podcasts.push(episode);
  }

  return { podcasts, issues };
}
