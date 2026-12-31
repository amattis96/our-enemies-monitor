/** Shapes shared by the cover drawings: `cover.ts` and `cover-drawings.ts`. */

/**
 * One path: filled unless `stroke` gives a width. `accent` uses the second
 * tone, `ground` the colour of the paper, to hide what lies behind.
 */
export type CoverShape = {
  d: string;
  opacity: number;
  stroke?: number;
  accent?: boolean;
  ground?: boolean;
};

export type Random = (min: number, max: number) => number;
export type Point = [number, number];

/** Line weights of an engraving: a hairline, a drawn line, one marked line. */
export const HAIR = 1.3;
export const LINE = 2.2;
export const MARK = 4;

export const n = (value: number) => Math.round(value * 10) / 10;
export const range = (length: number) => Array.from({ length }, (_, i) => i);

export const ring = (cx: number, cy: number, rx: number, ry = rx, tilt = 0) => {
  const [dx, dy] = [rx * Math.cos(tilt), rx * Math.sin(tilt)];
  const arc = `A${n(rx)} ${n(ry)} ${n((tilt * 180) / Math.PI)} 1 0`;
  return `M${n(cx - dx)} ${n(cy - dy)}${arc} ${n(cx + dx)} ${n(cy + dy)}${arc} ${n(cx - dx)} ${n(cy - dy)}`;
};
export const box = (x: number, y: number, w: number, h: number) =>
  `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
export const line = (points: Point[]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`;
export const polygon = (points: Point[]) => `${line(points)}z`;

/** Smooth curve through points, for contours. */
export const curve = (points: Point[]) => {
  const [first, ...rest] = points;
  const last = rest.at(-1);
  if (!first || !last) return "";
  const middle = rest.slice(0, -1).map(([x, y], i) => {
    const next = rest[i + 1] ?? last;
    return `Q${n(x)} ${n(y)} ${n((x + next[0]) / 2)} ${n((y + next[1]) / 2)}`;
  });
  return `M${n(first[0])} ${n(first[1])}${middle.join("")}L${n(last[0])} ${n(last[1])}`;
};

/** Height of a terrain that changes slowly from one contour to the next. */
export const terrain = (random: Random) => {
  const [a, b, c, d] = [random(0, 6), random(0, 6), random(70, 110), random(150, 230)];
  return (x: number, level: number) =>
    15 * Math.sin(x / c + a + level * 0.22) + 24 * Math.sin(x / d + b - level * 0.13);
};
export const contours = (random: Random, from: number, count: number, step: number, calm = 1) => {
  const height = terrain(random);
  return range(count).map((i) =>
    curve(range(18).map((k) => [-20 + k * 40, from + i * step + height(k * 40, i) * calm])),
  );
};
