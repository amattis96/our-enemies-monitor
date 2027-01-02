import { describe, expect, it } from "vitest";
import {
  loudnessAt,
  MARKED_ROW,
  RIDGE_ROWS,
  type RidgeView,
  ridgeLine,
  ridgeY,
} from "../web/src/lib/podcast-ridges.ts";

const view: RidgeView = {
  width: 720,
  height: 90,
  center: 360,
  lift: 1,
  time: 0,
  peaks: [20, 80, 40, 100],
};

describe("podcast landscape", () => {
  it("is the same for the same moment and stays inside the picture", () => {
    expect(ridgeLine(view, 3)).toBe(ridgeLine({ ...view }, 3));
    for (const [width, height] of [
      [370, 72],
      [720, 88],
      [1200, 192],
    ] as const) {
      for (let time = 0; time < 40; time += 1.3) {
        for (let row = 0; row < RIDGE_ROWS; row++) {
          for (let x = 0; x <= width; x += 7) {
            const y = ridgeY({ ...view, width, height, center: width / 2, time }, row, x);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThanOrEqual(height);
          }
        }
      }
    }
  });

  it("follows the loudness of the episode away from the mountain", () => {
    const flat = { ...view, lift: 0 };
    expect(loudnessAt(view.peaks, 0)).toBe(0.2);
    expect(loudnessAt(view.peaks, 1)).toBe(1);
    expect(loudnessAt([], 0.5)).toBe(0);
    expect(ridgeY(flat, MARKED_ROW, 720 - 24)).toBeLessThan(ridgeY(flat, MARKED_ROW, 24));
  });
});
