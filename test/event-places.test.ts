import { describe, expect, it } from "vitest";
import { readArticleFiles, validateArticleFiles } from "../src/pipeline/articles.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { linkedRecords, sharedDocumentRecords } from "../src/site/articles.ts";
import { namedCountries, PLACES, withCountries } from "../src/site/event-places.ts";
import { publicationReport } from "../src/site/publication.ts";
import { buildReadModel } from "../src/site/read-model.ts";
import { renderMap } from "../web/src/lib/map.ts";

const { dataset } = validateDataFiles(readDataFiles());
const report = publicationReport(dataset);
const visible = report.dataset;

describe("countries of collected events", () => {
  it.each([
    ["Kyiv, Ucraina", ["UA"]],
    ["Unione europea, Paesi Bassi e Stati Uniti", ["NL", "US"]],
    ["Mauritania e Ciad", ["MR", "TD"]],
    ["Vienna, Austria; area OSCE", ["AT"]],
    ["Golfo di Finlandia, al largo di Porvoo", []],
    ["Striscia di Gaza", []],
    ["misure proposte relative alla Russia", []],
  ])("reads «%s»", (geography, codes) => expect(namedCountries(geography)).toEqual(codes));

  it("can draw every country it reads, so a new event never stops the build", () => {
    const codes = [...new Set([...PLACES.values()].flat())];
    expect(() => renderMap(new Map(codes.map((code) => [code, 1])), "world")).not.toThrow();
  });

  it("completes only the public copy of collected events, and says so", () => {
    const raw = new Map(dataset.events.map((e) => [e.id, e]));
    let completed = 0;
    for (const event of visible.events) {
      const before = raw.get(event.id);
      if (!before) throw new Error(event.id);
      if (before.places.length > 0 || before.provenance.length > 0) {
        expect(event.places, event.id).toEqual(before.places);
        continue;
      }
      expect({ ...event, places: [] }).toEqual(before);
      if (event.places.length === 0) continue;
      completed += 1;
      expect(report.transformed).toContain(event.id);
    }
    expect(completed).toBeGreaterThan(0);
    const noPlace = { ...visible.events[0]!, places: [], provenance: [], geography: null };
    expect(withCountries(noPlace)).toBe(noPlace);
  });
});

describe("records citing the documents of an article", () => {
  const model = buildReadModel(visible);
  const { articles } = validateArticleFiles(readArticleFiles(), dataset);
  const get = (id: string) => articles.find((a) => a.id === id)!;

  it("finds the event behind the same act, whatever the page anchor", () => {
    const found = sharedDocumentRecords(get("ART-0010"), model, "it");
    expect(found.map((r) => r.id)).toContain("EXT-056");
  });

  it("shows public records only, and never one the article already links", () => {
    const all = [...visible.events, ...visible.relationships, ...visible.hypotheses];
    const ids = new Set(all.map((r) => r.id));
    for (const article of articles) {
      const linked = new Set(linkedRecords(article, model, "it").map((r) => r.id));
      for (const { id } of sharedDocumentRecords(article, model, "it")) {
        expect(ids.has(id), id).toBe(true);
        expect(linked.has(id), id).toBe(false);
      }
    }
  });
});
