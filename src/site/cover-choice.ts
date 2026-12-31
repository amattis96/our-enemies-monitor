import sharp from "sharp";
import { optimize } from "svgo";
import type { Article, Event } from "../model/index.ts";
import { buildCover, COVER_SIZE, type Cover, type CoverArticle, coverScenes } from "./cover.ts";
import type { CoverShape } from "./cover-shapes.ts";
import { type CoverSubject, NAMED, readSubjects } from "./cover-subjects.ts";

/**
 * The checks on a finished cover, made on the image itself: is its subject
 * visible, is it light enough, does it look like another one? All of it runs
 * at build time and gives the same answer every time.
 */

type Paints = { ink: string; paper: string; accent: string };
const PAGE: Paints = {
  ink: "currentColor",
  paper: "var(--cover-ground)",
  accent: "var(--cover-accent)",
};
/** For the checks: light is ink, and the accent has no green. */
const TEST: Paints = { ink: "#fff", paper: "#000", accent: "#f0f" };

const path = ({ d, opacity, stroke, accent, ground }: CoverShape, paints: Paints) => {
  const paint = ground ? paints.paper : accent ? paints.accent : paints.ink;
  const look = stroke
    ? `fill="none" stroke="${paint}" stroke-width="${stroke}" stroke-linejoin="round"`
    : `fill="${paint}"`;
  return `<path d="${d}" opacity="${Math.round(opacity * 100) / 100}" ${look}/>`;
};
const picture = ({ shapes, mirrored }: Cover, paints: Paints) => {
  const paths = shapes.map((shape) => path(shape, paints)).join("");
  return mirrored ? `<g transform="matrix(-1 0 0 1 ${COVER_SIZE.width} 0)">${paths}</g>` : paths;
};
const whole = (inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COVER_SIZE.width} ${COVER_SIZE.height}">${inside}</svg>`;

/** The paths of a cover for the page, made as short as SVGO can. */
export function coverMarkup(cover: Cover): string {
  const { data } = optimize(whole(picture(cover, PAGE)), {
    floatPrecision: 1,
    plugins: ["preset-default"],
  });
  return data.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
}

const [WIDE, HIGH] = [160, 90];
const [COLUMNS, ROWS] = [32, 18];
const DIRECTIONS = 12;
export type Look = {
  /** Where ink is, as a small blurred picture, and the same mirrored. */
  layout: number[];
  mirrored: number[];
  /** Which way the lines run, in six parts of the picture. */
  lines: number[];
  /** How much ink the middle of the picture has, from 0 to 1. */
  ink: number;
  /** Part of the picture that shows the accent colour. */
  accent: number;
};

const unit = (values: number[], centred = true) => {
  const mean = centred ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const size = Math.hypot(...values.map((v) => v - mean)) || 1;
  return values.map((v) => (v - mean) / size);
};
const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * (b[i] ?? 0), 0);

/** Looks at a cover as a reader would, only smaller. */
export async function lookAt(cover: Cover): Promise<Look> {
  const svg = whole(`<rect width="640" height="360" fill="#000"/>${picture(cover, TEST)}`);
  const { data, info } = await sharp(Buffer.from(svg))
    .resize(WIDE * 2, HIGH * 2)
    .resize(WIDE, HIGH)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number, c: number) =>
    (data[(y * info.width + x) * info.channels + c] ?? 0) / 255;

  const layout = new Array<number>(COLUMNS * ROWS).fill(0);
  const lines = new Array<number>(DIRECTIONS * 6).fill(0);
  let [ink, accent, middle] = [0, 0, 0];
  for (let y = 0; y < HIGH; y++)
    for (let x = 0; x < WIDE; x++) {
      const red = at(x, y, 0);
      if (red - at(x, y, 1) > 0.3) accent++;
      if (x > WIDE * 0.2 && x < WIDE * 0.8 && y > HIGH * 0.12 && y < HIGH * 0.88) {
        middle++;
        ink += red;
      }
      const cell = Math.floor((y * ROWS) / HIGH) * COLUMNS + Math.floor((x * COLUMNS) / WIDE);
      layout[cell] = (layout[cell] ?? 0) + red;
      if (!x || !y || x === WIDE - 1 || y === HIGH - 1) continue;
      const [gx, gy] = [at(x + 1, y, 0) - at(x - 1, y, 0), at(x, y + 1, 0) - at(x, y - 1, 0)];
      const strength = Math.hypot(gx, gy);
      if (strength < 0.03) continue;
      const turn = ((Math.atan2(gy, gx) + Math.PI) % Math.PI) / Math.PI;
      const part = Math.floor((x * 3) / WIDE) + 3 * Math.floor((y * 2) / HIGH);
      const slot = part * DIRECTIONS + Math.min(DIRECTIONS - 1, Math.floor(turn * DIRECTIONS));
      lines[slot] = (lines[slot] ?? 0) + strength;
    }
  const flipped = layout.map(
    (_, i) => layout[Math.floor(i / COLUMNS) * COLUMNS + COLUMNS - 1 - (i % COLUMNS)] ?? 0,
  );
  return {
    layout: unit(layout),
    mirrored: unit(flipped),
    lines: unit(lines, false),
    ink: ink / middle,
    accent: accent / (WIDE * HIGH),
  };
}

/** How much two covers look alike, from 0 to 1: both the masses and the lines must agree. */
export function likeness(a: Look, b: Look): number {
  const masses = Math.max(0, dot(a.layout, b.layout), dot(a.layout, b.mirrored));
  return Math.sqrt(masses * dot(a.lines, b.lines));
}

/**
 * Above this two covers are too much alike to stand on one page. Measured on
 * every scene: more than half of the pairs of one drawing are above, and one
 * pair in ten thousand of different drawings.
 */
export const TOO_ALIKE = 0.85;
/** The subject shows in the middle, which every crop keeps, and the accent is not hidden. */
export const legible = ({ ink, accent }: Look) => ink > 0.05 && ink < 0.85 && accent > 0.0003;

/**
 * The covers of all the articles, by ID. Articles choose in order of date, then
 * of ID, and look only at those before them: a new article does not change the
 * earlier covers. Each one takes the next scene of its subject, unless that
 * scene looks like a cover already chosen or does not read well.
 */
export async function buildCovers(articles: readonly (CoverArticle & { date: string })[]) {
  const key = (a: { date: string; id: string }) => `${a.date} ${a.id}`;
  const covers = new Map<string, Cover>();
  const looks: Look[] = [];
  const taken = new Map<string, number>();
  const drawn = new Set<string>();
  for (const article of [...articles].sort((a, b) => (key(a) < key(b) ? -1 : 1))) {
    const [first, second] = readSubjects(article.title.it, article.summary.it, article.themes);
    const main = first?.subject ?? "threads";
    const uses = (subject: CoverSubject, turn: number) => taken.get(`${subject} ${turn}`) ?? 0;
    const turnsOf = (subject: CoverSubject) => {
      const all = Array.from({ length: 2 * coverScenes(subject).length }, (_, turn) => turn);
      const least = Math.min(...all.map((turn) => uses(subject, turn)));
      return all.filter((turn) => uses(subject, turn) === least).map((turn) => ({ subject, turn }));
    };
    // The second subject steps in when it is nearly as strong and the main one has nothing new.
    const options = [
      ...turnsOf(main),
      ...(first && second && second.score >= Math.max(NAMED, first.score / 2)
        ? turnsOf(second.subject)
        : []),
    ];
    let best: { cover: Cover; look: Look; turn: number; cost: number } | undefined;
    for (const { subject, turn } of options) {
      const cover = buildCover(article, turn, subject === main ? undefined : subject);
      const look = await lookAt(cover);
      const alike = Math.max(0, ...looks.map((other) => likeness(look, other)));
      // A drawing that returns is alike by definition, mirrored or not.
      const again = drawn.has(`${subject} ${cover.scene}`) ? TOO_ALIKE : 0;
      const cost = Math.max(alike, again) + (legible(look) ? 0 : 1);
      if (!best || cost < best.cost) best = { cover, look, turn, cost };
      if (cost < TOO_ALIKE) {
        best = { cover, look, turn, cost };
        break;
      }
    }
    if (!best) continue;
    covers.set(article.id, best.cover);
    looks.push(best.look);
    const { subject, scene } = best.cover;
    drawn.add(`${subject} ${scene}`);
    taken.set(`${subject} ${best.turn}`, uses(subject, best.turn) + 1);
  }
  return covers;
}

export type ArticleCover = { ground: Cover["ground"]; markup: string };

/** The articles with the themes of the events they cite, a hint for the subject. */
export function articleThemes(articles: readonly Article[], events: readonly Event[]) {
  const themes = new Map(events.map((event) => [event.id, event.themes]));
  return articles.map((article) => ({
    ...article,
    themes: article.links.events.flatMap((id) => themes.get(id) ?? []),
  }));
}

/** The finished covers of the site. */
export async function articleCovers(
  articles: readonly Article[],
  events: readonly Event[],
): Promise<Map<string, ArticleCover>> {
  const covers = await buildCovers(articleThemes(articles, events));
  return new Map(
    [...covers].map(([id, cover]) => [id, { ground: cover.ground, markup: coverMarkup(cover) }]),
  );
}
