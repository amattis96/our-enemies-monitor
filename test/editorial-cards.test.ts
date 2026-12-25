import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatProvenanceSummaryEn, formatProvenanceSummaryIt } from "../src/claims/provenance.ts";
import { archivedResearch, archiveTitle } from "../src/site/research.ts";

describe("editorial cards", () => {
  it("drops the file name and the date from an archive title, and nothing else", () => {
    expect(archiveTitle("Fonte_27 | Aggiornamento OSINT mirato | 2026-12-21")).toBe(
      "Aggiornamento OSINT mirato",
    );
    expect(archiveTitle("Fonte_25 | Aggiornamento OSINT mirato | 14 dicembre 2026")).toBe(
      "Aggiornamento OSINT mirato",
    );
    expect(archiveTitle("Fonte TEMA | Porti: Pireo | Tollerort")).toBe("Porti: Pireo | Tollerort");
    for (const source of archivedResearch()) expect(archiveTitle(source.title)).not.toBe("");
  });

  it("gives the provenance counts in both languages", () => {
    const counts = { publicationCount: 1, establishedCount: 0, uncertainCount: 2, unknownCount: 1 };
    expect(formatProvenanceSummaryIt(counts)).toBe(
      "1 pubblicazione, 0 origini accertate, 2 incerte, 1 ignota",
    );
    expect(formatProvenanceSummaryEn(counts)).toBe(
      "1 publication, 0 confirmed origins, 2 uncertain, 1 unknown",
    );
  });

  it("uses no typed arrow as a link affordance", () => {
    const typed = globSync("web/src/**/*.astro").filter((file) =>
      /→\s*<\/a>/.test(readFileSync(file, "utf8")),
    );
    expect(typed).toEqual([]);
  });
});
