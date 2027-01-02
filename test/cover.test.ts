import { readdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { Event } from "../src/model/index.ts";
import { readArticleFiles, validateArticleFiles } from "../src/pipeline/articles.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { buildCover, COVER_GROUNDS, coverScenes } from "../src/site/cover.ts";
import {
  articleCovers,
  buildCovers,
  coverMarkup,
  legible,
  likeness,
  lookAt,
  TOO_ALIKE,
} from "../src/site/cover-choice.ts";
import { ARTWORK_SIZE, mix, SOCIAL_SIZE, socialImage } from "../src/site/cover-social.ts";
import { COVER_SUBJECTS, coverNote, coverSubjects } from "../src/site/cover-subjects.ts";

const article = (id: string, title: string, summary = "") => ({
  id,
  title: { it: title },
  summary: { it: summary },
});
const dated = (n: number, title: string) => ({
  ...article(`ART-${String(n).padStart(4, "0")}`, title),
  date: `2026-12-${String(n).padStart(2, "0")}`,
});
const subject = (title: string, summary?: string) => coverSubjects(title, summary).subject;

/** One word that names each subject. */
const WORDS: Record<string, string> = {
  cables: "cavi",
  signal: "GPS",
  drone: "droni",
  orbit: "satelliti",
  chip: "chip",
  minerals: "magneti",
  nuclear: "reattori",
  oil: "petrolio",
  energy: "metano",
  shipping: "flotta",
  port: "porto",
  parcels: "logistica",
  depots: "depositi",
  arms: "munizioni",
  fire: "sabotaggio",
  truce: "tregua",
  border: "confine",
  visas: "passaporti",
  lens: "spyware",
  maze: "ransomware",
  leak: "dati personali",
  synthetic: "deepfake",
  clones: "Doppelganger",
  social: "TikTok",
  voice: "propaganda",
  press: "giornalisti",
  ballot: "elezioni",
  protest: "proteste",
  papers: "spionaggio",
  court: "arresti",
  sanctions: "sanzioni",
  law: "tribunale",
  money: "prestito",
  pensions: "pensioni",
  budget: "manovra di bilancio",
  banks: "banche",
  shells: "acquisizione",
  trade: "dazi",
  diplomacy: "vertice",
  assembly: "lobbying",
  pharma: "farmaci",
  molecule: "ospedali",
  solar: "inverter",
  cloud: "cloud",
  defence: "interoperabilità",
  runway: "aeroporto",
  rail: "ferrovia",
  mast: "antenne",
  field: "grano",
  water: "inondazioni",
  cells: "batterie",
  bearings: "attribuzione",
  factory: "acciaio",
  threads: '"><script>alert(1)</script>',
};

/**
 * Sixty events drawn at random after the word lists were written, with the
 * subjects a reader would accept. An empty list: no subject fits well.
 */
const READ_BY_HAND: Record<string, string> = {
  "EXT-101": "arms defence",
  "EXT-045": "sanctions",
  "EXT-019": "cables court",
  "TL-0002": "maze",
  "EXT-107": "assembly",
  "TL-0004": "sanctions",
  "TL-0046": "cables",
  "EXT-108": "water",
  "EXT-031": "port drone",
  "TL-0006": "truce",
  "EXT-120": "drone",
  "TL-0045": "clones",
  "EXT-093": "runway",
  "EXT-122": "maze",
  "EXT-105": "trade",
  "TL-0034": "social clones",
  "TL-0001": "maze",
  "EXT-070": "shipping drone",
  "EXT-041": "fire drone",
  "EXT-065": "diplomacy",
  "TL-0113": "ballot",
  "TL-0086": "cables",
  "EXT-055": "fire",
  "TL-0047": "clones",
  "TL-0067": "ballot social",
  "TL-0017": "molecule papers",
  "TL-0049": "voice",
  "TL-0012": "shells",
  "EXT-027": "shipping oil",
  "EXT-026": "trade minerals",
  "EXT-114": "diplomacy",
  "TL-0040": "maze",
  "TL-0013": "maze",
  "TL-0083": "diplomacy defence",
  "TL-0087": "sanctions law",
  "TL-0099": "orbit shells",
  "EXT-113": "runway",
  "EXT-106": "diplomacy",
  "EXT-022": "diplomacy",
  "TL-0108": "trade",
  "EXT-024": "sanctions",
  "TL-0070": "maze papers",
  "EXT-049": "maze",
  "EXT-088": "nuclear",
  "EXT-010": "maze rail",
  "TL-0124": "protest",
  "EXT-077": "assembly",
  "TL-0126": "protest",
  "TL-0050": "fire papers",
  "EXT-025": "diplomacy",
  "EXT-066": "maze sanctions",
  "TL-0073": "clones",
  "TL-0122": "energy banks",
  "EXT-016": "leak",
  "EXT-094": "shipping",
  "TL-0024": "voice",
  "EXT-001": "sanctions diplomacy bearings",
  "EXT-091": "diplomacy",
  "EXT-085": "energy",
  "TL-0052": "arms defence",
};

describe("article covers: the subject", () => {
  it("comes from the title and the introduction together", () => {
    expect(subject("Cavi del Baltico: tre ancore")).toBe("cables");
    expect(subject("Che cosa sappiamo", "Le terre rare")).toBe("minerals");
    expect(subject("Il rapporto annuale")).toBe("threads");
    // A word inside another one does not count, and «ai» is not «AI».
    expect(subject("Rapporto sul trasporto")).toBe("threads");
    expect(subject("Risposta ai cittadini")).toBe("threads");
    expect(subject("Le regole sull'AI")).toBe("synthetic");
    expect(subject("Attacchi alle infrastrutture energetiche", "Finestre di tregua")).toBe(
      "energy",
    );
    expect(subject("Resilienza cibernetica e divario nell'attribuzione")).toBe("maze");
    // A vote in a parliament is not an election.
    expect(subject("Dazi", "Il voto del Congresso e il voto in aula")).toBe("trade");
    // A budget law and pensions are not an anonymous flow of money.
    expect(subject("Pensioni e giovani", "Costano miliardi")).toBe("pensions");
    expect(subject("La legge di bilancio", "Miliardi di euro per pochi")).toBe("budget");
    // A military manoeuvre is not a budget.
    expect(subject("Manovra navale nel Baltico")).toBe("shipping");
    // The title weighs more.
    expect(subject("Farmaci", "Depositi e porto")).toBe("pharma");
  });

  it("has a second one, for what lies behind", () => {
    expect(coverSubjects("Farmaci essenziali", "Scorte nei depositi")).toEqual({
      subject: "pharma",
      behind: "depots",
    });
    expect(coverSubjects("Farmaci").behind).toBeNull();
  });

  it("uses the themes of the cited events only between subjects the text names", () => {
    expect(coverSubjects("Il rapporto annuale", "", ["energy"]).subject).toBe("threads");
    const tie = ["Quali regole servono a cloud e metano", ""] as const;
    expect(coverSubjects(...tie, ["energy"]).subject).toBe("energy");
  });

  it("is right for at least nine events out of ten that were read by hand", () => {
    const wrong = Object.entries(READ_BY_HAND).filter(([id, fits]) => {
      const event = JSON.parse(readFileSync(`data/events/${id}.json`, "utf8")) as Event;
      const read = coverSubjects(event.title.it, event.description?.it, event.themes).subject;
      return !fits.split(" ").includes(read);
    });
    expect(wrong.length / Object.keys(READ_BY_HAND).length).toBeLessThanOrEqual(0.1);
  });

  it("is found for almost every event of the archive", () => {
    const files = readdirSync("data/events").filter((file) => file.endsWith(".json"));
    const none = files.filter((file) => {
      const event = JSON.parse(readFileSync(`data/events/${file}`, "utf8")) as Event;
      return subject(event.title.it, event.description?.it) === "threads";
    });
    expect(none.length / files.length).toBeLessThan(0.05);
  });
});

describe("article covers: the drawing", () => {
  it("is the same for the same article and different for the next one on the same subject", () => {
    const [first, second] = [article("ART-0007", "Cavi"), article("ART-0016", "Cavi")];
    expect(buildCover(first)).toEqual(buildCover(first));
    expect(buildCover(first).shapes).not.toEqual(buildCover(second).shapes);
    expect(buildCover(article("ART-0008", "Cavi")).ground).not.toBe(buildCover(first).ground);
  });

  it("changes what lies behind with the second subject", () => {
    const plain = buildCover(article("ART-0001", "Farmaci"));
    const shelves = buildCover(article("ART-0001", "Farmaci", "Scorte nei depositi"));
    expect(shelves.shapes).not.toEqual(plain.shapes);
    expect(shelves.shapes.at(-1)).toEqual(plain.shapes.at(-1));
  });

  it("has only valid paths, reads well and stays light in every scene", {
    timeout: 60_000,
  }, async () => {
    expect(Object.keys(WORDS).sort()).toEqual([...COVER_SUBJECTS].sort());
    for (const [name, word] of Object.entries(WORDS)) {
      const scenes = coverScenes(subject(word)).length;
      for (let turn = 0; turn < scenes; turn++)
        for (let copy = 0; copy < 3; copy++) {
          const cover = buildCover(article(`ART-${copy}${turn}`, word), turn);
          const scene = `${name} ${turn} ${copy}`;
          expect(cover.subject).toBe(name);
          for (const { d, opacity } of cover.shapes) {
            expect(d).toMatch(/^M[-\d. MLHVCQAahvlz]+$/);
            expect(opacity).toBeLessThanOrEqual(1);
          }
          expect(legible(await lookAt(cover)), scene).toBe(true);
          // Every cover is written in the page.
          if (copy === 0) expect(coverMarkup(cover).length, scene).toBeLessThan(120_000);
        }
    }
  });
});

describe("article covers: the choice", () => {
  it("knows when two covers look alike, mirrored or not", async () => {
    const one = await lookAt(buildCover(article("ART-0001", "Dazi")));
    const mirrored = await lookAt(buildCover(article("ART-0001", "Dazi"), 1));
    const other = await lookAt(buildCover(article("ART-0002", "Tregua")));
    expect(likeness(one, one)).toBeCloseTo(1);
    expect(likeness(one, mirrored)).toBeGreaterThan(likeness(one, other) + 0.3);
  });

  it("gives articles on one subject different scenes, and never changes the earlier ones", async () => {
    for (const title of ["Cavi", "Titolo ignoto", "Farmaci"]) {
      const looks = 2 * coverScenes(subject(title)).length;
      const articles = Array.from({ length: looks }, (_, i) => dated(i + 1, title));
      const covers = await buildCovers([...articles].reverse());
      expect(new Set([...covers.values()].map((c) => `${c.scene} ${c.mirrored}`)).size).toBe(looks);
      const later = await buildCovers([...articles, dated(28, title)]);
      for (const [id, cover] of covers) expect(later.get(id)).toEqual(cover);
    }
  });

  // Grows with the archive.
  it("gives the articles of the archive covers that are all different", {
    timeout: 60_000,
  }, async () => {
    const { dataset } = validateDataFiles(readDataFiles());
    const { articles } = validateArticleFiles(readArticleFiles(), dataset);
    const real = articles.filter((a) => !a.fixture);
    const covers = await buildCovers(real);
    const looks = await Promise.all([...covers.values()].map(lookAt));
    const pairs = looks.flatMap((a, i) => looks.slice(0, i).map((b) => likeness(a, b)));
    expect(Math.max(...pairs)).toBeLessThan(TOO_ALIKE);
    const drawings = [...covers.values()].map((c) => `${c.subject} ${c.scene}`);
    const spare = [...covers.values()].filter((c, i) => {
      const used = new Set(drawings.filter((d) => d.startsWith(`${c.subject} `)));
      return drawings.indexOf(drawings[i] ?? "") !== i && used.size < coverScenes(c.subject).length;
    });
    // No drawing returns while its subject still has an unused one.
    expect(spare).toEqual([]);
    const finished = await articleCovers(real, dataset.events);
    expect(finished.size).toBe(real.length);
    for (const { ground, markup } of finished.values()) {
      expect(COVER_GROUNDS).toContain(ground);
      // Only paths, moved at most as a whole.
      expect(markup.replace(/<\/?(?:path|g)\b[^<>]*>/g, "")).toBe("");
      expect(markup).not.toMatch(/\b(?:on\w+|href|style)=/i);
    }
  });
});

describe("article covers: notice and link preview", () => {
  it("warns a reviewer when the subject is missing or unsure", () => {
    expect(coverNote("Droni sugli aeroporti", "").sure).toBe(true);
    expect(coverNote("Una frase qualunque", "Senza argomenti.")).toEqual({
      sure: false,
      text: "cover without a subject: abstract drawing",
    });
    const close = coverNote(
      "Una prova",
      "Un testo che solo alla fine nomina insieme droni e banche.",
    );
    expect(close.sure).toBe(false);
    expect(close.text).toContain("two subjects almost equal");
  });

  it("blends colours like color-mix in oklab", () => {
    expect(mix(1, "#1f4e8f", "#eee9df")).toBe("#1f4e8f");
    expect(mix(0, "#1f4e8f", "#eee9df")).toBe("#eee9df");
    expect(mix(0.5, "#ffffff", "#000000")).toBe("#636363");
  });

  it("draws every ground as a light picture of the right size, with no colour left out", async () => {
    for (const ground of COVER_GROUNDS) {
      const markup =
        '<path d="M300 100h40v160h-40z" fill="var(--cover-accent)" stroke="currentColor"/>';
      const file = await socialImage({ ground, markup });
      const { width, height, format } = await sharp(file).metadata();
      expect({ width, height, format }).toEqual({ ...SOCIAL_SIZE, format: "jpeg" });
      expect(file.length).toBeLessThan(200_000);
      const square = await sharp(await socialImage({ ground, markup }, ARTWORK_SIZE)).metadata();
      expect([square.width, square.height]).toEqual([ARTWORK_SIZE.width, ARTWORK_SIZE.height]);
    }
  });

  it("gives every subject at least two scenes", () => {
    for (const subject of COVER_SUBJECTS)
      expect(coverScenes(subject).length, subject).toBeGreaterThan(1);
  });
});
