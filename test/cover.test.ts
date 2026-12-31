import { describe, expect, it } from "vitest";
import {
  buildCover,
  buildCovers,
  COVER_SUBJECTS,
  coverScenes,
  coverSubject,
} from "../src/site/cover.ts";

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

  it("finds the subject of the topics that used to share one cover", () => {
    const titles = {
      solar: "Inverter solari europei: chi autorizza le modifiche da remoto?",
      bearings: "Plovdiv: come nasce e come cade un'attribuzione?",
      cloud: "Cloud, AWS e Azure gatekeeper",
      defence: "Difesa europea, interoperabilità e origine dei componenti",
      assembly: "Trasparenza del lobbying estero nell'UE",
      pharma: "Critical Medicines Act e sicurezza delle filiere farmaceutiche",
    };
    for (const [subject, title] of Object.entries(titles))
      expect(coverSubject(title)).toBe(subject);
  });

  it("gives articles on one subject different scenes, and never changes the earlier ones", () => {
    const dated = (n: number, title: string) => ({
      ...article(`ART-${String(n).padStart(4, "0")}`, title),
      date: `2026-12-${String(n).padStart(2, "0")}`,
    });
    for (const title of ["Cavi", "Titolo ignoto", "Farmaci"]) {
      const scenes = coverScenes(coverSubject(title)).length;
      const articles = Array.from({ length: scenes * 2 }, (_, i) => dated(i + 1, title));
      const covers = buildCovers([...articles].reverse());
      const looks = [...covers.values()].map((c) => `${c.scene} ${c.mirrored}`);
      expect(new Set(looks).size).toBe(scenes * 2);
      const later = buildCovers([...articles, dated(28, title)]);
      for (const [id, cover] of covers) expect(later.get(id)).toEqual(cover);
    }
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
    words.push("farmaci", "inverter", "cloud", "ransomware", "difesa", "aeroporto", "ferrovia");
    words.push("antenne", "grano", "attribuzione", "lobbying", "industria");
    words.push("spionaggio", "sanzioni", "WTO", '"><script>alert(1)</script>');
    const seen = new Set<string>();
    for (const [i, word] of words.entries())
      for (let copy = 0; copy < 40; copy++) {
        const cover = buildCover(article(`ART-${i}${copy}`, word), copy);
        seen.add(cover.subject);
        expect(cover.shapes.length).toBeGreaterThan(2);
        // Every cover is written in the page: keep it light.
        expect(JSON.stringify(cover.shapes).length).toBeLessThan(110_000);
        for (const { d, opacity } of cover.shapes) {
          expect(d).toMatch(/^M[-\d. MLHVCQAahvlz]+$/);
          expect(opacity).toBeLessThanOrEqual(1);
        }
      }
    expect([...seen].sort()).toEqual([...COVER_SUBJECTS].sort());
  });
});
