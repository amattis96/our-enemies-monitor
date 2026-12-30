import { beforeAll, describe, expect, it } from "vitest";
import { EU_MEMBER_STATES } from "../src/pipeline/baseline/places.ts";
import {
  type CountryPage,
  countryIndexJsonLd,
  countryIndexMarkdown,
  countryJsonLd,
  countryLead,
  countryMarkdown,
  countryPages,
  coverageState,
  sortedCountries,
} from "../src/site/countries.ts";
import { countryName } from "../src/site/format.ts";
import { publicationReport } from "../src/site/publication.ts";
import { buildReadModel, loadReadModel, type ReadModel } from "../src/site/read-model.ts";
import { leakedIds, withheldIdSet } from "../src/site/surface.ts";

const AS_OF = "2026-12-30";
let canonical: ReadModel["dataset"];
let model: ReadModel;
let pages: CountryPage[];
let withheld: Set<string>;

beforeAll(() => {
  canonical = loadReadModel().dataset;
  const report = publicationReport(canonical);
  model = buildReadModel(report.dataset, undefined, report.evaluated_on);
  pages = countryPages(model);
  withheld = withheldIdSet(report.withheld, report.dataset);
});

describe("country pages", () => {
  it("cover the 27 member states once, in alphabetical order of the page language", () => {
    expect(new Set(pages.map((p) => p.code)).size).toBe(27);
    expect(pages.map((p) => p.code)).toEqual([...EU_MEMBER_STATES]);
    for (const lang of ["it", "en"] as const) {
      const names = sortedCountries(pages, lang).map((p) => countryName(p.code, lang));
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, lang)));
    }
  });

  it("tell the four coverage states apart and default to the most cautious one", () => {
    const search = { country: "AT", run_id: "run", date: "2026-12-01" } as const;
    const empty = { ...search, outcome: "no_results" } as const;
    const down = { ...search, outcome: "source_unreachable", date: "2026-12-02" } as const;
    expect(coverageState(0, [])).toBe("not_observed");
    expect(coverageState(3, [])).toBe("insufficient_coverage");
    expect(coverageState(3, [empty])).toBe("insufficient_coverage");
    expect(coverageState(0, [empty])).toBe("observed_zero");
    expect(coverageState(0, [empty, down])).toBe("source_unreachable");
  });

  it("claim no observed zero or unreachable source without a documented search", () => {
    for (const page of pages) {
      if (page.searches.length > 0) continue;
      expect(["not_observed", "insufficient_coverage"], page.code).toContain(page.coverage);
    }
  });

  it("open with at most 40 words that name evidence levels and coverage", () => {
    for (const page of pages) {
      for (const lang of ["it", "en"] as const) {
        const lead = countryLead(page, AS_OF, lang);
        expect(lead.split(/\s+/).length, lead).toBeLessThanOrEqual(40);
        expect(lead).toMatch(/livell[oi] di prova|evidence levels?/i);
        if (page.events.length === 0) expect(lead).toMatch(/Non significa assenza|does not mean/);
      }
    }
  });
});

describe("withheld records on country pages", () => {
  it("appear in no page, Markdown or JSON-LD, by ID or by title", () => {
    const hidden = canonical.events.filter((e) => withheld.has(e.id));
    expect(hidden.length).toBeGreaterThan(0);
    const index = countryIndexMarkdown(pages);
    const texts = [index, ...pages.map((p) => countryMarkdown(p, model, AS_OF))];
    for (const text of texts) {
      for (const event of hidden) {
        expect(text).not.toContain(event.id);
        expect(text).not.toContain(event.title.it);
      }
    }
    const url = "https://h/base/paesi/";
    expect(leakedIds(pages, withheld)).toEqual([]);
    expect(leakedIds(countryIndexJsonLd([], url, "it"), withheld)).toEqual([]);
    for (const page of pages) {
      const lead = countryLead(page, AS_OF, "it");
      expect(leakedIds(countryJsonLd(page, url, lead, "it"), withheld)).toEqual([]);
    }
  });

  it("leave a country with only withheld events exactly as it was", () => {
    const code = pages.find((p) => p.events.length === 0)?.code;
    const hidden = canonical.events.find((e) => withheld.has(e.id) && e.record_type === "event");
    if (!code || !hidden) throw new Error("no empty country or withheld event to test with");
    const events = canonical.events.map((e) => (e === hidden ? { ...e, places: [code] } : e));
    const report = publicationReport({ ...canonical, events });
    const moved = buildReadModel(report.dataset, undefined, report.evaluated_on);
    const render = (m: ReadModel) =>
      countryPages(m)
        .filter((p) => p.code === code)
        .map((p) => countryMarkdown(p, m, AS_OF));
    expect(render(moved)).toEqual(render(model));
  });
});
