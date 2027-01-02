import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { type InferenceRegistry, readInferenceRegistry } from "../editorial/inferences.ts";
import {
  type Article,
  COLLECTION_NAMES,
  type Dataset,
  type PodcastEpisode,
} from "../model/index.ts";
import { mentionsAny } from "../persons/gate.ts";
import { REPO_ROOT, SCHEMAS_DIR } from "../pipeline/paths.ts";
import { summarize } from "../pipeline/validate.ts";
import { loadPublishedArticles } from "./articles.ts";
import { collectionCsvs } from "./csv.ts";
import { type DataCommit, dataHistory } from "./history.ts";
import { counterInferenceAudit } from "./inferences.ts";
import { buildMetadataFiles } from "./metadata.ts";
import { buildArticlesIndex, buildChangesFeed, buildRecordPackages } from "./packages.ts";
import { loadPublishedPodcasts } from "./podcasts.ts";
import { type PublicationReport, publicationReport, publicRegistry } from "./publication.ts";
import { buildReadModel, evidenceGraph, hypothesisGraph, loadReadModel } from "./read-model.ts";
import { type ArchivedResearch, archivedResearch } from "./research.ts";
import { buildVocabulary } from "./vocabulary.ts";

/**
 * Downloadable data exports published under `data/v1/`. Content is
 * deterministic for a given commit (no build timestamps), so a mirror built
 * from the same commit publishes byte-identical files and digests. The one
 * exception are statements on persons, whose checks expire by day: set
 * `OEM_PUBLICATION_DAY` to reproduce an earlier build.
 */
export type ExportFile = { path: string; text: string };

export const EXPORT_VERSION = "v1";

function reportOf(input: Dataset | PublicationReport): PublicationReport {
  return "kind" in input ? input : publicationReport(input);
}

/** Commit identity of the export: derived from Git, never from the wall clock. */
export type ExportCommit = { commit: string | null; commit_date: string | null };

let cachedCommit: ExportCommit | undefined;
export function exportCommit(): ExportCommit {
  cachedCommit ??= {
    commit: gitValue(["rev-parse", "HEAD"]) ?? process.env.GITHUB_SHA ?? null,
    commit_date: gitValue(["log", "-1", "--format=%cI"]),
  };
  return cachedCommit;
}

let cachedHistory: DataCommit[] | undefined;
/** Change history read from Git once per process (same source as the /changes/ page). */
export function exportHistory(): DataCommit[] {
  cachedHistory ??= dataHistory();
  return cachedHistory;
}

let cachedArticles: Article[] | undefined;
/** Public editorial articles, validated against the canonical dataset once per process. */
export function exportArticles(): Article[] {
  cachedArticles ??= loadPublishedArticles(loadReadModel().dataset);
  return cachedArticles;
}

const LICENSE = "CC0-1.0 (project-original data); see LICENSE-DATA.md";

/** Latest start date of a public `event` record (dataset metadata excluded). */
export function latestPublicEventDate(dataset: Dataset): string | null {
  return (
    dataset.events
      .filter((e) => e.record_type === "event")
      .map((e) => e.date.start)
      .sort()
      .at(-1) ?? null
  );
}

/**
 * Catalog (`index.json`): what the export is, how fresh it is at three
 * distinct dates, and how much of the canonical data it publishes. Every value
 * derives from the commit, the public projection and the committed archive.
 */
export function buildCatalog(
  report: PublicationReport,
  commit: ExportCommit,
  archive: readonly ArchivedResearch[],
) {
  const dataset = report.dataset;
  const latest = archive.find((item) => item.kind === "incremental");
  const latestIsPublic = latest !== undefined && dataset.sources.some((s) => s.id === latest.id);
  const redactLatestId =
    latest !== undefined &&
    !latestIsPublic &&
    report.withheld.some((entry) => entry.collection === "sources" && entry.id === latest.id);
  return {
    name: "Our Enemies Monitor — public projection of the canonical data",
    export_version: EXPORT_VERSION,
    commit: commit.commit,
    license: {
      spdx: "CC0-1.0",
      url: "https://creativecommons.org/publicdomain/zero/1.0/",
      scope_note:
        "Project-original data; cited third-party material keeps its own rights. See LICENSE-DATA.md.",
    },
    canonical_language: "it",
    translation_rule:
      "Italian text is canonical and prevails on divergence; each record states its English translation status in review.translations.en.",
    freshness: {
      commit_date: commit.commit_date,
      latest_public_event_date: latestPublicEventDate(dataset),
      latest_archived_source: latest
        ? {
            id: redactLatestId ? null : latest.id,
            kind: latest.kind,
            created_at: latest.createdAt,
            in_public_sources: latestIsPublic,
          }
        : null,
      note: "commit_date is the date of the exported commit; latest_public_event_date is the latest start date of a published event record (dataset metadata excluded); latest_archived_source is the newest committed incremental source (thematic documents excluded), which does not by itself add canonical records; in_public_sources says whether its source record is published; id is null when the registered record is withheld.",
    },
    projection: {
      published: Object.fromEntries(COLLECTION_NAMES.map((name) => [name, dataset[name].length])),
      withheld: report.counts,
      withheld_registry: "withheld.json",
      withheld_unlisted_persons: report.hidden_persons.length,
    },
    read_first: ["vocabulary.json"],
    record_packages: {
      path_template: "records/<ID>.json",
      count: COLLECTION_NAMES.reduce((n, name) => n + dataset[name].length, 0),
      note: "One package per published record, from the same public projection: the record, a citation of that projection (cite_as: commit, package path, SHA-256 of the record member), the canonical file in Git for provenance only (canonical_source; relation filtered = it holds content withheld from the projection), and the IDs of the published records it points to or is pointed at by. A withheld ID has no package.",
    },
    manifest: "manifest.json",
    datasets: [
      ...COLLECTION_NAMES.map((name) => ({
        path: `${name}.json`,
        schema: `schemas/${name}.schema.json`,
      })),
      { path: "all.json", schema: null },
      { path: "graph.json", schema: null },
      { path: "hypotheses-graph.json", schema: null },
      { path: "withheld.json", schema: null },
      { path: "inferences.json", schema: null },
      { path: "articles.json", schema: null },
      { path: "changes.feed.json", schema: null },
      ...CSV_COLLECTIONS.map((name) => ({ path: `${name}.csv`, schema: null })),
    ],
    csv: {
      note: "Spreadsheet copies (RFC 4180, UTF-8 with BOM, lists joined with ';') of the same public projection; Italian columns are canonical. Relationships the site shows as restricted keep their row but not their predicate or caveat.",
    },
  };
}

/** Commit subjects are free text: one that names a person who is not public is replaced. */
export function neutralHistory(
  history: readonly DataCommit[],
  report: Pick<PublicationReport, "hidden_persons">,
): DataCommit[] {
  const names = mentionsAny(report.hidden_persons);
  return history.map((commit) =>
    names(commit.subject) ? { ...commit, subject: "Data change" } : commit,
  );
}

const CSV_COLLECTIONS = ["events", "entities", "relationships", "hypotheses", "sources"] as const;

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

export function exportFiles(
  input: Dataset | PublicationReport,
  commit: ExportCommit = exportCommit(),
  archive: readonly ArchivedResearch[] = archivedResearch(),
  registry: InferenceRegistry = readInferenceRegistry(),
  history: readonly DataCommit[] = exportHistory(),
  articles: readonly Article[] = exportArticles(),
  podcasts: readonly PodcastEpisode[] = loadPublishedPodcasts(articles),
): ExportFile[] {
  const report = reportOf(input);
  const dataset = report.dataset;
  const collections = COLLECTION_NAMES.map((name) => ({
    path: `${name}.json`,
    text: `${JSON.stringify(dataset[name], null, 2)}\n`,
  }));
  const all = { path: "all.json", text: `${JSON.stringify(dataset, null, 2)}\n` };
  const model = buildReadModel(dataset, undefined, report.evaluated_on);
  const restricted = new Set(
    dataset.relationships.filter((r) => model.isRestricted(r)).map((r) => r.id),
  );
  const graphs = [
    { path: "graph.json", text: JSON.stringify(evidenceGraph(model)) },
    { path: "hypotheses-graph.json", text: JSON.stringify(hypothesisGraph(model)) },
  ];
  const schemas = readdirSync(SCHEMAS_DIR)
    .filter((name) => name.endsWith(".schema.json"))
    .sort()
    .map((name) => ({
      path: `schemas/${name}`,
      text: readFileSync(path.join(SCHEMAS_DIR, name), "utf8"),
    }));
  return [
    { path: "index.json", text: json(buildCatalog(report, commit, archive)) },
    { path: "vocabulary.json", text: json(buildVocabulary()) },
    ...collections,
    all,
    ...graphs,
    { path: "withheld.json", text: `${JSON.stringify(publicRegistry(report), null, 2)}\n` },
    { path: "inferences.json", text: json(counterInferenceAudit(registry, model)) },
    {
      path: "articles.json",
      text: json(buildArticlesIndex(articles, dataset, EXPORT_VERSION, podcasts)),
    },
    {
      path: "changes.feed.json",
      text: json(buildChangesFeed(neutralHistory(history, report), dataset)),
    },
    ...collectionCsvs(dataset, (id) => restricted.has(id), model.personCheck),
    ...buildRecordPackages(dataset, commit, EXPORT_VERSION, new Set(report.transformed)),
    ...schemas,
  ];
}

export type Manifest = {
  export_version: string;
  license: string;
  commit: string | null;
  commit_date: string | null;
  counts: ReturnType<typeof summarize>;
  withheld: { counts: PublicationReport["counts"]; registry: string };
  files: { path: string; bytes: number; sha256: string }[];
};

export function buildManifest(
  input: Dataset | PublicationReport,
  files: ExportFile[],
  commit: ExportCommit = exportCommit(),
): Manifest {
  const report = reportOf(input);
  return {
    export_version: EXPORT_VERSION,
    license: LICENSE,
    commit: commit.commit,
    commit_date: commit.commit_date,
    counts: summarize(report.dataset),
    withheld: { counts: report.counts, registry: "withheld.json" },
    files: files.map((file) => ({
      path: file.path,
      bytes: Buffer.byteLength(file.text),
      sha256: createHash("sha256").update(file.text).digest("hex"),
    })),
  };
}

function gitValue(args: string[]): string | null {
  try {
    return execFileSync("git", args, { cwd: REPO_ROOT, encoding: "utf8" }).trim() || null;
  } catch {
    return null;
  }
}

/**
 * Sidecar `<file>.metadata.json` descriptors for exported `data/v1/` files
 * (including `manifest.json` when provided).
 */
export function exportMetadataFiles(
  files: readonly ExportFile[],
  manifest?: Manifest,
  commit: ExportCommit = exportCommit(),
): ExportFile[] {
  const targets: ExportFile[] = manifest
    ? [...files, { path: "manifest.json", text: `${JSON.stringify(manifest, null, 2)}\n` }]
    : [...files];
  return buildMetadataFiles(targets, EXPORT_VERSION, commit);
}
