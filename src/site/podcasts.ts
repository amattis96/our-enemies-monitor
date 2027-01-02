import type { Article, Language, PodcastEpisode, PodcastMimeType } from "../model/index.ts";
import { podcastTextStatus, readPodcastFiles, validatePodcastFiles } from "../pipeline/podcasts.ts";
import { choose } from "./i18n.ts";
import { SITE_NAME } from "./page-metadata.ts";

/**
 * Public podcast projection: only episodes attached to published, non-fixture
 * articles are exposed on pages, JSON-LD and `data/v1/articles.json`.
 */

export function loadPublishedPodcasts(publishedArticles: readonly Article[]): PodcastEpisode[] {
  const publicIds = new Set(publishedArticles.filter((a) => !a.fixture).map((a) => a.id));
  if (publicIds.size === 0) return [];
  const { podcasts } = validatePodcastFiles(readPodcastFiles(), publishedArticles);
  return podcasts.filter((episode) => publicIds.has(episode.article_id));
}

/**
 * Episodes split by what the public may play. An outdated one keeps its record
 * but leaves the player, cards, filter and structured data until it is made again.
 */
export function splitPodcasts(
  episodes: readonly PodcastEpisode[],
  articles: readonly Article[],
): { playable: PodcastEpisode[]; suspended: PodcastEpisode[] } {
  const byId = new Map(articles.map((article) => [article.id, article]));
  const outdated = (ep: PodcastEpisode) =>
    podcastTextStatus(ep, byId.get(ep.article_id)) === "outdated";
  return {
    playable: episodes.filter((ep) => !outdated(ep)),
    suspended: episodes.filter(outdated),
  };
}

/** Group published podcast episodes by article ID. */
export function podcastsByArticle(
  episodes: readonly PodcastEpisode[],
): Map<string, PodcastEpisode[]> {
  const map = new Map<string, PodcastEpisode[]>();
  for (const episode of episodes) {
    const list = map.get(episode.article_id) ?? [];
    list.push(episode);
    map.set(episode.article_id, list);
  }
  return map;
}

/**
 * Pick the best episode for the page language: exact language match first,
 * otherwise fall back to the first available episode (e.g. Italian on `/en/`)
 * and flag `differentLanguage: true` so the UI shows a clear language badge.
 */
export function pickPodcastEpisode(
  episodes: readonly PodcastEpisode[],
  lang: Language,
): { episode: PodcastEpisode; differentLanguage: boolean } | null {
  if (episodes.length === 0) return null;
  const exact = episodes.find((ep) => ep.lang === lang);
  if (exact) return { episode: exact, differentLanguage: false };
  const fallback = episodes[0]!;
  return { episode: fallback, differentLanguage: fallback.lang !== lang };
}

/** Rounded minutes for compact badges (e.g. `28 min`). */
export function podcastMinutes(durationSeconds: number): number {
  return Math.max(1, Math.round(durationSeconds / 60));
}

/** Clock format for player readouts (`27:49` or `1:04:12`). */
export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** ISO-8601 duration for schema.org `AudioObject` (e.g. `PT27M49S`). */
export function isoDuration(totalSeconds: number): string {
  const safe = Math.max(1, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `PT${hours > 0 ? `${hours}H` : ""}${minutes > 0 ? `${minutes}M` : ""}${seconds > 0 ? `${seconds}S` : ""}`;
}

/** Human-readable file size (e.g. `19,4 MB` in Italian, `19.4 MB` in English). */
export function formatFileSize(bytes: number, lang: Language): string {
  const mb = bytes / (1024 * 1024);
  const formatted = mb >= 10 ? mb.toFixed(1) : mb.toFixed(2);
  return `${lang === "it" ? formatted.replace(".", ",") : formatted} MB`;
}

/** Short file format label for badges and download buttons. */
export function podcastFormatLabel(mimeType: PodcastMimeType): string {
  switch (mimeType) {
    case "audio/mp4":
      return "M4A";
    case "audio/mpeg":
      return "MP3";
    case "audio/ogg":
      return "OGG";
    case "audio/webm":
      return "WEBM";
  }
}

/**
 * What the system shows while an episode plays outside the page (lock screen,
 * notification centre): the article, the site and, as the album, that AI made it.
 */
export function podcastMediaMetadata(
  episode: PodcastEpisode,
  articleTitle: string,
  artworkUrl: string,
  lang: Language,
): MediaMetadataInit {
  const { kind } = episode.generated_by;
  const origin =
    kind === "ai"
      ? choose(lang, " · Generato con IA", " · AI-generated")
      : kind === "hybrid"
        ? choose(lang, " · Prodotto con supporto IA", " · Produced with AI support")
        : "";
  return {
    title: articleTitle,
    artist: SITE_NAME,
    album: `Podcast${origin}`,
    artwork: [{ src: artworkUrl, sizes: "1024x1024", type: "image/jpeg" }],
  };
}

/** Suggested download filename, e.g. `POL-0001-podcast.it.m4a`. */
export function podcastDownloadName(episode: PodcastEpisode): string {
  const ext = podcastFormatLabel(episode.mime_type).toLowerCase();
  return `${episode.article_id}-podcast.${episode.lang}.${ext}`;
}
