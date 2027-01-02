import { readFileSync } from "node:fs";
import sharp from "sharp";
import { repoPath } from "../pipeline/paths.ts";
import { COVER_SIZE, type Cover } from "./cover.ts";
import type { ArticleCover } from "./cover-choice.ts";

/**
 * The cover of an article as the picture that social platforms show with a
 * link. They do not read SVG or CSS variables, so the light colours of the
 * design tokens are worked out here. The blends repeat `.cover-*` in global.css.
 */
export const SOCIAL_SIZE = { width: 1200, height: 630 };
/** Square version, for the player that the system shows outside the page. */
export const ARTWORK_SIZE = { width: 1024, height: 1024 };

type Paint =
  | "accent"
  | "accent-wash"
  | "caution-wash"
  | "ink-2"
  | "ok"
  | "ok-wash"
  | "paper-sunken"
  | "pin-brass"
  | "seq-4";
type Blend = Paint | [part: number, of: Paint, over: Paint];
const LOOKS: Record<Cover["ground"], { ink: Blend; ground: Blend; accent: Paint }> = {
  blue: { ink: "seq-4", ground: "accent-wash", accent: "pin-brass" },
  brass: { ink: "pin-brass", ground: "caution-wash", accent: "accent" },
  green: { ink: "ok", ground: "ok-wash", accent: "pin-brass" },
  ink: { ink: "ink-2", ground: "paper-sunken", accent: "accent" },
  slate: {
    ink: [0.45, "accent", "ink-2"],
    ground: [0.13, "accent", "paper-sunken"],
    accent: "pin-brass",
  },
  umber: {
    ink: [0.45, "pin-brass", "ink-2"],
    ground: [0.13, "pin-brass", "paper-sunken"],
    accent: "accent",
  },
};

let tokens: string | undefined;
/** The first value of a token is the light one. */
export function designToken(name: Paint | "ink" | "paper"): string {
  tokens ??= readFileSync(repoPath("docs/design/tokens.css"), "utf8");
  const value = new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(tokens)?.[1];
  if (!value) throw new Error(`no light colour for --${name}`);
  return value;
}

type Triple = [number, number, number];
const toLab = (hex: string): Triple => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const toHex = ([L, a, b]: Triple): string => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return `#${[
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
    .map((v) => {
      const u = Math.min(1, Math.max(0, v));
      const c = u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055;
      return Math.round(c * 255)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
};

/** `color-mix(in oklab, of part, over)`. */
export function mix(part: number, of: string, over: string): string {
  const [a, b] = [toLab(of), toLab(over)];
  return toHex(a.map((v, i) => v * part + (b[i] ?? 0) * (1 - part)) as Triple);
}
const colour = (blend: Blend) =>
  typeof blend === "string"
    ? designToken(blend)
    : mix(blend[0], designToken(blend[1]), designToken(blend[2]));

export async function socialImage(
  { ground, markup }: ArticleCover,
  size = SOCIAL_SIZE,
): Promise<Buffer> {
  const look = LOOKS[ground];
  const [ink, paper, accent] = [colour(look.ink), colour(look.ground), designToken(look.accent)];
  const art = markup
    .replaceAll("currentColor", ink)
    .replaceAll("var(--cover-ground)", paper)
    .replaceAll("var(--cover-accent)", accent);
  // The largest part of the drawing with the shape of the picture, from its middle.
  const scale = Math.max(size.width / COVER_SIZE.width, size.height / COVER_SIZE.height);
  const [width, height] = [size.width / scale, size.height / scale];
  const [left, top] = [(COVER_SIZE.width - width) / 2, (COVER_SIZE.height - height) / 2];
  const area = `x="${left}" y="${top}" width="${width}" height="${height}"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="${left} ${top} ${width} ${height}"><defs><radialGradient id="light" cx=".5" cy=".25" r="1"><stop offset=".35" stop-color="${ink}" stop-opacity="0"/><stop offset="1" stop-color="${ink}" stop-opacity=".2"/></radialGradient></defs><rect ${area} fill="${paper}"/><rect ${area} fill="url(#light)"/>${art}</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}
