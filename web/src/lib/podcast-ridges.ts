/**
 * The landscape of the podcast player: the «voice» cover (src/site/cover.ts),
 * a voice that becomes a mountain range, drawn for any size and moment.
 *
 * One ridge is marked. Along its whole length it follows the loudness stored
 * with the episode; the mountain around `center` and its movement are drawn,
 * not measured from the sound. Pure, so the page and the browser share it.
 */

export const RIDGE_ROWS = 11;
export const MARKED_ROW = 5;
/** Space kept at both ends of the time line, so that the needle stays whole. */
export const RIDGE_INSET = 24;

const STEP = 9;

export interface RidgeView {
  width: number;
  height: number;
  /** Where the mountain stands, in pixels from the left. */
  center: number;
  /** Height of the mountain: 0 flat, 1 full. */
  lift: number;
  /** Seconds of movement; the same value always gives the same drawing. */
  time: number;
  /** Loudness of the episode from start to end, 0–100. */
  peaks: readonly number[];
}

/** Loudness at a point of the time line (0–1), eased between two samples. */
export function loudnessAt(peaks: readonly number[], ratio: number): number {
  if (peaks.length === 0) return 0;
  const at = Math.max(0, Math.min(1, ratio)) * (peaks.length - 1);
  const i = Math.floor(at);
  const from = peaks[i] ?? 0;
  const to = peaks[i + 1] ?? from;
  const t = at - i;
  return (from + (to - from) * t * t * (3 - 2 * t)) / 100;
}

/** Height on screen of one ridge at `x`. */
export function ridgeY(view: RidgeView, row: number, x: number): number {
  const { width, height, center, lift, time, peaks } = view;
  const peak = height * 0.78;
  // The lines at rest leave the same space above and below.
  const base = height * (0.25 + (0.5 / (RIDGE_ROWS - 1)) * row);
  const spread = Math.max(46, Math.min(130, width * 0.12));
  const envelope = Math.exp(-(((x - center) / spread) ** 2));
  const marked = row === MARKED_ROW;
  const wave =
    (0.56 + 0.44 * Math.sin(x * (0.074 + (row % 4) * 0.009) + row * 2.4 + time * 0.9)) *
    (0.62 + 0.38 * Math.sin(x * (0.031 + (row % 3) * 0.006) + row * 4.1 - time * 0.55));
  // The ridges in front stay lower, so that they never bury the marked one.
  const gain = marked ? 1 : row > MARKED_ROW ? 0.5 : 0.62 + 0.3 * Math.sin(row * 1.9);
  const ground = marked
    ? loudnessAt(peaks, (x - RIDGE_INSET) / Math.max(1, width - 2 * RIDGE_INSET)) * height * 0.1
    : 1 + Math.sin(x * 0.045 + row * 3.3);
  // No summit leaves the picture, whatever the row.
  const rise = Math.min(gain * peak, base - ground - 4);
  return base - envelope * wave * rise * lift - ground;
}

/** SVG path of one ridge, a little wider than the view on both sides. */
export function ridgeLine(view: RidgeView, row: number): string {
  const n = (value: number) => value.toFixed(1);
  const count = Math.ceil((view.width + 2 * STEP) / STEP);
  let d = "";
  let px = -STEP;
  let py = ridgeY(view, row, px);
  d = `M${n(px)} ${n(py)}`;
  for (let i = 0; i <= count; i++) {
    const x = i * STEP;
    const y = ridgeY(view, row, x);
    d += `Q${n(px)} ${n(py)} ${n((px + x) / 2)} ${n((py + y) / 2)}`;
    px = x;
    py = y;
  }
  return d;
}

/** The same ridge closed below, to hide the ridges behind it. */
export function ridgeArea(line: string, view: RidgeView): string {
  return `${line}V${view.height + 4}H${-STEP}z`;
}
