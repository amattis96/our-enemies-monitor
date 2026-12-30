import { describe, expect, it } from "vitest";
import { buildCover, COVER_SUBJECTS, coverSubject } from "../src/site/cover.ts";

const article = (id: string, title: string) => ({ id, title: { it: title }, summary: { it: "" } });

describe("article covers", () => {
  it("reads the subject from the title, then from the summary", () => {
    expect(coverSubject("Cavi del Baltico: tre ancore")).toBe("cables");
    expect(coverSubject("GNL russo nell'UE")).toBe("energy");
    expect(coverSubject("Che cosa sappiamo", "Le terre rare")).toBe("minerals");
    expect(coverSubject("Il rapporto annuale")).toBe("threads");
    // A word inside another one does not count.
    expect(coverSubject("Rapporto sul trasporto")).toBe("threads");
  });

  it("is the same for the same article and different for the next one on the same subject", () => {
    const [first, second] = [article("ART-0007", "Cavi"), article("ART-0016", "Cavi")];
    expect(buildCover(first)).toEqual(buildCover(first));
    expect(buildCover(first).shapes).not.toEqual(buildCover(second).shapes);
    expect(buildCover(article("ART-0008", "Cavi")).ground).not.toBe(buildCover(first).ground);
  });

  it("draws every subject with valid paths only, whatever the title says", () => {
    const words = ["cavi", "GPS", "satelliti", "chip", "magneti", "reattori", "gas", "flotta"];
    words.push("porto", "logistica", "depositi", "confine", "spyware", "voto", "propaganda");
    words.push("spionaggio", "sanzioni", "WTO", '"><script>alert(1)</script>');
    const seen = new Set<string>();
    for (const [i, word] of words.entries())
      for (let copy = 0; copy < 40; copy++) {
        const cover = buildCover(article(`ART-${i}${copy}`, word));
        seen.add(cover.subject);
        expect(cover.shapes.length).toBeGreaterThan(2);
        for (const { d, opacity } of cover.shapes) {
          expect(d).toMatch(/^M[-\d. MLHVCSaqhvlz]+$/);
          expect(opacity).toBeLessThanOrEqual(1);
        }
      }
    expect([...seen].sort()).toEqual([...COVER_SUBJECTS].sort());
  });
});
