import { describe, expect, it } from "vitest";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import {
  createEmptyRetractionRegister,
  readRetractionRegister,
} from "../src/retractions/register.ts";
import { homeQuestions, RECENT_DAYS } from "../src/site/home-questions.ts";
import { publicationReport } from "../src/site/publication.ts";
import { buildReadModel } from "../src/site/read-model.ts";

const TODAY = "2026-12-30";
const report = publicationReport(
  validateDataFiles(readDataFiles()).dataset,
  undefined,
  undefined,
  TODAY,
);
const model = buildReadModel(report.dataset, undefined, TODAY);
const register = readRetractionRegister();

describe("home questions", () => {
  it("answers three questions in both languages, each with its limit", () => {
    for (const lang of ["it", "en"] as const) {
      const all = homeQuestions(model, register, TODAY, lang);
      expect(all.map((q) => q.id)).toEqual(["dependencies", "recent", "corrections"]);
      for (const q of all) {
        expect(q.limit).toBeTruthy();
        for (const a of q.answers) expect(a.value && a.text && a.path).toBeTruthy();
      }
    }
  });

  it("lists only public events of the last days, newest first", () => {
    const [, recent] = homeQuestions(model, register, TODAY, "it");
    const from = new Date(Date.parse(TODAY) - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
    const dates = (recent?.answers ?? []).map((a) => {
      const id = a.path.split("/")[1];
      return model.dataset.events.find((e) => e.id === id)?.date.start ?? "";
    });
    expect(dates.length).toBeGreaterThan(0);
    expect(dates.every((d) => d >= from && d <= TODAY)).toBe(true);
    expect(dates).toEqual(dates.toSorted().toReversed());
  });

  it("drops a question without data instead of showing it empty", () => {
    const empty = { ...model, events: [], dataset: { ...model.dataset, exposures: [] } };
    expect(homeQuestions(empty, createEmptyRetractionRegister(), TODAY, "it")).toEqual([]);
  });
});
