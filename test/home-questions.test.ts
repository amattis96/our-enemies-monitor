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

  it("says each dependency in a plain sentence with the figures of its record", () => {
    for (const lang of ["it", "en"] as const) {
      const [dependencies] = homeQuestions(model, register, TODAY, lang);
      for (const answer of dependencies?.answers ?? []) {
        const record = model.dataset.exposures.find((x) => answer.path.endsWith(`#${x.id}`));
        const last = record?.measures.at(-1);
        expect(answer.value).toContain(String(last?.value));
        expect(answer.share?.now).toBe(last?.value);
        expect(`${answer.value} ${answer.text}`).not.toContain("→");
        if (last?.period) expect(answer.text).toContain(last.period);
        if (answer.share?.before) {
          const first = record?.measures[0];
          expect(answer.share.before).toBe(first?.value);
          expect(answer.text).toContain(String(first?.period));
          expect(answer.text).toContain(String(first?.value));
        }
      }
    }
  });

  it("counts the themes of the public events of the last days", () => {
    const [, recent] = homeQuestions(model, register, TODAY, "it");
    const from = new Date(Date.parse(TODAY) - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
    const events = model.events.filter(
      (e) =>
        e.record_type === "event" &&
        e.timeline_status === "integrated" &&
        e.date.precision === "day" &&
        e.date.start >= from &&
        e.date.start <= TODAY,
    );
    const counts = (recent?.answers ?? []).map((a) => Number(a.value));
    expect(counts.length).toBeGreaterThan(0);
    expect(counts).toEqual(counts.toSorted((a, b) => b - a));
    for (const a of recent?.answers ?? []) {
      const theme = a.path.split("tema=")[1];
      expect(Number(a.value)).toBe(events.filter((e) => e.themes.some((t) => t === theme)).length);
    }
    expect(recent?.limit).toContain(`${events.length} eventi`);
  });

  it("drops a question without data instead of showing it empty", () => {
    const empty = { ...model, events: [], dataset: { ...model.dataset, exposures: [] } };
    expect(homeQuestions(empty, createEmptyRetractionRegister(), TODAY, "it")).toEqual([]);
  });
});
