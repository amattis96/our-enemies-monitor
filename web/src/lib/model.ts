import { readEpisodeRegistry } from "../../../src/editorial/episodes.ts";
import { readInferenceRegistry } from "../../../src/editorial/inferences.ts";
import type { InvestigationUpdate } from "../../../src/editorial/investigation-updates.ts";
import type { Article, Language, PodcastEpisode } from "../../../src/model/index.ts";
import { articleBacklinks, loadPublishedArticles } from "../../../src/site/articles.ts";
import { type CountryPage, countryPages } from "../../../src/site/countries.ts";
import { type ArticleCover, articleCovers } from "../../../src/site/cover-choice.ts";
import { buildDossiers, type Dossier } from "../../../src/site/episodes.ts";
import {
  buildManifest,
  type ExportFile,
  exportFiles,
  type Manifest,
} from "../../../src/site/exports.ts";
import { type CounterInferenceAudit, counterInferenceAudit } from "../../../src/site/inferences.ts";
import {
  loadPublishedPodcasts,
  pickPodcastEpisode,
  podcastsByArticle,
  splitPodcasts,
} from "../../../src/site/podcasts.ts";
import { type PublicationReport, publicationReport } from "../../../src/site/publication.ts";
import { buildReadModel, loadReadModel, type ReadModel } from "../../../src/site/read-model.ts";
import { buildTraces, type Trace } from "../../../src/site/trace.ts";

let publication: PublicationReport | undefined;
let model: ReadModel | undefined;
let articles: Article[] | undefined;
let podcasts: ReturnType<typeof splitPodcasts> | undefined;
let podcastsMap: Map<string, PodcastEpisode[]> | undefined;
let covers: Promise<Map<string, ArticleCover>> | undefined;
let backlinks: Map<string, Article[]> | undefined;
let inferences: CounterInferenceAudit | undefined;
let traces: Trace[] | undefined;
let dossiers: Dossier[] | undefined;

/** The authoritative report retains accounting from the validated canonical dataset. */
export function getPublication(): PublicationReport {
  publication ??= publicationReport(loadReadModel().dataset);
  return publication;
}

/** Published reviews of a hypothesis, newest first. */
export const updatesFor = (hypothesisId: string): InvestigationUpdate[] =>
  getPublication().investigation_updates.filter((u) => u.hypothesis === hypothesisId);

/** The read model, loaded and validated once per build. */
export function getModel(): ReadModel {
  model ??= buildReadModel(getPublication().dataset, undefined, getPublication().evaluated_on);
  return model;
}

/** Public editorial articles (validated, publication gate applied), newest first. */
export function getArticles(): Article[] {
  articles ??= loadPublishedArticles(loadReadModel().dataset);
  return articles;
}

/** Public podcast episodes that may be played, attached to published articles. */
export function getPodcasts(): PodcastEpisode[] {
  podcasts ??= splitPodcasts(loadPublishedPodcasts(getArticles()), getArticles());
  return podcasts.playable;
}

/** The article had an episode, but its text changed after it and no other one can be played. */
export function podcastSuspended(articleId: string): boolean {
  const playable = getPodcasts().some((episode) => episode.article_id === articleId);
  return !playable && !!podcasts?.suspended.some((episode) => episode.article_id === articleId);
}

/** Podcast episode for an article in the requested language (or fallback with flag). */
export function podcastForArticle(
  articleId: string,
  lang: Language,
): { episode: PodcastEpisode; differentLanguage: boolean } | null {
  podcastsMap ??= podcastsByArticle(getPodcasts());
  return pickPodcastEpisode(podcastsMap.get(articleId) ?? [], lang);
}

/** Covers of the public articles, chosen together so that none looks like another. */
export function getCovers(): Promise<Map<string, ArticleCover>> {
  covers ??= articleCovers(getArticles(), getPublication().dataset.events);
  return covers;
}

/** Public articles that link a record ID. */
export function articlesLinking(id: string): Article[] {
  backlinks ??= articleBacklinks(getArticles());
  return backlinks.get(id) ?? [];
}

/** B15 counter-inference audit of the public graph, computed once per build. */
export function getInferenceAudit(): CounterInferenceAudit {
  inferences ??= counterInferenceAudit(readInferenceRegistry(), getModel());
  return inferences;
}

/** B16 traces of the sensitive pairs (hypothesis endpoints), computed once per build. */
export function getTraces(): Trace[] {
  traces ??= buildTraces(readInferenceRegistry(), getModel(), getInferenceAudit());
  return traces;
}

let countries: CountryPage[] | undefined;

/** Pages of the 27 EU member states, computed once per build. */
export function getCountries(): CountryPage[] {
  countries ??= countryPages(getModel());
  return countries;
}

/** N3 dossiers: episodes with at least two public phases. */
export function getDossiers(): Dossier[] {
  dossiers ??= buildDossiers(readEpisodeRegistry(), getModel());
  return dossiers;
}

let exported: { files: ExportFile[]; manifest: Manifest } | undefined;

/** The `data/v1` files and their manifest, built once per build from the public projection. */
export function getExports(): { files: ExportFile[]; manifest: Manifest } {
  if (!exported) {
    const files = exportFiles(
      getPublication(),
      undefined,
      undefined,
      undefined,
      undefined,
      getArticles(),
    );
    exported = { files, manifest: buildManifest(getPublication(), files) };
  }
  return exported;
}
