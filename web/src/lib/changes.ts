import type { CollectionName, Language } from "../../../src/model/index.ts";
import { neutralHistory } from "../../../src/site/exports.ts";
import { type DataCommit, dataHistory, type RecordTouch } from "../../../src/site/history.ts";
import { href } from "./links.ts";
import { getModel, getPublication } from "./model.ts";

export const repo = "https://github.com/amattis96/our-enemies-monitor";

let history: DataCommit[] | undefined;

/** Commits that touched public records, newest first, read once per build. */
export function getHistory(): DataCommit[] {
  if (history) return history;
  const { dataset } = getModel();
  const published = new Set(
    (
      ["events", "entities", "relationships", "hypotheses", "sources", "exposures"] as const
    ).flatMap((name) => dataset[name].map((record) => `${name}/${record.id}`)),
  );
  history = neutralHistory(dataHistory(), getPublication())
    .map((commit) => ({
      ...commit,
      records: commit.records.filter((r) => published.has(`${r.collection}/${r.id}`)),
    }))
    .filter((commit) => commit.records.length > 0);
  return history;
}

/** Months with changes, newest first, as `2026-12`. */
export const historyMonths = () => [...new Set(getHistory().map((c) => c.date.slice(0, 7)))];

export const monthName = (month: string, lang: Language) =>
  new Intl.DateTimeFormat(lang === "it" ? "it-IT" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));

export const COLLECTION_LABELS: Record<CollectionName, { it: string; en: string }> = {
  events: { it: "eventi", en: "events" },
  entities: { it: "entità", en: "entities" },
  relationships: { it: "relazioni", en: "relationships" },
  hypotheses: { it: "ipotesi", en: "hypotheses" },
  sources: { it: "fonti", en: "sources" },
  exposures: { it: "esposizioni", en: "exposures" },
};
/** Page of a record, when it has one. */
export const recordHref = (touch: RecordTouch, lang: Language): string | null => {
  if (touch.status === "removed") return null;
  if (
    touch.collection === "events" ||
    touch.collection === "entities" ||
    touch.collection === "hypotheses" ||
    touch.collection === "sources"
  ) {
    return href(`${touch.collection}/${touch.id}/`, lang);
  }
  if (touch.collection === "exposures") return `${href("dependencies/", lang)}#${touch.id}`;
  return `${repo}/blob/main/data/${touch.collection}/${touch.id}.json`;
};
