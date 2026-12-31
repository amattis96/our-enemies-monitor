import { Vector3 } from "three";
import { levels, mosaic, noise, plume } from "./cover-backdrops.ts";
import {
  box,
  type CoverShape,
  contours,
  curve,
  HAIR,
  LINE,
  line,
  MARK,
  n,
  type Point,
  polygon,
  type Random,
  range,
  ring,
} from "./cover-shapes.ts";
import {
  ball,
  block,
  type Camera,
  camera,
  cone,
  drum,
  type Piece,
  patch,
  pipe,
  rod,
  solids,
  trace,
  type Vec,
} from "./cover-solid.ts";

/**
 * Scenes of the second version of the engine, same rules as `cover.ts`. Most
 * are solids seen by a camera that the article moves a little. `behind` is the
 * backdrop of the article's second subject, or null.
 */
export type Scene = (random: Random, behind: CoverShape[] | null) => CoverShape[];

const TURN = 2 * Math.PI;
const hair = (d: string, opacity: number, accent = false): CoverShape => ({
  d,
  opacity,
  stroke: HAIR,
  accent,
});
const polar = (x: number, y: number, r: number, a: number): Point => [
  x + r * Math.cos(a),
  y + r * Math.sin(a),
];
/** Fine horizontal ruling, the plain backdrop of a plate. */
const ruled: CoverShape[] = [
  hair(
    range(34)
      .map((i) => `M-10 ${-6 + i * 11.4}H650`)
      .join(""),
    0.2,
  ),
];
/** A round shadow on the floor. */
const shadow = (view: Camera, x: number, z: number, r: number, y = 0): CoverShape => ({
  d: patch(
    range(36).map(
      (i): Vec => [x + r * Math.cos((i * TURN) / 36), y, z + r * Math.sin((i * TURN) / 36)],
    ),
    view,
  ),
  opacity: 0.13,
});
const circle = (at: Vec, r: number, view: Camera, axis: "x" | "y" | "z" = "y", sides = 40) =>
  patch(
    range(sides).map((i): Vec => {
      const [c, s] = [r * Math.cos((i * TURN) / sides), r * Math.sin((i * TURN) / sides)];
      if (axis === "x") return [at[0], at[1] + c, at[2] + s];
      if (axis === "y") return [at[0] + c, at[1], at[2] + s];
      return [at[0] + c, at[1] + s, at[2]];
    }),
    view,
  );
const pick = (random: Random, count: number) => Math.min(count - 1, Math.floor(random(0, count)));

/** Coins piled one on the other, each a little out of line. */
const coins = (random: Random, [x, z]: Point, count: number, r = 0.5, accent = false): Piece[] =>
  range(count).map((i) =>
    drum(
      [x + random(-0.04, 0.04), 0.09 + i * 0.18, z + random(-0.04, 0.04)],
      [r, r, 0.15],
      { tone: i % 2 ? 0.3 : 0.55, accent },
      undefined,
      22,
    ),
  );

/** Scenes of the new subjects. */
export const NEW_SCENES = {
  /** An hourglass among piles of coins. */
  pensions: (random, behind) => {
    const view = camera([random(-1.6, 1.6), 3.7, 11.5], [0, 1.75, 0], 27);
    const left = random(0.35, 0.6);
    // Half of the outline of the glass, from the neck to a plate.
    const radius = (h: number) =>
      0.09 + 1.02 * Math.sin((Math.min(1, h / 1.2) * Math.PI) / 2) ** 1.5;
    const side = new Vector3(view.at.z, 0, -view.at.x).normalize();
    const at = (r: number, y: number): Vec => [side.x * r, y, side.z * r];
    const middle = 2;
    const bulb = (from: number, to: number): Vec[] => {
      const steps = range(33).map((i) => from + ((to - from) * i) / 32);
      return [
        ...steps.map((y) => at(-radius(Math.abs(y - middle)), y)),
        ...steps.reverse().map((y) => at(radius(Math.abs(y - middle)), y)),
      ];
    };
    const posts = range(3).map((i) => {
      const a = 0.5 + (i * TURN) / 3;
      const [x, z] = [1.32 * Math.cos(a), 1.32 * Math.sin(a)];
      return { z, piece: rod([x, 0.3, z], [x, 3.7, z], 0.085, { tone: 0.7 }) };
    });
    const heap = range(15).map((i): Vec => {
      const r = -1 + i / 7;
      return at(r * 1.05, 0.42 + (1.25 - left) * (1 - Math.abs(r) ** 1.4) * 0.95);
    });
    const piles: [Point, number][] = [
      [[-3.5, -0.7], 9],
      [[-2.45, -1.2], 6],
      [[-2.65, 0.7], 4],
      [[2.6, -1.1], 3],
      [[3.6, -0.4], 5],
      [[2.7, 0.8], 2],
    ];
    const spare = pick(random, 2);
    return [
      ...(behind ?? ruled),
      ...solids([block([0, -0.12, 0], [9.6, 0.2, 4.4], { tone: 0.15 })], view),
      ...solids(
        [
          ...piles.flatMap(([spot, count], i) => coins(random, spot, count + ((i + spare) % 2))),
          drum([0, 0.2, 0], [1.6, 1.6, 0.26], { tone: 0.75, bold: true }, undefined, 36),
          ...posts.filter(({ z }) => z <= 0).map(({ piece }) => piece),
        ],
        view,
      ),
      { d: patch(bulb(0.38, 3.62), view), opacity: 1, ground: true },
      { d: patch(bulb(0.38, 3.62), view), opacity: 0.1 },
      { d: patch(bulb(2, 2 + 1.5 * left), view), opacity: 0.9, accent: true },
      { d: patch([...heap, at(1.05, 0.38), at(-1.05, 0.38)], view), opacity: 0.9, accent: true },
      { d: trace([at(0, middle), at(0, 0.6)], view), opacity: 1, stroke: LINE, accent: true },
      { d: patch(bulb(0.38, 3.62), view), opacity: 1, stroke: LINE },
      // The light on the glass.
      hair(
        [0.72, 0.84]
          .map((k) =>
            trace(
              range(9).map((i) => {
                const y = 2.5 + i * 0.12;
                return at(-radius(y - middle) * k, y);
              }),
              view,
            ),
          )
          .join(""),
        0.7,
      ),
      ...solids(
        [
          ...posts.filter(({ z }) => z > 0).map(({ piece }) => piece),
          drum([0, 3.8, 0], [1.6, 1.6, 0.26], { tone: 0.6, bold: true }, undefined, 36),
        ],
        view,
      ),
    ];
  },
  /** The case that carries the accounts, and the coins there are to share out. */
  budget: (random, behind) => {
    const view = camera([random(2.2, 3.8), 4.2, 10.5], [0, 1.15, 0], 28);
    const more = pick(random, 3);
    const piles: [Point, number][] = [
      [[2.75, 0.9], 6],
      [[3.75, 0.1], 4],
      [[2.9, -0.7], 8],
    ];
    return [
      ...(behind ?? ruled),
      ...solids([block([0, -0.12, 0], [10, 0.2, 4.6], { tone: 0.15 })], view),
      ...solids([block([-1, 1.35, 0], [4.7, 2.7, 1.25], { tone: 0.5, bold: true })], view),
      ...solids(
        [
          ...pipe(
            [
              [-1.85, 2.7, 0],
              [-1.8, 3.2, 0],
              [-1.55, 3.42, 0],
              [-0.45, 3.42, 0],
              [-0.2, 3.2, 0],
              [-0.15, 2.7, 0],
            ],
            0.12,
            { tone: 0.85 },
          ),
        ],
        view,
      ),
      // The flap, its two straps and their buckles, each in front of the one before.
      ...solids([block([-1, 2.1, 0.66], [4.7, 1.2, 0.08], { tone: 0.3, bold: true })], view),
      ...[-2.35, 0.35].flatMap((x) => [
        ...solids([block([x, 1.75, 0.74], [0.34, 1.9, 0.07], { tone: 0.8 })], view),
        ...solids([block([x, 1.35, 0.82], [0.56, 0.4, 0.08], { tone: 0.15, bold: true })], view),
      ]),
      ...solids(
        piles.flatMap(([spot, count], i) =>
          coins(random, spot, count + (i === more ? 1 : 0), 0.48, i === 0),
        ),
        view,
      ),
    ];
  },
  /** A machine with four rotors above the relief. */
  drone: (random, behind) => {
    const view = camera([random(-4, 4), 5.2, 9], [0, 0.1, 0], 31);
    const arms = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const;
    const marked = pick(random, 4);
    const land = noise(random);
    const pieces: Piece[] = [
      block([0, 0, 0], [1.1, 0.5, 1.7], { tone: 0.6, bold: true }),
      drum([0, -0.38, 0.55], [0.26, 0.2, 0.3], { tone: 0.9 }),
      ...arms.flatMap(([x, z]) => [
        rod([x * 0.4, 0.05, z * 0.6], [x * 2.1, 0.15, z * 1.6], 0.09, { tone: 0.5 }),
        drum([x * 2.1, 0.22, z * 1.6], [0.2, 0.24, 0.42], { tone: 0.75 }),
      ]),
    ];
    return [
      ...(behind ?? [
        hair(
          levels(
            (x, y) => land(x / 210, y / 120) + 0.3 * land(x / 80, y / 60),
            range(15).map((i) => -1 + i * 0.14),
            10,
          ).join(""),
          0.36,
        ),
      ]),
      ...solids(pieces, view),
      ...arms.flatMap(([x, z], i): CoverShape[] => {
        const at: Vec = [x * 2.1, 0.5, z * 1.6];
        const accent = i === marked;
        return [
          { d: circle(at, 1.28, view), opacity: accent ? 0.4 : 0.14, accent },
          hair([1.28, 1.2, 0.86, 0.5].map((r) => circle(at, r, view)).join(""), 0.85, accent),
          {
            d: trace(
              [
                [at[0] - 1.18 * Math.cos(i), at[1], at[2] - 1.18 * Math.sin(i)],
                [at[0] + 1.18 * Math.cos(i), at[1], at[2] + 1.18 * Math.sin(i)],
              ],
              view,
            ),
            opacity: 1,
            stroke: MARK,
            accent,
          },
        ];
      }),
    ];
  },
  /** Shells in a tray, one apart. */
  arms: (random, behind) => {
    const view = camera([random(3, 5), 5.4, 8.6], [0, 0.95, 0.2], 33);
    const marked = 7 + pick(random, 4);
    const pieces = range(18).flatMap((i): Piece[] => {
      const [x, z] = [((i % 6) - 2.5) * 1.12, (Math.floor(i / 6) - 1) * 1.2];
      const accent = i === marked;
      const y = accent ? 0.55 : 0;
      return [
        drum([x, y + 0.5, z], [0.4, 0.4, 1], { accent, tone: 0.45 }, undefined, 16),
        drum([x, y + 1.05, z], [0.43, 0.43, 0.1], { accent, tone: 0.8 }, undefined, 16),
        drum([x, y + 1.32, z], [0.36, 0.4, 0.44], { accent, tone: 0.3 }, undefined, 16),
        drum([x, y + 1.72, z], [0.25, 0.36, 0.36], { accent, tone: 0.3 }, undefined, 16),
        drum([x, y + 2.02, z], [0.1, 0.25, 0.24], { accent, tone: 0.75 }, undefined, 16),
      ];
    });
    return [
      ...(behind ?? ruled),
      ...solids([block([0, -0.22, 0], [7.4, 0.3, 4.2], { tone: 0.2 })], view),
      ...solids(pieces, view),
    ];
  },
  /** A column that rises and thins out. */
  fire: (random, behind) => {
    const from = random(210, 430);
    const drift = random(-0.6, 0.6);
    // Puffs that grow as they rise; the lower ones are in front.
    const puffs = range(46).map((i) => {
      const up = 1 - i / 45;
      const r = 17 + 52 * up ** 0.9 + random(-5, 7);
      const side = random(-1, 1) * (14 + 92 * up ** 1.1);
      return { x: from + drift * 170 * up ** 1.6 + side, y: 334 - 350 * up + random(-9, 9), r };
    });
    const ember = 42;
    return [
      ...(behind ?? [
        hair(
          range(18)
            .map((i) => ring(from, 372, 60 + i * 26))
            .join(""),
          0.22,
        ),
      ]),
      ...puffs.flatMap(({ x, y, r }, i): CoverShape[] => {
        const accent = i > ember;
        const folds = range(4).map((k) =>
          ring(x + r * 0.09 * k, y + r * 0.12 * k, r * (0.86 - k * 0.17)),
        );
        return [
          { d: ring(x, y, r), opacity: 1, ground: true },
          { d: ring(x, y, r), opacity: accent ? 0.85 : 0.16 + 0.3 * (i / 45), accent },
          { d: ring(x + r * 0.16, y + r * 0.2, r * 0.74), opacity: accent ? 0.4 : 0.13, accent },
          hair(folds.join(""), accent ? 0.9 : 0.5, accent),
          { d: ring(x, y, r), opacity: 0.85, stroke: HAIR + 0.3, accent },
        ];
      }),
      { d: "M-10 338H650V380H-10z", opacity: 1, ground: true },
      { d: "M-10 338H650V380H-10z", opacity: 0.8 },
    ];
  },
  /** Two rough grounds and the quiet strip between them. */
  truce: (random) => {
    const land = noise(random);
    const path = (y: number) => 320 + 90 * land(y / 260, 7) + (y - 200) * 0.25;
    const rows = range(34).map((i) => 62 + i * (4 + i * 0.29));
    return rows.flatMap((y, row): CoverShape[] => {
      const scale = 0.35 + (row / 34) * 1.1;
      const points = range(108).map((i): Point => {
        const x = -10 + i * 6.2;
        const far = Math.min(1, Math.max(0, (Math.abs(x - path(y)) - 26 * scale) / (95 * scale)));
        const rough = Math.abs(land(x / (46 * scale), row / 3)) + 0.4 * Math.abs(land(x / 15, row));
        return [x, y - far * far * rough * 52 * scale];
      });
      const d = line(points);
      return [
        { d: `${d}V380H-10z`, opacity: 1, ground: true },
        { d: `${d}V380H-10z`, opacity: 0.02 + row * 0.004 },
        hair(d, 0.45 + row * 0.014),
        {
          d: `M${n(path(y) - 15 * scale)} ${n(y)}H${n(path(y) + 15 * scale)}`,
          opacity: 1,
          stroke: LINE,
          accent: true,
        },
      ];
    });
  },
  /** Stamps on a watermarked page. */
  visas: (random, behind) => {
    const stamps = range(7).map((i) => ({
      x: 80 + (i % 4) * 160 + random(-26, 26) + (i > 3 ? 70 : 0),
      y: (i > 3 ? 262 : 102) + random(-18, 18),
      a: random(-0.4, 0.4),
      kind: i % 3,
    }));
    const marked = [1, 2, 5][pick(random, 3)];
    const stamp = ({ x, y, a, kind }: (typeof stamps)[number]) => {
      const at = (u: number, v: number): Point => [
        x + u * Math.cos(a) - v * Math.sin(a),
        y + u * Math.sin(a) + v * Math.cos(a),
      ];
      const frame = (w: number, h: number) =>
        kind === 0
          ? polygon(
              range(48).map((k) =>
                at(w * Math.cos((k * TURN) / 48), w * Math.sin((k * TURN) / 48)),
              ),
            )
          : kind === 1
            ? polygon([at(-w, -h), at(w, -h), at(w, h), at(-w, h)])
            : polygon(
                range(6).map((k) =>
                  at(w * 1.05 * Math.cos((k * TURN) / 6), w * 0.9 * Math.sin((k * TURN) / 6)),
                ),
              );
      const bars = [-24, 0, 24].map((v) =>
        line([at(-34 + Math.abs(v) * 0.5, v), at(34 - Math.abs(v) * 0.5, v)]),
      );
      return { edge: frame(72, 50), inner: frame(63, 42), bars: bars.join("") };
    };
    return [
      ...(behind ?? [
        hair(
          range(26)
            .map((r) =>
              curve(range(34).map((i) => [-10 + i * 20, r * 15 + 8 * Math.sin(i * 0.8 + r)])),
            )
            .join(""),
          0.3,
        ),
      ]),
      hair("M320 -10V370M326 -10V370", 0.5),
      ...stamps.flatMap((s, i): CoverShape[] => {
        const { edge, inner, bars } = stamp(s);
        const accent = i === marked;
        return [
          { d: edge, opacity: accent ? 0.16 : 0.07, accent },
          { d: edge, opacity: 0.9, stroke: MARK, accent },
          { d: inner, opacity: 0.8, stroke: HAIR, accent },
          { d: bars, opacity: 0.85, stroke: 7, accent },
        ];
      }),
    ];
  },
  /** A block of cells, some of which have left it. */
  leak: (random, behind) => {
    const view = camera([5.4, 4.6, 8.4], [0.7, 0.1, 0], 31);
    const size = 0.62;
    const cells = range(5 * 5 * 4).map((i) => {
      const [x, y, z] = [i % 5, Math.floor(i / 5) % 5, Math.floor(i / 25)];
      const out = x > 1 && random(0, 1) < (x - 1) * 0.16;
      const go = out ? random(1.1, 3.6) : 0;
      return {
        at: [
          (x - 3) * 0.72 + go,
          (y - 2) * 0.72 + go * random(-0.25, 0.35),
          (z - 1.5) * 0.72 + go * random(-0.2, 0.2),
        ] as Vec,
        out,
      };
    });
    return [
      ...(behind ?? ruled),
      ...solids(
        cells.map(({ at, out }) =>
          block(
            at,
            [size, size, size],
            { accent: out, tone: out ? 0.5 : 0.45 },
            out ? [random(-0.5, 0.5), random(-0.5, 0.5), 0] : undefined,
          ),
        ),
        view,
      ),
    ];
  },
  /** A face-less solid made of facets, coming apart. */
  synthetic: (random, behind) => {
    const [cx, cy, r] = [random(270, 330), 180, 142];
    const net = range(150).map((i) => {
      // Even points on a ball: the front half only is drawn.
      const [z, a] = [1 - (i + 0.5) / 75, i * 2.39996];
      const s = Math.sqrt(Math.max(0, 1 - z * z));
      return [s * Math.cos(a), s * Math.sin(a), z] as Vec;
    });
    const front = net.filter(([, , z]) => z > -0.02);
    const shards = mosaic(random, 150, 2).flatMap(({ at, cell }) => {
      const inside = Math.hypot(at[0] - cx, at[1] - cy) < r;
      if (!inside) return [];
      const middle: Point = at;
      return cell.map((p, i): Point[] => [middle, p, cell[(i + 1) % cell.length] ?? p]);
    });
    const drawn = shards.map((t) => {
      const [mx, my] = [0, 1].map((k) => t.reduce((s, p) => s + (p[k] ?? 0), 0) / 3) as [
        number,
        number,
      ];
      const [u, v] = [(mx - cx) / r, (my - cy) / r];
      const depth = Math.sqrt(Math.max(0, 1 - u * u - v * v));
      const away = Math.max(0, u - 0.05 + random(-0.1, 0.1)) ** 1.4 * random(20, 210);
      const shade = 0.9 - 0.75 * Math.max(0, -0.45 * u - 0.6 * v + 0.66 * depth);
      const d = polygon(
        t.map(([x, y]): Point => [x + away, y + away * (v * 0.7 + random(-0.03, 0.03))]),
      );
      return { d, shade: Math.min(0.92, shade + random(-0.08, 0.08)), far: away };
    });
    return [
      ...(behind ?? [
        hair(
          range(20)
            .map((i) => ring(cx, cy, r + 14 + i * 18))
            .join(""),
          0.24,
        ),
      ]),
      { d: front.length ? ring(cx - 4, cy, r - 8) : "", opacity: 0.1 },
      ...drawn.map(
        ({ d, shade, far }, i): CoverShape => ({
          d,
          opacity: shade,
          accent: far > 6 && i % 9 === 0,
        }),
      ),
      hair(drawn.map(({ d }) => d).join(""), 0.55),
    ];
  },
  /** The same window many times, one of them different. */
  clones: (random, behind) => {
    const [dx, dy] = [random(40, 48), random(19, 23)];
    const marked = 2 + pick(random, 3);
    return [
      ...(behind ?? ruled),
      ...range(7).flatMap((i): CoverShape[] => {
        const [x, y] = [58 + i * dx, 30 + i * dy];
        const accent = i === marked;
        return [
          { d: box(x, y, 262, 172), opacity: 1, ground: true },
          { d: box(x, y, 262, 172), opacity: accent ? 0.2 : 0.08 + i * 0.015, accent },
          { d: box(x, y, 262, 20), opacity: accent ? 1 : 0.5 + i * 0.05, accent },
          {
            d: [10, 22, 34].map((o) => ring(x + o, y + 10, 3.2)).join(""),
            opacity: 1,
            ground: true,
          },
          { d: box(x + 14, y + 34, 100, 72), opacity: 0.4, accent },
          {
            d: range(5)
              .map((k) => box(x + 126, y + 36 + k * 15, [118, 104, 122, 90, 60][k] ?? 90, 6))
              .join(""),
            opacity: 0.6,
            accent,
          },
          {
            d: range(3)
              .map((k) => box(x + 14, y + 120 + k * 14, [230, 214, 150][k] ?? 200, 5))
              .join(""),
            opacity: 0.45,
            accent,
          },
          { d: box(x, y, 262, 172), opacity: 0.95, stroke: LINE, accent },
        ];
      }),
    ];
  },
  /** Many short messages, one that stands out. */
  social: (random, behind) => {
    const bubbles: { x: number; y: number; w: number; h: number; left: boolean }[] = [];
    range(4).forEach((column) => {
      let y = -random(10, 50);
      while (y < 360) {
        const [w, h] = [random(92, 140), [34, 50, 66][pick(random, 3)] ?? 50];
        const left = random(0, 1) > 0.5;
        bubbles.push({ x: 14 + column * 158 + (left ? 0 : 146 - w), y, w, h, left });
        y += h + 22;
      }
    });
    const middle = bubbles.filter((b) => b.y > 90 && b.y < 220 && b.x > 120 && b.x < 460);
    const marked = middle[pick(random, middle.length)];
    const shape = ({ x, y, w, h, left }: (typeof bubbles)[number]) => {
      const [r, tip] = [12, left ? x + 4 : x + w - 4];
      const [a, b] = left ? [x + 30, x + 14] : [x + w - 14, x + w - 30];
      return `M${n(x + r)} ${n(y)}H${n(x + w - r)}Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}Q${n(x + w)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)}H${n(a)}L${n(tip)} ${n(y + h + 13)}L${n(b)} ${n(y + h)}H${n(x + r)}Q${n(x)} ${n(y + h)} ${n(x)} ${n(y + h - r)}V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}z`;
    };
    return [
      ...(behind ?? []),
      ...bubbles.flatMap((b): CoverShape[] => {
        const accent = b === marked;
        const rows = range(Math.floor((b.h - 14) / 14)).map((k) =>
          box(b.x + 13, b.y + 13 + k * 14, (b.w - 26) * random(0.5, 1), 5),
        );
        return [
          { d: shape(b), opacity: 1, ground: true },
          { d: shape(b), opacity: accent ? 0.9 : random(0.12, 0.42), accent },
          { d: rows.join(""), opacity: accent ? 1 : 0.65, ground: accent },
          hair(shape(b), 0.85, accent),
        ];
      }),
    ];
  },
  /** A pile of printed sheets. */
  press: (random, behind) => {
    const view = camera([random(-3, -1), 5.6, 7.4], [0, 0.7, 0], 29);
    const pile = range(13).map((i) => ({ y: i * 0.135, a: i === 12 ? 0.12 : random(-0.2, 0.2) }));
    const top = 13 * 0.135 - 0.06;
    const on = (u: number, v: number): Vec => {
      const a = 0.12;
      return [u * Math.cos(a) + v * Math.sin(a), top, -u * Math.sin(a) + v * Math.cos(a)];
    };
    const marked = pick(random, 3);
    const cut = (u: number, v: number, w: number, h: number) =>
      patch([on(u, v), on(u + w, v), on(u + w, v + h), on(u, v + h)], view);
    const columns = range(4).flatMap((c) =>
      range(17).map((r) => cut(-1.9 + c * 0.98, -0.42 + r * 0.115, r % 6 === 5 ? 0.5 : 0.84, 0.04)),
    );
    return [
      ...(behind ?? ruled),
      shadow(view, 0.1, 0.1, 3.1),
      ...solids(
        pile.map(({ y, a }, i) =>
          block(
            [0, y, 0],
            [4.3, 0.115, 3.2],
            { tone: i === 5 + marked ? 0.6 : 0.2, accent: i === 5 + marked },
            [0, a, 0],
          ),
        ),
        view,
      ),
      { d: cut(-1.9, -1.4, 3.78, 0.3), opacity: 0.92 },
      { d: cut(-1.9, -0.98, 1.82, 0.42), opacity: 0.45 },
      { d: cut(0.06, -0.98, 1.82, 0.14) + cut(0.06, -0.74, 1.5, 0.14), opacity: 0.8 },
      { d: columns.join(""), opacity: 0.55 },
    ];
  },
  /** A box with a slot and the sheet that goes in. */
  ballot: (random, behind) => {
    const view = camera([random(2.6, 4.4), 4, 8], [0, 1.5, 0], 34);
    const lean = random(-0.12, 0.12);
    return [
      ...(behind ?? ruled),
      shadow(view, 0.2, 0.2, 2.5),
      ...solids(
        [
          block([0, 0.95, 0], [3.4, 1.9, 2.3], { tone: 0.5, bold: true }),
          block([0, 1.98, 0], [3.7, 0.2, 2.6], { tone: 0.3, bold: true }),
        ],
        view,
      ),
      {
        d: patch(
          [
            [-1, 2.09, -0.1],
            [1, 2.09, -0.1],
            [1, 2.09, 0.1],
            [-1, 2.09, 0.1],
          ],
          view,
        ),
        opacity: 0.95,
      },
      ...solids(
        [
          block([0, 2.78, 0], [1.6, 1.4, 0.05], { accent: true, tone: 0.2, bold: true }, [
            0,
            0,
            lean,
          ]),
        ],
        view,
      ),
      {
        d: range(4)
          .map((k) =>
            trace(
              [
                [-0.52 - lean * (0.9 - k * 0.27), 3.2 - k * 0.27, 0.04],
                [0.5 - lean * (0.9 - k * 0.27) - (k % 2) * 0.3, 3.2 - k * 0.27, 0.04],
              ],
              view,
            ),
          )
          .join(""),
        opacity: 0.9,
        stroke: MARK,
        ground: true,
      },
      hair(
        range(9)
          .map((i) =>
            trace(
              [
                [-1.6, 0.2 + i * 0.18, 1.16],
                [1.6, 0.2 + i * 0.18, 1.16],
              ],
              view,
            ),
          )
          .join(""),
        0.4,
      ),
    ];
  },
  /** Blank boards held high. */
  protest: (random, behind) => {
    const boards = range(44).map((i) => {
      const row = Math.floor(i / 11);
      const k = 0.5 + row * 0.24;
      return {
        x: -20 + (i % 11) * 68 + random(-22, 22) + (row % 2) * 30,
        y: 96 + row * 52 + random(-24, 24),
        k,
        a: random(-0.24, 0.24),
        row,
      };
    });
    const front = boards.filter((b) => b.row === 3 && b.x > 140 && b.x < 500);
    const marked = front[pick(random, front.length)];
    return [
      ...(behind ?? [
        hair(
          range(22)
            .map((i) => ring(320, 420, 90 + i * 22))
            .join(""),
          0.28,
        ),
      ]),
      ...boards.flatMap((b): CoverShape[] => {
        const at = (u: number, v: number): Point => [
          b.x + (u * Math.cos(b.a) - v * Math.sin(b.a)) * b.k,
          b.y + (u * Math.sin(b.a) + v * Math.cos(b.a)) * b.k,
        ];
        const accent = b === marked;
        const face = polygon([at(-46, -34), at(46, -34), at(46, 30), at(-46, 30)]);
        return [
          {
            d: line([at(0, 30), at(0, 420)]),
            opacity: 0.8,
            stroke: b.row > 1 ? MARK : LINE,
            accent,
          },
          { d: face, opacity: 1, ground: true },
          { d: face, opacity: accent ? 0.95 : 0.16 + b.row * 0.17, accent },
          hair(
            range(5)
              .map((k) => line([at(-46, -34 + k * 13 + 6), at(46, -34 + k * 13 + 6)]))
              .join(""),
            accent ? 0.5 : 0.3,
          ),
          { d: face, opacity: 0.9, stroke: HAIR, accent },
        ];
      }),
    ];
  },
  /** A gavel on its block. */
  court: (random, behind) => {
    const view = camera([random(2.4, 4), 3.9, 8], [0.35, 0.85, 0], 28);
    const flat: Vec = [0, 0, Math.PI / 2];
    const head = (x: number, [a, b, h]: Vec, look = {}) =>
      drum([x - 0.75, 1.62, 0], [a, b, h], { tone: 0.5, ...look }, flat);
    return [
      ...(behind ?? ruled),
      shadow(view, 0.4, 0.2, 3),
      ...solids(
        [
          drum([-0.75, 0.16, 0], [1.42, 1.55, 0.32], { tone: 0.55, bold: true }),
          drum([-0.75, 0.42, 0], [1.2, 1.3, 0.2], { tone: 0.3 }),
        ],
        view,
      ),
      ...solids(
        [
          rod([-0.4, 1.62, 0.3], [2.5, 0.9, 2.6], 0.13, { tone: 0.6, bold: true }),
          rod([1.7, 1.1, 1.97], [2.6, 0.87, 2.68], 0.19, { tone: 0.75 }),
        ],
        view,
      ),
      ...solids(
        [
          head(-1.02, [0.7, 0.7, 0.34], { bold: true }),
          head(-0.72, [0.66, 0.56, 0.26]),
          head(0, [0.6, 0.6, 1.2], { bold: true }),
          head(-0.36, [0.64, 0.64, 0.12], { accent: true, tone: 0.6 }),
          head(0.36, [0.64, 0.64, 0.12], { accent: true, tone: 0.6 }),
          head(0.72, [0.56, 0.66, 0.26]),
          head(1.02, [0.7, 0.7, 0.34], { bold: true }),
        ],
        view,
      ),
    ];
  },
  /** Coins in piles of different height. */
  banks: (random, behind) => {
    const view = camera([random(2, 4), 4.6, 8.2], [0, 0.75, 0.2], 31);
    const piles = [
      [-2.9, -0.7],
      [-1.35, -1.2],
      [0.4, -1.1],
      [2.2, -0.8],
      [-2, 0.95],
      [-0.2, 0.8],
      [1.6, 1],
    ] as const;
    const marked = 4 + pick(random, 3);
    const coins = piles.flatMap(([x, z], p) => {
      const count = Math.floor(random(4, p < 4 ? 14 : 8));
      return range(count).map((i) =>
        drum(
          [x + random(-0.05, 0.05), 0.09 + i * 0.18, z + random(-0.05, 0.05)],
          [0.72, 0.72, 0.17],
          {
            tone: 0.35 + (i % 2) * 0.2,
            accent: p === marked && i === count - 1,
            bold: i === count - 1,
          },
        ),
      );
    });
    const tops = piles.map(([x, z], p) => {
      const pile = coins.filter(
        (c) =>
          Math.abs(c.matrix.elements[12] - x) < 0.06 && Math.abs(c.matrix.elements[14] - z) < 0.06,
      );
      const y = 0.18 * pile.length + 0.005;
      return hair(
        [0.6, 0.5, 0.22].map((r) => circle([x, y, z], r, view)).join(""),
        0.75,
        p === marked,
      );
    });
    // Back to front, each pile complete.
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0.1, 3.9),
      ...piles.flatMap(([x, z], p) => [
        ...solids(
          coins.filter(
            (c) =>
              Math.abs(c.matrix.elements[12] - x) < 0.06 &&
              Math.abs(c.matrix.elements[14] - z) < 0.06,
          ),
          view,
        ),
        ...(tops[p] ? [tops[p]] : []),
      ]),
    ];
  },
  /** Boxes inside boxes, and what the last one holds. */
  shells: (random, behind) => {
    const view = camera([random(3.4, 5), 3.8, 8], [0, -0.15, 0], 35);
    const twist = random(0.05, 0.12);
    const corners = range(8).map((i): Vec => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
    const sides = corners.flatMap((_, i) =>
      [1, 2, 4].filter((b) => !(i & b)).map((b) => [i, i | b] as const),
    );
    const frame = (size: number, a: number) => {
      const at = corners.map(
        ([x, y, z]): Vec => [
          size * (x * Math.cos(a) + z * Math.sin(a)),
          size * y * 0.82,
          size * (z * Math.cos(a) - x * Math.sin(a)),
        ],
      );
      return sides.map(([i, j]) => [at[i], at[j]] as [Vec, Vec]);
    };
    const sizes = [1.95, 1.56, 1.2, 0.86];
    const far = ([a, b]: [Vec, Vec]) =>
      view.at.distanceTo({
        x: (a[0] + b[0]) / 2,
        y: (a[1] + b[1]) / 2,
        z: (a[2] + b[2]) / 2,
      } as typeof view.at);
    const bars = sizes.map((s, k) => frame(s, k * twist * 2));
    const middle = view.at.length();
    const draw = (front: boolean) =>
      (front ? [...bars].reverse() : bars).flatMap((edges, k) => {
        const size = front ? sizes.length - 1 - k : k;
        return solids(
          edges
            .filter((e) => far(e) < middle === front)
            .map(([a, b]) => rod(a, b, 0.055 - size * 0.006, { tone: 0.55 - size * 0.08 }, 4)),
          view,
        );
      });
    return [
      ...(behind ?? ruled),
      ...draw(false),
      ...solids(
        [block([0, 0, 0], [0.8, 0.66, 0.8], { accent: true, tone: 0.5, bold: true }, [0, 0.5, 0])],
        view,
      ),
      ...draw(true),
    ];
  },
  /** Containers, stacked and ribbed. */
  trade: (random, behind) => {
    const view = camera([random(5, 6.4), 4.2, 8.6], [0, 1.2, 0], 35);
    const marked = pick(random, 3);
    const boxes = range(3).flatMap((z) =>
      range(2).flatMap((x) =>
        range(3 - (z === 2 ? 1 : 0)).map((y) => ({
          at: [(x - 0.5) * 3.35 + (y % 2) * 0.12, 0.5 + y * 1.02, (z - 1) * 1.2] as Vec,
          accent: z === 2 && y === marked % 2 && x === (marked > 0 ? 1 : 0),
          tone: random(0.2, 0.7),
        })),
      ),
    );
    return [
      ...(behind ?? ruled),
      {
        d: patch(
          [
            [-4, 0, -2.4],
            [4, 0, -2.4],
            [4, 0, 2.6],
            [-4, 0, 2.6],
          ],
          view,
        ),
        opacity: 0.13,
      },
      ...boxes
        .sort((a, b) => a.at[2] - b.at[2] || a.at[0] - b.at[0] || a.at[1] - b.at[1])
        .flatMap(({ at, accent, tone }) => {
          const [x, y, z] = at;
          return [
            ...solids([block(at, [3.2, 0.98, 1.1], { accent, tone, bold: true })], view),
            hair(
              range(17)
                .map((i) =>
                  trace(
                    [
                      [x - 1.45 + i * 0.18, y - 0.4, z + 0.55],
                      [x - 1.45 + i * 0.18, y + 0.4, z + 0.55],
                    ],
                    view,
                  ),
                )
                .join(""),
              0.6,
              accent,
            ),
            hair(
              [-0.28, 0.28]
                .map((o) =>
                  trace(
                    [
                      [x + 1.6, y - 0.42, z + o],
                      [x + 1.6, y + 0.42, z + o],
                    ],
                    view,
                  ),
                )
                .join(""),
              0.8,
              accent,
            ),
          ];
        }),
    ];
  },
  /** A round table and its seats. */
  diplomacy: (random, behind) => {
    const view = camera([random(-2.5, 2.5), 6.4, 7.6], [0, 0.05, 0.25], 38);
    const count = 14;
    const marked = 1 + pick(random, 3);
    const seat = (i: number) => {
      const a = (i * TURN) / count + 0.2;
      const [x, z] = [Math.cos(a), Math.sin(a)];
      const accent = i === marked;
      return [
        block([x * 3.15, 0.3, z * 3.15], [0.62, 0.55, 0.66], { accent, tone: 0.4 }, [0, -a, 0]),
        block([x * 3.5, 0.72, z * 3.5], [0.12, 0.72, 0.66], { accent, tone: 0.6 }, [0, -a, 0]),
      ];
    };
    const seats = range(count).flatMap(seat);
    const behindTable = seats.filter((p) => p.matrix.elements[14] < 0);
    const papers = range(count).map((i) => {
      const a = (i * TURN) / count + 0.2;
      const p = (r: number, o: number): Vec => [
        r * Math.cos(a) - o * Math.sin(a),
        1.02,
        r * Math.sin(a) + o * Math.cos(a),
      ];
      return patch([p(1.75, -0.24), p(2.35, -0.24), p(2.35, 0.24), p(1.75, 0.24)], view);
    });
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0, 4.2),
      ...solids(behindTable, view),
      ...solids([drum([0, 0.5, 0], [0.8, 1.2, 1], { tone: 0.7 })], view),
      ...solids(
        [drum([0, 0.92, 0], [2.6, 2.55, 0.18], { tone: 0.35, bold: true }, undefined, 56)],
        view,
      ),
      hair([1.5, 1.42, 0.7].map((r) => circle([0, 1.02, 0], r, view)).join(""), 0.6),
      { d: papers.join(""), opacity: 1, ground: true },
      hair(papers.join(""), 0.8),
      ...solids(
        seats.filter((p) => p.matrix.elements[14] >= 0),
        view,
      ),
    ];
  },
  /** Barrels, one of another colour. */
  oil: (random, behind) => {
    const view = camera([random(3, 5), 5, 8.6], [0, 0.7, 0], 35);
    const marked = 10 + pick(random, 4);
    const barrels = range(15).map((i) => ({
      x: ((i % 5) - 2) * 1.5 + (Math.floor(i / 5) % 2) * 0.72,
      z: (Math.floor(i / 5) - 1) * 1.45,
      accent: i === marked,
    }));
    return [
      ...(behind ?? ruled),
      shadow(view, 0.2, 0, 4.4),
      ...barrels
        .sort((a, b) => a.z * 2 + a.x * 0.8 - b.z * 2 - b.x * 0.8)
        .flatMap(({ x, z, accent }): CoverShape[] => {
          const facing = Math.atan2(view.at.z - z, view.at.x - x);
          return [
            ...solids(
              [drum([x, 0.9, z], [0.62, 0.62, 1.8], { accent, tone: 0.45 }, undefined, 20)],
              view,
            ),
            {
              d: [0.6, 1.2]
                .flatMap((y) => [y - 0.05, y + 0.05])
                .map((y) =>
                  trace(
                    range(15).map((k): Vec => {
                      const a = facing - Math.PI / 2 + (k * Math.PI) / 14;
                      return [x + 0.63 * Math.cos(a), y, z + 0.63 * Math.sin(a)];
                    }),
                    view,
                  ),
                )
                .join(""),
              opacity: 0.8,
              stroke: LINE,
              accent,
            },
            ...solids(
              [
                drum(
                  [x, 1.84, z],
                  [0.66, 0.66, 0.1],
                  { accent, tone: 0.3, bold: true },
                  undefined,
                  26,
                ),
              ],
              view,
            ),
            { d: circle([x, 1.9, z], 0.52, view), opacity: 0.25, accent },
            { d: circle([x + 0.26, 1.9, z + 0.12], 0.1, view), opacity: 0.9 },
          ];
        }),
    ];
  },
  /** Balls and rods, as in a chemistry room. */
  molecule: (random, behind) => {
    const view = camera([0, 1, 9.5], [0, 0, 0], 38);
    const turn = random(-0.35, 0.35);
    const hex = range(6).map(
      (k): Vec => [
        1.15 * Math.cos((k * TURN) / 6 + turn),
        1.15 * Math.sin((k * TURN) / 6 + turn),
        0.25 * (k % 2 ? 1 : -1),
      ],
    );
    const out = hex.map(
      ([x, y, z], k): Vec => [x * (k % 2 ? 2.05 : 1.85) + (k === 0 ? 0.35 : 0), y * 1.75, z * 3],
    );
    const more = [0, 3].map((k): Vec => {
      const [x, y, z] = out[k] ?? [0, 0, 0];
      return [x * 1.42, y + random(-0.9, 0.9), z + 0.4];
    });
    const marked = pick(random, 6);
    const rods: Piece[] = [
      ...hex.map((p, k) => rod(p, hex[(k + 1) % 6] ?? p, 0.1, { tone: 0.35 })),
      ...hex.map((p, k) => rod(p, out[k] ?? p, 0.1, { tone: 0.35 })),
      ...more.map((p, k) => rod(out[k * 3] ?? p, p, 0.1, { tone: 0.35 })),
    ];
    return [
      ...(behind ?? ruled),
      ...solids(
        [
          ...rods,
          ...hex.map((p) => ball(p, 0.42, { tone: 0.65 })),
          ...out.map((p, k) =>
            ball(p, k % 2 ? 0.3 : 0.5, { tone: 0.3, accent: k === marked, bold: k === marked }),
          ),
          ...more.map((p) => ball(p, 0.34, { tone: 0.75 })),
        ],
        view,
      ),
    ];
  },
  /** Drops on still water. */
  water: (random) => {
    const drops = [
      [random(150, 230), 150, 1],
      [random(400, 500), 110, 0.7],
      [random(320, 400), 262, 1.5],
      [random(40, 100), 290, 1.2],
    ] as const;
    return [
      { d: "M-10 -10H650V380H-10z", opacity: 0.08 },
      ...range(3).map((k) => ({ d: `M-10 ${150 + k * 75}H650V380H-10z`, opacity: 0.05 })),
      ...drops.flatMap(([x, y, k], i): CoverShape[] => [
        ...range(5).map((j) => ({
          d: ring(x, y, (96 - j * 18) * k, (34 - j * 6.4) * k),
          opacity: 0.07,
        })),
        hair(
          range(19)
            .map((j) =>
              ring(x, y, (10 + j * 11 + j * j * 0.34) * k, (3.5 + j * 3.9 + j * j * 0.12) * k),
            )
            .join(""),
          0.62,
        ),
        {
          d: [2, 5, 9].map((j) => ring(x, y, (10 + j * 11) * k, (3.5 + j * 3.9) * k)).join(""),
          opacity: 0.85,
          stroke: LINE,
          accent: i === 2,
        },
        {
          d: `M${n(x)} ${n(y - 58 * k)}C${n(x + 5 * k)} ${n(y - 44 * k)} ${n(x + 11 * k)} ${n(y - 36 * k)} ${n(x + 11 * k)} ${n(y - 28 * k)}A${n(11 * k)} ${n(11 * k)} 0 1 1 ${n(x - 11 * k)} ${n(y - 28 * k)}C${n(x - 11 * k)} ${n(y - 36 * k)} ${n(x - 5 * k)} ${n(y - 44 * k)} ${n(x)} ${n(y - 58 * k)}z`,
          opacity: 0.95,
          accent: i === 2,
        },
      ]),
    ];
  },
  /** The cells of a battery pack. */
  cells: (random, behind) => {
    const view = camera([random(2, 4), 6.6, 7.6], [0, 0.3, 0.1], 36);
    const marked = [22, 23, 31].map((i) => i + pick(random, 3));
    const items = range(54).map((i) => ({
      x: ((i % 9) - 4) * 0.86 + (Math.floor(i / 9) % 2) * 0.43,
      z: (Math.floor(i / 9) - 2.5) * 0.76,
      accent: marked.includes(i),
    }));
    return [
      ...(behind ?? ruled),
      ...solids([block([0.2, 0.1, 0], [8.5, 0.5, 5.1], { tone: 0.6, bold: true })], view),
      ...items.flatMap(({ x, z, accent }) => [
        ...solids(
          [drum([x, 0.72, z], [0.37, 0.37, 0.95], { accent, tone: 0.4 }, undefined, 14)],
          view,
        ),
        ...solids(
          [drum([x, 1.24, z], [0.15, 0.17, 0.1], { accent, tone: 0.85 }, undefined, 10)],
          view,
        ),
      ]),
    ];
  },
} satisfies Record<string, Scene>;

/** Second scenes of the subjects that had only one. */
export const OTHER_SCENES = {
  /** An abacus: the sums before the choices. */
  budget: (random, behind) => {
    const view = camera([random(-3, -1.8), 3.3, 10.5], [0, 1.9, 0], 28);
    const wires = range(5).map((i) => 0.85 + i * 0.58);
    const marked = 1 + pick(random, 3);
    return [
      ...(behind ?? ruled),
      ...solids([block([0, -0.12, 0], [9.5, 0.2, 4], { tone: 0.15 })], view),
      ...solids(
        wires.map((y) => rod([-2.7, y, 0], [2.7, y, 0], 0.045, { tone: 0.9 })),
        view,
      ),
      ...wires.flatMap((y, wire) => {
        // Nine beads, some moved to the other side.
        const moved = 2 + pick(random, 6);
        return solids(
          range(9).map((i) => {
            const x = i < moved ? -2.36 + i * 0.43 : 2.36 - (8 - i) * 0.43;
            const accent = wire === marked && i < moved;
            return rod([x - 0.18, y, 0], [x + 0.18, y, 0], 0.25, { tone: 0.4, accent }, 18);
          }),
          view,
        );
      }),
      ...solids(
        [
          block([0, 0.3, 0], [6, 0.34, 0.6], { tone: 0.6, bold: true }),
          block([0, 3.75, 0], [6, 0.34, 0.6], { tone: 0.5, bold: true }),
          block([-2.83, 2.02, 0], [0.34, 3.1, 0.6], { tone: 0.6, bold: true }),
          block([2.83, 2.02, 0], [0.34, 3.1, 0.6], { tone: 0.6, bold: true }),
        ],
        view,
      ),
    ];
  },
  /** An empty bench under a tree, and the stick left on it. */
  pensions: (random, behind) => {
    const view = camera([random(-2.4, -1.2), 2.9, 11], [0.3, 1.75, 0], 29);
    const slats = (y: number, z: number, count: number, up: boolean) =>
      range(count).map((i) =>
        block(
          up ? [0, y + i * 0.34, z - i * 0.06] : [0, y, z + i * 0.3],
          [4.6, up ? 0.24 : 0.1, up ? 0.09 : 0.24],
          {
            tone: 0.35,
          },
        ),
      );
    const crown = range(13).map((i) => {
      const a = i * 2.4 + random(-0.25, 0.25);
      const out = 1.35 * Math.sqrt(i / 13);
      const at: Vec = [3.5 + out * Math.cos(a), 3.75 + 0.72 * out * Math.sin(a), -1.4 - out * 0.3];
      return ball(at, random(0.6, 0.85), { tone: 0.35 });
    });
    const foot = random(1.0, 1.35);
    return [
      ...(behind ?? ruled),
      ...solids([block([0, -0.12, 0], [12, 0.2, 5], { tone: 0.15 })], view),
      ...solids([rod([3.6, 0, -1.4], [3.5, 3.6, -1.4], 0.2, { tone: 0.8 })], view),
      ...solids(crown, view),
      ...solids(
        [
          ...[-1.9, 1.9].flatMap((x) => [
            rod([x, 0, -0.45], [x, 2.5, -0.75], 0.09, { tone: 0.9 }),
            rod([x, 0, 0.55], [x, 1.05, 0.45], 0.09, { tone: 0.9 }),
            rod([x, 1.62, -0.6], [x, 1.62, 0.5], 0.08, { tone: 0.9 }),
          ]),
          ...slats(1.1, -0.45, 4, false),
          ...slats(1.55, -0.62, 3, true),
        ],
        view,
      ),
      ...solids(
        pipe(
          [
            [foot, 0.02, 1.1],
            [foot - 0.35, 1.95, 0.62],
            [foot - 0.42, 2.2, 0.56],
            [foot - 0.62, 2.3, 0.54],
            [foot - 0.82, 2.18, 0.56],
            [foot - 0.86, 2, 0.6],
          ],
          0.09,
          { accent: true, tone: 0.6, bold: true },
        ),
        view,
      ),
    ];
  },
  /** A transformer: tank, cooling fins and three bushings. */
  energy: (random, behind) => {
    const view = camera([random(3.6, 5), 3.6, 9.6], [0, 1.75, 0], 32);
    const marked = pick(random, 3);
    const fins = range(11).map((i) =>
      block([-1.75 + i * 0.35, 1.05, 1.2], [0.1, 1.35, 0.6], { tone: 0.45 }),
    );
    const bushing = (i: number): Piece[] => {
      const x = (i - 1) * 1.35;
      const accent = i === marked;
      return [
        rod([x, 2.1, 0], [x, 3.75, 0], 0.09, { accent, tone: 0.8 }),
        ...range(6).map((k) =>
          drum([x, 2.32 + k * 0.21, 0], [0.2, 0.36 - k * 0.02, 0.13], { accent, tone: 0.4 }),
        ),
        ball([x, 3.78, 0], 0.14, { accent, tone: 0.8 }),
      ];
    };
    // Wires leave the picture on both sides.
    const wires = range(3).map((i) => {
      const x = (i - 1) * 1.35;
      return range(13).map((k): Vec => {
        const t = k / 12;
        return [x + 9 * t, 3.85 + 1.6 * t * t - 0.9 * t, -5 * t];
      });
    });
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0.2, 3.5),
      ...wires.map((w, i) => ({
        d: trace(w, view),
        opacity: 0.8,
        stroke: LINE,
        accent: i === marked,
      })),
      ...solids([block([0, 0.16, 0], [4.7, 0.32, 2.3], { tone: 0.85, bold: true })], view),
      ...solids([block([0, 1.15, 0], [4.2, 1.7, 1.7], { tone: 0.5, bold: true })], view),
      ...fins.flatMap((fin) => solids([fin], view)),
      ...solids([block([0, 2.06, 0], [4.4, 0.14, 1.9], { tone: 0.3, bold: true })], view),
      ...range(3).flatMap((i) => bushing(i).flatMap((piece) => solids([piece], view))),
    ];
  },
  /** A lorry with its container. */
  trade: (random, behind) => {
    const view = camera([random(5.4, 6.8), 3, 11.4], [0, 1.2, 0], 26);
    const ribs = (z: number) =>
      range(24).map((i) =>
        trace(
          [
            [-3.3 + i * 0.2, 0.95, z],
            [-3.3 + i * 0.2, 2.55, z],
          ],
          view,
        ),
      );
    const wheels = [-2.9, -2.05, -1.2, 1.3, 2.62].flatMap((x) => [
      drum([x, 0.37, 0.62], [0.37, 0.37, 0.3], { tone: 1, bold: true }, [Math.PI / 2, 0, 0], 26),
      drum([x, 0.37, 0.78], [0.13, 0.13, 0.03], { tone: 0.3 }, [Math.PI / 2, 0, 0], 18),
    ]);
    return [
      ...(behind ?? ruled),
      shadow(view, -0.2, 0.1, 4),
      ...solids([block([-0.1, 0.66, 0], [6.9, 0.16, 1.1], { tone: 0.9 })], view),
      ...solids([block([-1, 1.75, 0], [4.8, 1.9, 1.6], { accent: true, tone: 0.45 })], view),
      hair(ribs(0.8).join(""), 0.65, true),
      ...solids([block([2.55, 1.45, 0], [1.5, 1.6, 1.55], { tone: 0.35, bold: true })], view),
      {
        d: patch(
          [
            [2.35, 1.5, 0.79],
            [3.12, 1.5, 0.79],
            [3.12, 2.08, 0.79],
            [2.35, 2.08, 0.79],
          ],
          view,
        ),
        opacity: 0.95,
        ground: true,
      },
      {
        d: patch(
          [
            [3.31, 1.45, -0.65],
            [3.31, 1.45, 0.65],
            [3.31, 2.1, 0.65],
            [3.31, 2.1, -0.65],
          ],
          view,
        ),
        opacity: 0.95,
        ground: true,
      },
      ...wheels.flatMap((wheel) => solids([wheel], view)),
    ];
  },
  /** An agreement: a sheet, its seal and a pen. */
  diplomacy: (random, behind) => {
    const view = camera([random(-1.6, 1.6), 6.6, 5.6], [0, 0, 0.1], 36);
    const sheet = (x: number, y: number, turn: number) => {
      const p = (u: number, v: number): Vec => [
        x + u * Math.cos(turn) - v * Math.sin(turn),
        y,
        u * Math.sin(turn) + v * Math.cos(turn),
      ];
      return { p, edge: patch([p(-1.5, -2), p(1.5, -2), p(1.5, 2), p(-1.5, 2)], view) };
    };
    const papers = [sheet(-1.75, 0, -0.1), sheet(1.75, 0.02, 0.08)];
    const right = papers[1] as (typeof papers)[0];
    const [sx, , sz] = right.p(0.7, 1.2);
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0.1, 4.1),
      ...papers.flatMap(({ p, edge }): CoverShape[] => [
        { d: edge, opacity: 1, ground: true },
        { d: edge, opacity: 0.14 },
        { d: edge, opacity: 0.9, stroke: LINE },
        hair(
          range(11)
            .map((i) => {
              const v = -1.5 + i * 0.22;
              return trace([p(-1.1, v), p(i % 4 === 3 ? 0.2 : 1.1, v)], view);
            })
            .join(""),
          0.8,
        ),
        hair(trace([p(-1.1, 1.45), p(0.1, 1.45)], view), 0.9),
      ]),
      ...solids([drum([sx, 0.08, sz], [0.42, 0.45, 0.14], { accent: true, tone: 0.5 })], view),
      hair(circle([sx, 0.16, sz], 0.28, view), 0.9),
      ...solids(
        [
          rod([-2.3, 0.14, 1.45], [-0.1, 0.62, 0.1], 0.1, { tone: 0.6, bold: true }),
          cone([-2.42, 0.1, 1.53], [0.09, 0.3], { tone: 0.9 }, [Math.PI / 2, -0.98, 0]),
        ],
        view,
      ),
    ];
  },
  /** Polling booths, one with its curtain drawn. */
  ballot: (random, behind) => {
    const marked = 1 + pick(random, 2);
    return [
      ...(behind ?? ruled),
      { d: box(-10, 304, 660, 70), opacity: 0.16 },
      ...range(4).flatMap((i): CoverShape[] => {
        const x = 62 + i * 134;
        const accent = i === marked;
        const folds = range(accent ? 15 : 8);
        const width = accent ? 100 : 44;
        return [
          { d: box(x, 84, 114, 226), opacity: 1, ground: true },
          { d: box(x, 84, 114, 226), opacity: 0.3 },
          { d: box(x + 7, 112, 100, 198), opacity: 0.55 },
          { d: box(x + 50, 212, 57, 9), opacity: accent ? 0 : 0.95 },
          { d: box(x + 7, 112, width, 158), opacity: 1, ground: true },
          { d: box(x + 7, 112, width, 158), opacity: accent ? 0.85 : 0.35, accent },
          {
            d: folds
              .map((k) => {
                const u = x + 7 + ((k + 0.5) * width) / folds.length;
                return `M${n(u)} 112C${n(u - 3)} 165 ${n(u + 3)} 215 ${n(u)} 270`;
              })
              .join(""),
            opacity: 0.75,
            stroke: HAIR,
            ground: accent,
          },
          { d: box(x, 84, 114, 226), opacity: 0.9, stroke: LINE },
          { d: box(x - 5, 76, 124, 12), opacity: 0.95 },
        ];
      }),
    ];
  },
  /** A fixed-wing drone over the ground it films. */
  drone: (random, behind) => {
    const view = camera([random(-3.4, -2.2), 7.4, 6.6], [-0.7, 0, 0.35], 40);
    const land = noise(random);
    const wing = (s: number): Vec[] => [
      [0.75, 0.06, s * 0.25],
      [-0.35, 0.16, s * 3.5],
      [-0.85, 0.16, s * 3.5],
      [-0.6, 0.06, s * 0.25],
    ];
    const tail = (s: number): Vec[] => [
      [-2.3, 0.1, 0],
      [-2.75, 0.75, s * 0.95],
      [-3.1, 0.75, s * 0.95],
      [-2.95, 0.1, 0],
    ];
    const plate = (points: Vec[], opacity: number, accent = false): CoverShape[] => [
      { d: patch(points, view), opacity: 1, ground: true },
      { d: patch(points, view), opacity, accent },
      { d: patch(points, view), opacity: 0.95, stroke: LINE, accent },
    ];
    const spars = (s: number) =>
      range(12)
        .map((i) => {
          const t = (i + 1) / 13;
          const z = s * (0.25 + 3.25 * t);
          return trace(
            [
              [0.75 - 1.1 * t, 0.06 + 0.1 * t, z],
              [-0.6 - 0.25 * t, 0.06 + 0.1 * t, z],
            ],
            view,
          );
        })
        .join("");
    return [
      ...(behind ?? [
        hair(
          levels(
            (x, y) => land(x / 230, y / 130) + 0.3 * land(x / 90, y / 65),
            range(15).map((i) => -1 + i * 0.14),
            10,
          ).join(""),
          0.36,
        ),
      ]),
      ...plate(tail(-1), 0.6),
      ...plate(wing(-1), 0.55),
      hair(spars(-1), 0.7),
      ...solids(
        [
          rod([-3, 0.1, 0], [1.1, 0.1, 0], 0.2, { tone: 0.5, bold: true }, 18),
          ball([1.15, 0.12, 0], 0.32, { tone: 0.35, bold: true }),
          ball([0.95, -0.22, 0.05], 0.2, { accent: true, tone: 0.6 }),
        ],
        view,
      ),
      ...plate(tail(1), 0.45),
      ...plate(wing(1), 0.4),
      hair(spars(1), 0.7),
      ...plate(
        [
          [-0.13, 0.13, 2.75],
          [-0.35, 0.16, 3.5],
          [-0.85, 0.16, 3.5],
          [-0.79, 0.15, 2.75],
        ],
        0.95,
        true,
      ),
    ];
  },
  /** Volumes of the law, one of another colour. */
  court: (random, behind) => {
    const view = camera([random(3.2, 4.6), 3.6, 8], [0, 1.25, 0], 33);
    const marked = 1 + pick(random, 3);
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0, 3.4),
      ...range(5).flatMap((i): CoverShape[] => {
        const [w, h] = [random(3.5, 4.2), 0.52];
        const [y, turn] = [0.27 + i * 0.55, random(-0.16, 0.16)];
        const accent = i === marked;
        const at = (x: number, up: number, z: number): Vec => [
          x * Math.cos(turn) + z * Math.sin(turn),
          y + up,
          -x * Math.sin(turn) + z * Math.cos(turn),
        ];
        const front = 1.31;
        return [
          ...solids(
            [block([0, y, 0], [w, h, 2.6], { accent, tone: 0.5, bold: true }, [0, turn, 0])],
            view,
          ),
          // The spine, with its raised bands, and the edge of the pages.
          {
            d: [-0.36, -0.3, 0.3, 0.36]
              .map((u) =>
                patch(
                  [
                    at(w * u, -h / 2, front),
                    at(w * u + 0.07, -h / 2, front),
                    at(w * u + 0.07, h / 2, front),
                    at(w * u, h / 2, front),
                  ],
                  view,
                ),
              )
              .join(""),
            opacity: 0.9,
            ground: true,
          },
          {
            d: patch(
              [
                at(w / 2 + 0.01, -0.19, -1.25),
                at(w / 2 + 0.01, -0.19, 1.15),
                at(w / 2 + 0.01, 0.19, 1.15),
                at(w / 2 + 0.01, 0.19, -1.25),
              ],
              view,
            ),
            opacity: 0.92,
            ground: true,
          },
          hair(
            [-0.12, -0.06, 0, 0.06, 0.12]
              .map((u) => trace([at(w / 2 + 0.01, u, -1.25), at(w / 2 + 0.01, u, 1.15)], view))
              .join(""),
            0.8,
            accent,
          ),
        ];
      }),
    ];
  },
  /** A satellite with its wings open. */
  orbit: (random, behind) => {
    const view = camera([random(2, 4.6), 3.4, 8], [0, 0.15, 0], 37);
    const wing = (s: number) =>
      range(3).map((i) =>
        block(
          [s * (1.45 + i * 1.3), 0, 0],
          [1.2, 0.05, 1.7],
          { tone: 0.75, bold: true },
          [0.55, 0, 0],
        ),
      );
    const cells = [-1, 1].flatMap((s) =>
      range(3).flatMap((i) => {
        const at = (u: number, v: number): Vec => [
          s * (1.45 + i * 1.3) + u,
          0.03 - v * Math.sin(0.55),
          v * Math.cos(0.55),
        ];
        return [
          ...range(5).map((k) =>
            trace([at(-0.4 + k * 0.2, -0.82), at(-0.4 + k * 0.2, 0.82)], view),
          ),
          ...range(5).map((k) =>
            trace([at(-0.58, -0.55 + k * 0.275), at(0.58, -0.55 + k * 0.275)], view),
          ),
        ];
      }),
    );
    const sky = range(80).map(() => ring(random(0, 640), random(0, 360), random(0.7, 1.9)));
    return [
      ...(behind ?? [
        { d: sky.join(""), opacity: 0.6 },
        hair(
          range(14)
            .map((i) => ring(160, 700, 380 + i * (16 + i)))
            .join(""),
          0.35,
        ),
      ]),
      ...solids([rod([-4.4, 0, 0], [4.4, 0, 0], 0.05, { tone: 0.6 })], view),
      ...solids([...wing(-1), ...wing(1)], view),
      { d: cells.join(""), opacity: 0.8, stroke: HAIR, ground: true },
      ...solids(
        [
          block([0, 0, 0], [1.15, 1.35, 1.15], { accent: true, tone: 0.35, bold: true }),
          drum([0, 1, 0], [0.75, 0.18, 0.5], { tone: 0.3, bold: true }),
        ],
        view,
      ),
      ...solids(
        [
          rod([0, 1.2, 0], [0, 1.85, 0], 0.03, { tone: 0.9 }),
          ball([0, 1.9, 0], 0.09, { accent: true }),
        ],
        view,
      ),
    ];
  },
  /** One package on its board, seen close. */
  chip: (random, behind) => {
    const view = camera([random(2.6, 4), 5.6, 6.6], [0, 0, 0], 32);
    const pins = range(48).map((i) => {
      const [side, k] = [Math.floor(i / 12), (i % 12) - 5.5];
      const a = (side * Math.PI) / 2;
      const spin = (u: number, v: number): [number, number] => [
        u * Math.cos(a) - v * Math.sin(a),
        u * Math.sin(a) + v * Math.cos(a),
      ];
      return {
        at: spin(k * 0.27, 1.92),
        out: spin(k * 0.27, 2.5),
        on: spin(k * 0.27 + (k > 0 ? 1 : -1) * 0.9, 3.4),
        end: spin(k * 0.27 + (k > 0 ? 1 : -1) * 0.9, 9),
        a,
      };
    });
    const marked = pick(random, 48);
    const track = (p: (typeof pins)[number]) =>
      trace(
        [p.at, p.out, p.on, p.end].map(([x, z]): Vec => [x, -0.2, z]),
        view,
      );
    return [
      ...(behind ?? []),
      { d: "M-10 -10H650V380H-10z", opacity: 0.08 },
      {
        d: pins
          .filter((_, i) => i !== marked)
          .map(track)
          .join(""),
        opacity: 0.55,
        stroke: LINE,
      },
      { d: pins[marked] ? track(pins[marked]) : "", opacity: 1, stroke: MARK, accent: true },
      ...solids(
        pins.map((p, i) =>
          block(
            [p.at[0], -0.08, p.at[1]],
            [0.13, 0.16, 0.5],
            { tone: 0.25, accent: i === marked },
            [0, p.a, 0],
          ),
        ),
        view,
      ),
      ...solids([block([0, 0.14, 0], [3.6, 0.5, 3.6], { tone: 0.95, bold: true })], view),
      ...solids([block([0, 0.42, 0], [2.3, 0.08, 2.3], { tone: 0.35 })], view),
      ...solids(
        [block([0, 0.5, 0], [1.25, 0.1, 1.25], { accent: true, tone: 0.5, bold: true })],
        view,
      ),
      hair(
        range(5)
          .flatMap((i) => [
            trace(
              [
                [-0.5 + i * 0.25, 0.56, -0.62],
                [-0.5 + i * 0.25, 0.56, 0.62],
              ],
              view,
            ),
            trace(
              [
                [-0.62, 0.56, -0.5 + i * 0.25],
                [0.62, 0.56, -0.5 + i * 0.25],
              ],
              view,
            ),
          ])
          .join(""),
        0.7,
      ),
    ];
  },
  /** Cooling towers over the plain. */
  nuclear: (random, behind) => {
    const view = camera([0, 1.4, 10], [0, 1.7, 0], 31);
    const tower = (x: number, z: number, size: number, accent: boolean): CoverShape[] => {
      const radius = (t: number) => size * (0.62 + 1.5 * (t - 0.72) ** 2);
      const rib = (s: number) =>
        range(15).map((k): Vec => [x + s * radius(k / 14), (k / 14) * 3.1 * size, z]);
      const [left, right] = [rib(-1), rib(1)];
      const body = patch([...left, ...[...right].reverse()], view);
      const top = 3.1 * size;
      const lines = range(23).map((i) =>
        trace(rib(Math.sin(-Math.PI / 2 + ((i + 1) * Math.PI) / 24)), view),
      );
      return [
        { d: body, opacity: 1, ground: true },
        { d: body, opacity: 0.26 },
        ...range(5).map((k) => ({
          d: patch([...rib(-0.1 + k * 0.2), ...[...right].reverse()], view),
          opacity: 0.17,
        })),
        hair(lines.join(""), 0.55),
        { d: circle([x, top, z], radius(1), view), opacity: 1, ground: true },
        { d: circle([x, top, z], radius(1), view), opacity: 0.6, accent },
        { d: `${body}${circle([x, top, z], radius(1), view)}`, opacity: 0.95, stroke: LINE },
      ];
    };
    const wind = plume(random, random(330, 380), 90, 22, 30).join("");
    return [
      ...(behind ?? [
        hair(
          range(22)
            .map((i) => `M-10 ${10 + i * 12}H650`)
            .join(""),
          0.22,
        ),
      ]),
      hair(wind, 0.34),
      ...tower(random(2.4, 3), -3, 0.8, false),
      ...tower(random(-3.2, -2.6), -1.4, 0.95, false),
      ...tower(random(-0.2, 0.4), 0.6, 1.08, true),
      { d: `M-10 ${n(view.project([0, 0, 0.9])[1])}H650V380H-10z`, opacity: 0.85 },
    ];
  },
  /** Piers and hulls from above. */
  port: (random) => {
    const hull = (x: number, y: number, w: number, l: number) =>
      `M${n(x)} ${n(y)}C${n(x + w * 0.9)} ${n(y + l * 0.12)} ${n(x + w)} ${n(y + l * 0.24)} ${n(x + w)} ${n(y + l * 0.4)}V${n(y + l)}H${n(x - w)}V${n(y + l * 0.4)}C${n(x - w)} ${n(y + l * 0.24)} ${n(x - w * 0.9)} ${n(y + l * 0.12)} ${n(x)} ${n(y)}z`;
    const piers = range(5).map((i) => 40 + i * 145);
    const ships = piers.flatMap((x) =>
      [-1, 1].flatMap((s) =>
        random(0, 1) > 0.22
          ? [{ x: x + s * 46, y: random(96, 150), w: random(17, 22), l: random(140, 180) }]
          : [],
      ),
    );
    const near = ships.flatMap((s, i) => (s.x > 130 && s.x < 510 ? [i] : []));
    const marked = near[pick(random, near.length)];
    const cargo = (s: (typeof ships)[number]) =>
      range(7)
        .flatMap((r) =>
          range(3).map((c) =>
            box(
              s.x - s.w * 0.78 + c * s.w * 0.54,
              s.y + s.l * 0.36 + r * s.l * 0.078,
              s.w * 0.46,
              s.l * 0.06,
            ),
          ),
        )
        .join("");
    return [
      hair(contours(random, -6, 27, 14, 0.5).join(""), 0.42),
      {
        d: `M-10 322H650V380H-10z${piers.map((x) => box(x - 20, 90, 40, 240)).join("")}`,
        opacity: 1,
        ground: true,
      },
      {
        d: `M-10 322H650V380H-10z${piers.map((x) => box(x - 20, 90, 40, 240)).join("")}`,
        opacity: 0.4,
      },
      {
        d: piers.flatMap((x) => range(9).map((k) => box(x - 14, 100 + k * 24, 28, 15))).join(""),
        opacity: 0.45,
      },
      ...ships.flatMap((s, i): CoverShape[] => {
        const accent = i === marked;
        return [
          { d: hull(s.x, s.y, s.w, s.l), opacity: 1, ground: true },
          { d: hull(s.x, s.y, s.w, s.l), opacity: accent ? 0.95 : 0.7, accent },
          { d: cargo(s), opacity: 0.75, ground: true },
        ];
      }),
      hair(
        ships
          .map(
            (s) =>
              `M${n(s.x)} ${n(s.y - 6)}L${n(s.x - s.w * 2)} ${n(s.y - 56)}M${n(s.x)} ${n(s.y - 6)}L${n(s.x + s.w * 2)} ${n(s.y - 56)}`,
          )
          .join(""),
        0,
      ),
    ];
  },
  /** Cartons in a pile. */
  parcels: (random, behind) => {
    const view = camera([random(3.6, 5), 4.4, 8.2], [0, 1.1, 0], 30);
    const plan = [
      [-2, 0, -0.6, 1.7, 1.2, 1.5],
      [0, 0, -0.7, 1.9, 1.5, 1.6],
      [2, 0, -0.5, 1.6, 1.1, 1.5],
      [-1.3, 0, 1.2, 1.6, 0.9, 1.3],
      [0.9, 0, 1.3, 1.9, 1.1, 1.3],
      [-1.8, 1.2, -0.6, 1.3, 1, 1.2],
      [0.1, 1.5, -0.7, 1.4, 1.1, 1.3],
      [1, 1.1, 1.25, 1.1, 0.8, 1],
    ] as const;
    const marked = 3 + pick(random, 5);
    return [
      ...(behind ?? ruled),
      shadow(view, 0.2, 0.3, 3.9),
      ...plan.flatMap(([x, y, z, w, h, d], i): CoverShape[] => {
        const a = random(-0.13, 0.13);
        const at = (u: number, v: number, t: number): Vec => [
          x + u * Math.cos(a) + t * Math.sin(a),
          y + v,
          z - u * Math.sin(a) + t * Math.cos(a),
        ];
        const accent = i === marked;
        return [
          ...solids(
            [
              block(
                [x, y + h / 2, z],
                [w, h, d],
                { accent, tone: random(0.25, 0.55), bold: true },
                [0, a, 0],
              ),
            ],
            view,
          ),
          {
            d:
              patch(
                [
                  at(-0.12, h, -d / 2),
                  at(0.12, h, -d / 2),
                  at(0.12, h, d / 2),
                  at(-0.12, h, d / 2),
                ],
                view,
              ) +
              patch(
                [
                  at(-0.12, h, d / 2),
                  at(0.12, h, d / 2),
                  at(0.12, h * 0.68, d / 2),
                  at(-0.12, h * 0.68, d / 2),
                ],
                view,
              ),
            opacity: 0.55,
          },
          {
            d: patch(
              [
                at(w * 0.12, h * 0.2, d / 2),
                at(w * 0.4, h * 0.2, d / 2),
                at(w * 0.4, h * 0.48, d / 2),
                at(w * 0.12, h * 0.48, d / 2),
              ],
              view,
            ),
            opacity: 0.9,
            ground: true,
          },
        ];
      }),
    ];
  },
  /** Shelves of crates in a store. */
  depots: (random) => {
    const view = camera([random(3.4, 4.6), 3, 9], [0, 1.7, 0], 31);
    const marked = pick(random, 5) + 5;
    const levelsAt = [0, 1.3, 2.6];
    return [
      ...ruled,
      {
        d: patch(
          [
            [-9, 0, 2.6],
            [9, 0, 2.6],
            [9, 0, -1],
            [-9, 0, -1],
          ],
          view,
        ),
        opacity: 0.12,
      },
      ...solids(
        range(6).map((i) =>
          rod([-5 + i * 2, 0, -0.7], [-5 + i * 2, 4, -0.7], 0.06, { tone: 0.6 }, 4),
        ),
        view,
      ),
      ...levelsAt.flatMap((y, l) => [
        ...solids([block([0, y + 0.06, 0], [10.2, 0.12, 1.5], { tone: 0.6 })], view),
        ...range(5).flatMap((i) => {
          const accent = l * 5 + i === marked;
          const [w, h] = [random(1.1, 1.6), random(0.6, 1)];
          return random(0, 1) > 0.1 || accent
            ? [
                ...solids(
                  [
                    block([-4 + i * 2, y + 0.12 + h / 2, 0], [w, h, 1.1], {
                      accent,
                      tone: random(0.2, 0.55),
                      bold: accent,
                    }),
                  ],
                  view,
                ),
                hair(
                  [0.33, 0.66]
                    .map((t) =>
                      trace(
                        [
                          [-4 + i * 2 - w / 2, y + 0.12 + h * t, 0.55],
                          [-4 + i * 2 + w / 2, y + 0.12 + h * t, 0.55],
                        ],
                        view,
                      ),
                    )
                    .join(""),
                  0.7,
                ),
              ]
            : [];
        }),
      ]),
      ...solids(
        range(6).map((i) =>
          rod([-5 + i * 2, 0, 0.75], [-5 + i * 2, 4, 0.75], 0.07, { tone: 0.8 }, 4),
        ),
        view,
      ),
    ];
  },
  /** A horn and the sound that leaves it. */
  voice: (random, behind) => {
    const [x, y, a] = [random(200, 240), random(196, 214), random(-0.3, -0.16)];
    const on = (u: number, v: number): Point => [
      x + u * Math.cos(a) - v * Math.sin(a),
      y + u * Math.sin(a) + v * Math.cos(a),
    ];
    const wide = (u: number) => 15 + 0.0021 * (u + 110) ** 2;
    const side = (s: number) =>
      range(21).map((k): Point => on(-110 + k * 10, s * wide(-110 + k * 10)));
    const body = polygon([...side(-1), ...side(1).reverse()]);
    const mouth = (r: number) =>
      polygon(
        range(40).map((k) =>
          on(90 + 0.3 * r * Math.cos((k * TURN) / 40), r * Math.sin((k * TURN) / 40)),
        ),
      );
    const r = wide(90);
    const arcs = range(15).map((i) =>
      curve(range(15).map((k) => polar(...on(70, 0), 118 + i * 25, a - 0.62 + (k * 1.24) / 14))),
    );
    const marked = 1 + pick(random, 4);
    return [
      ...(behind ?? ruled),
      {
        d: arcs.filter((_, i) => i !== marked && i % 2 === 0).join(""),
        opacity: 0.6,
        stroke: LINE,
      },
      hair(arcs.filter((_, i) => i !== marked && i % 2 === 1).join(""), 0.6),
      { d: arcs[marked] ?? "", opacity: 1, stroke: 7, accent: true },
      { d: polygon([on(-160, -21), on(-110, -17), on(-110, 17), on(-160, 21)]), opacity: 0.95 },
      {
        d: `${line([on(-60, 14), on(-52, 74)])}${line([on(-34, 20), on(-30, 74)])}${line([on(-54, 74), on(-28, 74)])}`,
        opacity: 0.95,
        stroke: 9,
      },
      { d: body, opacity: 1, ground: true },
      { d: body, opacity: 0.3 },
      hair(
        range(15)
          .map((k) =>
            line(
              range(21).map(
                (j): Point =>
                  on(-110 + j * 10, wide(-110 + j * 10) * Math.sin(-0.5 + (k * 2.05) / 14)),
              ),
            ),
          )
          .join(""),
        0.65,
      ),
      { d: body, opacity: 0.95, stroke: LINE },
      { d: mouth(r), opacity: 1, ground: true },
      { d: mouth(r), opacity: 0.5 },
      { d: mouth(r) + mouth(r * 0.88), opacity: 0.95, stroke: LINE },
      { d: mouth(r * 0.3), opacity: 0.95 },
    ];
  },
  /** A balance at rest. */
  law: (random, behind) => {
    const view = camera([random(1.6, 3.2), 2.9, 9], [0, 1.95, 0], 30);
    const tilt = random(-0.05, 0.05);
    const end = (s: number): Vec => [s * 2.5, 3.6 + s * tilt * 2.5, 0];
    const pan = (s: number): Vec => [s * 2.5, 1.55 + s * tilt * 2.5, 0];
    const strings = [-1, 1].flatMap((s) =>
      range(3).map((k) =>
        trace(
          [
            end(s),
            [
              pan(s)[0] + 0.95 * Math.cos(k * 2.1 + 0.5),
              pan(s)[1] + 0.1,
              0.95 * Math.sin(k * 2.1 + 0.5),
            ],
          ],
          view,
        ),
      ),
    );
    const side = random(0, 1) > 0.5 ? 1 : -1;
    return [
      ...(behind ?? ruled),
      shadow(view, 0.1, 0.2, 2.2),
      ...solids(
        [
          drum([0, 0.12, 0], [1.3, 1.45, 0.24], { tone: 0.55, bold: true }),
          drum([0, 0.36, 0], [0.8, 1, 0.24], { tone: 0.35 }),
          drum([0, 2, 0], [0.1, 0.2, 3.1], { tone: 0.6, bold: true }, undefined, 20),
        ],
        view,
      ),
      ...solids([rod(end(-1), end(1), 0.09, { tone: 0.6, bold: true })], view),
      ...solids(
        [
          ball([0, 3.62, 0], 0.24, { tone: 0.8 }),
          ball(end(-1), 0.13, { tone: 0.7 }),
          ball(end(1), 0.13, { tone: 0.7 }),
        ],
        view,
      ),
      hair(strings.join(""), 0.9),
      ...solids(
        [-1, 1].map((s) =>
          drum(pan(s), [1, 0.55, 0.26], { accent: s === side, tone: 0.4, bold: true }),
        ),
        view,
      ),
      ...[-1, 1].map((s) =>
        hair(
          [0.86, 0.6].map((r) => circle([pan(s)[0], pan(s)[1] + 0.135, 0], r, view)).join(""),
          0.6,
          s === side,
        ),
      ),
    ];
  },
  /** A fence that runs to the horizon, with one open gate. */
  border: (random, behind) => {
    const flip = random(-1, 1) > 0 ? 1 : -1;
    const view = camera([flip * 4.6, 2.3, 7.4], [flip * -1.6, 1.15, -2], 36);
    const posts = range(16).map((i) => 5 - i * 1.7);
    const gate = 3 + pick(random, 2);
    const mesh = posts.slice(0, -1).map((z, i) => {
      if (i === gate) return "";
      const to = z - 1.7;
      const step = i < 5 ? 9 : 5;
      return range(step)
        .flatMap((k) => {
          const t = k / step;
          const [a, b] = [z + (to - z) * t, z + (to - z) * (t + 1 / step)];
          return range(6).flatMap((r) => [
            trace(
              [
                [0, 0.1 + r * 0.38, a],
                [0, 0.48 + r * 0.38, b],
              ],
              view,
            ),
            trace(
              [
                [0, 0.48 + r * 0.38, a],
                [0, 0.1 + r * 0.38, b],
              ],
              view,
            ),
          ]);
        })
        .join("");
    });
    const [near, far] = [posts[gate] ?? 0, (posts[gate] ?? 0) - 1.7];
    const swing: Vec[] = [
      [0, 0.1, near],
      [0, 2.38, near],
      [flip * 1.3, 2.38, near - 1.05],
      [flip * 1.3, 0.1, near - 1.05],
    ];
    const horizon = view.project([0, 0, -400])[1];
    return [
      ...(behind ?? contours(random, horizon - 90, 8, 12, 0.8).map((d) => hair(d, 0.4))),
      { d: `M-10 ${n(horizon)}H650V380H-10z`, opacity: 1, ground: true },
      { d: `M-10 ${n(horizon)}H650V380H-10z`, opacity: 0.14 },
      hair(
        range(15)
          .map((i) => `M-10 ${n(horizon + 3 + i * i * 0.95)}H650`)
          .join(""),
        0.35,
      ),
      hair(mesh.join(""), 0.62),
      { d: patch(swing, view), opacity: 0.4, accent: true },
      {
        d:
          patch(swing, view) +
          trace(
            [
              [0, 0.1, near],
              [flip * 1.3, 2.38, near - 1.05],
            ],
            view,
          ),
        opacity: 1,
        stroke: MARK,
        accent: true,
      },
      hair(
        trace(
          [
            [0, 0.02, near],
            [0, 0.02, far],
          ],
          view,
        ),
        0.8,
        true,
      ),
      ...solids(
        posts.map((z) => block([0, 1.3, z], [0.12, 2.6, 0.12], { tone: 0.7 })),
        view,
      ),
    ];
  },
  /** Cameras on a mast, one of them turned to the reader. */
  lens: (random, behind) => {
    const view = camera([random(-1.5, 1.5), 0.6, 9], [0, 0.5, 0], 30);
    const eye = (at: Vec, a: number, accent: boolean): CoverShape[] => {
      const go = (d: number): Vec => [at[0] + d * Math.sin(a), at[1], at[2] + d * Math.cos(a)];
      const turn: Vec = [Math.PI / 2, a, 0];
      return [
        ...solids(
          [rod([0, at[1] + 0.1, 0], [at[0], at[1] + 0.1, at[2] - 0.2], 0.09, { tone: 0.6 })],
          view,
        ),
        ...solids([block(at, [0.92, 0.82, 1.7], { tone: 0.4, bold: true }, [0, a, 0])], view),
        ...solids([drum(go(0.98), [0.36, 0.36, 0.3], { tone: 0.8, bold: true }, turn)], view),
        ...solids(
          [drum(go(1.16), [0.27, 0.27, 0.06], { accent, tone: accent ? 0.5 : 0.95 }, turn)],
          view,
        ),
      ];
    };
    const facing = random(-0.12, 0.12);
    return [
      ...(behind ?? [
        hair(
          range(22)
            .map((i) => ring(320, 180, 40 + i * 17))
            .join(""),
          0.3,
        ),
      ]),
      ...solids([rod([0, -4, 0], [0, 3.4, 0], 0.16, { tone: 0.6, bold: true })], view),
      ...eye([-2.3, 1.55, 0.1], -0.85 + facing, false),
      ...eye([2.4, 1.15, 0.1], 0.8 + facing, false),
      ...eye([-1.7, -0.75, 0.2], -0.5 + facing, false),
      ...eye([1.35, -0.55, 0.7], facing, true),
    ];
  },
  /** Turbines on a ridge. */
  solar: (random, behind) => {
    const hills = contours(random, 236, 11, 13, 1.1);
    const mills = range(6).map((i) => ({
      x: 60 + i * 108 + random(-22, 22),
      k: [0.5, 0.92, 0.42, 1.12, 0.6, 0.8][i] ?? 0.6,
      a: random(0, 2),
    }));
    const marked = 3;
    return [
      ...(behind ?? [
        hair(
          range(16)
            .map((i) => ring(470, 240, 40 + i * 8 + i * i * 1.4))
            .join(""),
          0.3,
        ),
      ]),
      ...[...mills.keys()]
        .sort((a, b) => (mills[a]?.k ?? 0) - (mills[b]?.k ?? 0))
        .flatMap((i): CoverShape[] => {
          const { x, k, a } = mills[i] ?? { x: 0, k: 1, a: 0 };
          const [base, top] = [262 + 70 * k, 262 - 150 * k];
          const accent = i === marked;
          const blades = range(3).map((b) => {
            const t = a + (b * TURN) / 3;
            const at = (r: number, o: number): Point => [
              x + k * (r * Math.cos(t) - o * Math.sin(t)),
              top + k * (r * Math.sin(t) + o * Math.cos(t)),
            ];
            return polygon([at(5, -3), at(26, -9), at(104, -1), at(104, 1), at(5, 4)]);
          });
          return [
            {
              d: polygon([
                [x - 7 * k, base],
                [x - 3 * k, top],
                [x + 3 * k, top],
                [x + 7 * k, base],
              ]),
              opacity: 0.35 + k * 0.5,
            },
            hair(ring(x, top, 104 * k), 0.35, accent),
            { d: blades.join(""), opacity: 0.5 + k * 0.42, accent },
            { d: ring(x, top, 7 * k), opacity: 1, accent },
          ];
        }),
      ...hills.flatMap((d): CoverShape[] => [
        { d: `${d}V380H-20z`, opacity: 0.62, ground: true },
        { d: `${d}V380H-20z`, opacity: 0.13 },
        hair(d, 0.7),
      ]),
    ];
  },
  /** A row of cabinets with their lights. */
  cloud: (random) => {
    const view = camera([random(-5.6, -4.2), 2.6, 8], [0.5, 1.45, 0], 32);
    const racks = range(7).map((i) => (i - 3) * 1.28);
    const lights = racks.flatMap((x, i) =>
      range(13).map((k) => ({
        x: x - 0.36 + pick(random, 5) * 0.09,
        y: 0.36 + k * 0.2,
        on: random(0, 1) < (i === 3 ? 0.9 : 0.12),
      })),
    );
    const spot = (x: number, y: number, w: number) =>
      patch(
        [
          [x, y, 0.71],
          [x + w, y, 0.71],
          [x + w, y + 0.06, 0.71],
          [x, y + 0.06, 0.71],
        ],
        view,
      );
    return [
      ...ruled,
      {
        d: patch(
          [
            [-9, 0, 9],
            [9, 0, 9],
            [9, 0, -3],
            [-9, 0, -3],
          ],
          view,
        ),
        opacity: 0.12,
      },
      hair(
        range(20)
          .map((i) =>
            trace(
              [
                [-9.5 + i, 0, 9],
                [-9.5 + i, 0, 0.7],
              ],
              view,
            ),
          )
          .join("") +
          range(9)
            .map((i) =>
              trace(
                [
                  [-9, 0, 0.9 + i * 0.9],
                  [9, 0, 0.9 + i * 0.9],
                ],
                view,
              ),
            )
            .join(""),
        0.35,
      ),
      ...[...racks].reverse().flatMap((x): CoverShape[] => [
        ...solids([block([x, 1.5, 0], [1.2, 3, 1.4], { tone: 0.7, bold: true })], view),
        {
          d: patch(
            [
              [x - 0.5, 0.2, 0.71],
              [x + 0.5, 0.2, 0.71],
              [x + 0.5, 2.9, 0.71],
              [x - 0.5, 2.9, 0.71],
            ],
            view,
          ),
          opacity: 0.55,
        },
        {
          d: range(14)
            .map((k) =>
              trace(
                [
                  [x - 0.48, 0.28 + k * 0.2, 0.71],
                  [x + 0.48, 0.28 + k * 0.2, 0.71],
                ],
                view,
              ),
            )
            .join(""),
          opacity: 0.8,
          stroke: HAIR,
          ground: true,
        },
      ]),
      {
        d: lights
          .filter((l) => !l.on)
          .map((l) => spot(l.x, l.y, 0.14))
          .join(""),
        opacity: 0.8,
        ground: true,
      },
      {
        d: lights
          .filter((l) => l.on)
          .map((l) => spot(l.x, l.y, 0.34))
          .join(""),
        opacity: 1,
        accent: true,
      },
    ];
  },
  /** Vials in a row. */
  pharma: (random, behind) => {
    const view = camera([random(-2.4, 2.4), 2.5, 9], [0, 1.1, 0], 34);
    const marked = 1 + pick(random, 4);
    const vials = range(6).map((i) => ({
      x: (i - 2.5) * 1.5,
      z: i % 2 ? 0.5 : -0.4,
      accent: i === marked,
    }));
    return [
      ...(behind ?? ruled),
      {
        d: patch(
          [
            [-9, 0, 2.4],
            [9, 0, 2.4],
            [9, 0, -1.8],
            [-9, 0, -1.8],
          ],
          view,
        ),
        opacity: 0.12,
      },
      ...vials
        .sort((a, b) => a.z - b.z)
        .flatMap(({ x, z, accent }): CoverShape[] => {
          const label = range(13).map((k): Vec => {
            const a = -0.5 + (k * 1.7) / 12;
            return [x + 0.605 * Math.sin(a), 0, z + 0.605 * Math.cos(a)];
          });
          const band = (y: number) => label.map(([lx, , lz]): Vec => [lx, y, lz]);
          return [
            shadow(view, x + 0.1, z + 0.1, 0.8),
            ...solids([drum([x, 0.8, z], [0.6, 0.6, 1.6], { tone: 0.25, bold: true })], view),
            ...solids([drum([x, 1.72, z], [0.27, 0.6, 0.26], { tone: 0.25 })], view),
            ...solids([drum([x, 1.96, z], [0.27, 0.27, 0.24], { tone: 0.3 })], view),
            ...solids(
              [drum([x, 2.22, z], [0.37, 0.37, 0.32], { accent, tone: 0.75, bold: true })],
              view,
            ),
            { d: patch([...band(0.42), ...band(1.2).reverse()], view), opacity: 1, ground: true },
            {
              d: [0.6, 0.76, 0.92, 1.08]
                .map((y) => trace(band(y).slice(1, y > 1 ? 7 : 11), view))
                .join(""),
              opacity: 0.7,
              stroke: LINE,
              accent,
            },
          ];
        }),
    ];
  },
  /** Plates that close into a shield. */
  defence: (random, behind) => {
    const view = camera([random(-2, 2), 6.8, 7], [0, 0.35, 0.1], 38);
    const tiles = range(11 * 9).map((i): { x: number; z: number; r: number } => {
      const [c, l] = [(i % 11) - 5, Math.floor(i / 11) - 4];
      const [x, z] = [c * 0.92 + (l % 2 ? 0.46 : 0), l * 0.8];
      return { x, z, r: Math.hypot(x, z * 1.15) };
    });
    const kept = tiles.filter((t) => t.r < 4.1);
    const inner = kept.filter((t) => t.r < 2.4);
    const marked = inner[pick(random, inner.length)];
    return [
      ...(behind ?? ruled),
      ...solids(
        kept.map((t) => {
          const y = 1.5 * Math.cos((t.r / 4.1) * 1.45) + (t === marked ? 0.42 : 0);
          return drum(
            [t.x, y, t.z],
            [0.46, 0.49, 0.36],
            { accent: t === marked, tone: random(0.25, 0.5) },
            [t.z * 0.12, Math.PI / 6 - Math.PI / 6, -t.x * 0.12],
            6,
          );
        }),
        view,
      ),
    ];
  },
  /** A glass dome over the chamber. */
  assembly: (random, behind) => {
    const view = camera([random(-1.5, 1.5), 2.5, 9], [0, 1.8, 0], 35);
    const on = (a: number, t: number): Vec => [
      2.7 * Math.cos(t) * Math.sin(a),
      0.75 + 2.8 * Math.sin(t),
      2.7 * Math.cos(t) * Math.cos(a),
    ];
    const top = Math.PI / 2 - 0.16;
    const arc = (a: number) =>
      trace(
        range(16).map((k) => on(a, (k * top) / 15)),
        view,
      );
    const hoop = (t: number, half: "front" | "back") =>
      trace(
        range(33).map((k) =>
          on((half === "front" ? -Math.PI / 2 : Math.PI / 2) + (k * Math.PI) / 32, t),
        ),
        view,
      );
    const steps = range(8).map((k) => (k * top) / 7);
    const ribs = range(24).map((i) => (i * TURN) / 24 + 0.06);
    const panel = pick(random, 4) + 21;
    const [a, b] = [(panel * TURN) / 24 + 0.06, ((panel + 1) * TURN) / 24 + 0.06];
    const skin = polygon([
      ...range(33).map((k) => view.project(on(-Math.PI / 2 + (k * Math.PI) / 32, 0))),
      ...range(33).map((k): Point => {
        const t = (k * Math.PI) / 32;
        return view.project([2.7 * Math.cos(t), 0.75 + 2.8 * Math.sin(t), 0]);
      }),
    ]);
    return [
      ...(behind ?? ruled),
      ...solids(
        [
          drum([0, 0.12, 0], [3.7, 3.8, 0.24], { tone: 0.5, bold: true }),
          drum([0, 0.36, 0], [3.3, 3.4, 0.24], { tone: 0.35 }),
        ],
        view,
      ),
      ...solids([drum([0, 0.62, 0], [2.85, 2.95, 0.28], { tone: 0.6, bold: true })], view),
      { d: skin, opacity: 1, ground: true },
      { d: skin, opacity: 0.14 },
      hair(
        [
          ...ribs.filter((r) => Math.cos(r) < 0).map(arc),
          ...steps.map((t) => hoop(t, "back")),
        ].join(""),
        0.32,
      ),
      ...range(4).map((k) => ({
        d: patch(
          [
            ...range(16).map((j) => on(0.35 + k * 0.3, (j * top) / 15)),
            ...range(16).map((j) => on(Math.PI / 2, top - (j * top) / 15)),
          ],
          view,
        ),
        opacity: 0.13,
      })),
      {
        d: patch(
          [on(a, steps[2] ?? 0), on(b, steps[2] ?? 0), on(b, steps[4] ?? 0), on(a, steps[4] ?? 0)],
          view,
        ),
        opacity: 0.95,
        accent: true,
      },
      {
        d: [
          ...ribs.filter((r) => Math.cos(r) >= 0).map(arc),
          ...steps.map((t) => hoop(t, "front")),
        ].join(""),
        opacity: 0.9,
        stroke: LINE,
      },
      ...solids(
        [
          drum([0, 3.62, 0], [0.42, 0.46, 0.3], { tone: 0.7 }),
          cone([0, 3.98, 0], [0.4, 0.42], { tone: 0.5 }),
        ],
        view,
      ),
    ];
  },
  /** The ridges of a fingerprint. */
  bearings: (random, behind) => {
    const bend = noise(random);
    const [x, y, lean] = [random(270, 370), 186, random(-0.25, 0.25)];
    const inside = ([px, py]: Point) => ((px - x) / 128) ** 2 + ((py - y) / 170) ** 2 < 1;
    // Arches that open below, around a core: each ridge is cut where the skin ends or breaks.
    const ridge = (i: number) => {
      const r = 7 + i * 11.4;
      const gap = random(0, TURN);
      const pieces: Point[][] = [[]];
      for (let k = 0; k <= 150; k++) {
        const t = Math.PI * 0.5 + (k / 150) * TURN;
        const [c, q] = [Math.cos(t), Math.sin(t)];
        const long = q > 0 ? 1.35 + i * 0.075 : 1.02;
        const p: Point = [
          x + r * c * 0.92 + lean * r * q * 0.8 + Math.min(5, i) * bend(c * 1.6 + 5, i / 6 + q),
          y - 26 + r * q * long + Math.min(5, i) * bend(i / 6 + c, q * 1.6),
        ];
        const broken = i > 2 && Math.abs(t - Math.PI * 0.5 - gap) < 3.4 / r;
        if (inside(p) && !broken) pieces.at(-1)?.push(p);
        else if (pieces.at(-1)?.length) pieces.push([]);
      }
      return pieces
        .filter((piece) => piece.length > 3)
        .map(curve)
        .join("");
    };
    const ridges = range(17).map(ridge);
    const marked = 4 + pick(random, 4);
    return [
      ...(behind ?? [
        hair(
          range(17)
            .map((i) => `M${-20 + i * 42} -10V370`)
            .concat(range(10).map((i) => `M-10 ${-9 + i * 42}H650`))
            .join(""),
          0.22,
        ),
      ]),
      { d: ring(x, y, 138, 180), opacity: 1, ground: true },
      { d: ring(x, y, 138, 180), opacity: 0.07 },
      { d: ridges.filter((_, i) => i !== marked).join(""), opacity: 0.85, stroke: 5 },
      { d: ridges[marked] ?? "", opacity: 1, stroke: 6, accent: true },
      hair(
        `${ring(x, y, 144, 186)}M${n(x - 200)} ${y}H${n(x - 144)}M${n(x + 144)} ${y}H${n(x + 200)}`,
        0.8,
      ),
    ];
  },
  /** A padlock, closed. */
  maze: (random, behind) => {
    const view = camera([random(1.8, 3.6) * (random(-1, 1) > 0 ? 1 : -1), 2, 9], [0, 0.6, 0], 34);
    const shackle = range(15).map((i): Vec => {
      const a = Math.PI - (i * Math.PI) / 14;
      return [0.95 * Math.cos(a), 1.75 + 0.95 * Math.sin(a), 0];
    });
    const face = (px: number, py: number): Vec => [px, py, 0.56];
    const plate = range(40).map((k) =>
      face(0.62 * Math.cos((k * TURN) / 40), -0.35 + 0.62 * Math.sin((k * TURN) / 40)),
    );
    const hole = [
      ...range(25).map((k) =>
        face(
          0.17 * Math.cos(-1.1 + (k * 5.34) / 24),
          -0.22 + 0.17 * Math.sin(-1.1 + (k * 5.34) / 24),
        ),
      ),
      face(-0.17, -0.72),
      face(0.17, -0.72),
    ];
    return [
      ...(behind ?? [
        hair(
          range(20)
            .map((i) => ring(320, 200, 60 + i * 18))
            .join(""),
          0.3,
        ),
      ]),
      ...solids(
        [...pipe([[-0.95, 0.6, 0], ...shackle, [0.95, 0.6, 0]], 0.2, { tone: 0.35 })],
        view,
      ),
      ...solids([block([0, -0.35, 0], [3, 2.3, 1.1], { tone: 0.55, bold: true })], view),
      hair(
        range(12)
          .map((i) => trace([face(-1.4, -1.36 + i * 0.185), face(1.4, -1.36 + i * 0.185)], view))
          .join(""),
        0.5,
      ),
      { d: patch(plate, view), opacity: 1, ground: true },
      { d: patch(plate, view), opacity: 0.95, accent: true },
      { d: patch(hole, view), opacity: 1, ground: true },
    ];
  },
  /** A control tower and the routes around it. */
  runway: (random, behind) => {
    const view = camera([random(-3, 3), 2.6, 9.4], [random(-1.2, 1.2), 2.6, 0], 38);
    const routes = range(7).map((i) =>
      curve(
        range(9).map(
          (k): Point => [
            -20 + k * 85,
            40 + i * 30 + 70 * Math.sin((k / 8) * Math.PI + i * 0.5) * (i % 2 ? 1 : -0.6),
          ],
        ),
      ),
    );
    const marked = pick(random, 7);
    const [ax, ay] = [random(470, 540), random(60, 110)];
    const plane = polygon([
      [ax + 34, ay],
      [ax + 6, ay - 4],
      [ax - 8, ay - 26],
      [ax - 15, ay - 26],
      [ax - 8, ay - 4],
      [ax - 25, ay - 3],
      [ax - 32, ay - 11],
      [ax - 37, ay - 11],
      [ax - 33, ay],
      [ax - 37, ay + 11],
      [ax - 32, ay + 11],
      [ax - 25, ay + 3],
      [ax - 8, ay + 4],
      [ax - 15, ay + 26],
      [ax - 8, ay + 26],
      [ax + 6, ay + 4],
    ]);
    const glass = range(9).map((i): [number, number] => [-1.2 + i * 0.3, -1.2 + (i + 1) * 0.3]);
    return [
      ...(behind ?? ruled),
      { d: routes.filter((_, i) => i !== marked).join(""), opacity: 0.5, stroke: LINE },
      { d: routes[marked] ?? "", opacity: 1, stroke: LINE, accent: true },
      { d: plane, opacity: 0.95 },
      ...solids([block([0.9, 0.35, 0], [5.4, 0.7, 1.6], { tone: 0.5 })], view),
      ...solids([drum([0, 1.6, 0], [0.5, 0.72, 3.2], { tone: 0.35, bold: true })], view),
      ...solids(
        [drum([0, 3.3, 0], [1.05, 0.52, 0.42], { tone: 0.6, bold: true }, undefined, 12)],
        view,
      ),
      ...solids(
        [
          drum(
            [0, 3.82, 0],
            [1.28, 1.02, 0.62],
            { accent: true, tone: 0.55, bold: true },
            undefined,
            12,
          ),
        ],
        view,
      ),
      ...solids(
        [drum([0, 4.22, 0], [1.1, 1.36, 0.18], { tone: 0.5, bold: true }, undefined, 12)],
        view,
      ),
      ...solids(
        [
          rod([0.2, 4.3, 0], [0.2, 5.2, 0], 0.04, { tone: 0.8 }),
          rod([-0.3, 4.3, 0], [-0.3, 4.8, 0], 0.03, { tone: 0.8 }),
        ],
        view,
      ),
      hair(
        glass
          .map(([a]) =>
            trace(
              [
                [a * 0.35, 0.8, 0.7],
                [a * 0.28, 3, 0.55],
              ],
              view,
            ),
          )
          .join(""),
        0.35,
      ),
    ];
  },
  /** A railway bridge over water. */
  rail: (random) => {
    const [y, h, w] = [random(170, 186), 78, 66];
    const spans = range(12).map((i) => -40 + i * w);
    const marked = 3 + pick(random, 4);
    const panel = (x: number) =>
      `M${n(x)} ${n(y)}L${n(x + w / 2)} ${n(y - h)}L${n(x + w)} ${n(y)}M${n(x + w / 2)} ${n(y - h)}V${n(y)}`;
    const piers = [104, 302, 500].map((x) => x + random(-6, 6));
    const water = y + 126;
    return [
      hair(
        range(16)
          .map((i) => ring(random(440, 442), 110, 34 + i * 8 + i * i * 1.3))
          .join(""),
        0.26,
      ),
      { d: `${contours(random, water - 34, 1, 1, 1.2)[0]}V380H-20z`, opacity: 0.16 },
      {
        d: piers
          .map((x) =>
            polygon([
              [x - 13, y + 12],
              [x + 13, y + 12],
              [x + 20, water + 10],
              [x - 20, water + 10],
            ]),
          )
          .join(""),
        opacity: 0.8,
      },
      { d: `M-10 ${n(water)}H650V380H-10z`, opacity: 1, ground: true },
      { d: `M-10 ${n(water)}H650V380H-10z`, opacity: 0.2 },
      hair(contours(random, water + 6, 9, 8, 0.14).join(""), 0.6),
      {
        d: piers
          .map((x) =>
            range(6)
              .map((k) => box(x - 19 + random(-5, 3), water + 5 + k * 9, 38, 3))
              .join(""),
          )
          .join(""),
        opacity: 0.5,
      },
      hair(
        spans
          .map(
            (x) =>
              `M${n(x + w / 2)} ${n(y - h)}L${n(x + w)} ${n(y - h * 0.5)}M${n(x + w / 2)} ${n(y - h)}L${n(x)} ${n(y - h * 0.5)}`,
          )
          .join(""),
        0.6,
      ),
      {
        d: spans
          .filter((_, i) => i !== marked)
          .map(panel)
          .join(""),
        opacity: 0.95,
        stroke: MARK,
      },
      { d: panel(spans[marked] ?? 0), opacity: 1, stroke: 6, accent: true },
      { d: box(-10, y - h - 4, 660, 8) + box(-10, y, 660, 12), opacity: 0.95 },
      {
        d: range(66)
          .map((i) => box(-6 + i * 10, y - 5, 5, 5))
          .join(""),
        opacity: 0.8,
      },
    ];
  },
  /** A dish that listens. */
  mast: (random, behind) => {
    const [x, y, r] = [random(290, 350), 158, 128];
    const a = random(-0.75, -0.5);
    const flat = 0.5;
    const on = (u: number, t: number, depth = 0): Point => {
      const [p, q] = [u * Math.cos(t) * flat - depth, u * Math.sin(t)];
      return [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)];
    };
    const deep = (u: number) => -52 * (1 - (u / r) ** 2);
    const hoop = (u: number) => polygon(range(60).map((k) => on(u, (k * TURN) / 60, -deep(u))));
    const rim = hoop(r);
    const focus = on(0, 0, -104);
    return [
      ...(behind ?? [
        hair(
          range(22)
            .map((i) => ring(...focus, 24 + i * 19))
            .join(""),
          0.3,
        ),
      ]),
      {
        d: polygon([
          [x - 26, y + 40],
          [x + 26, y + 40],
          [x + 62, 372],
          [x - 62, 372],
        ]),
        opacity: 1,
        ground: true,
      },
      {
        d: polygon([
          [x - 26, y + 40],
          [x + 26, y + 40],
          [x + 62, 372],
          [x - 62, 372],
        ]),
        opacity: 0.6,
      },
      hair(
        range(7)
          .map((i) =>
            line([
              [x - 26 + i * 8.6, y + 40],
              [x - 62 + i * 20.6, 372],
            ]),
          )
          .join(""),
        0.8,
      ),
      {
        d: polygon([
          ...range(31).map((k) => on(r, Math.PI / 2 + (k * Math.PI) / 30)),
          on(40, -Math.PI / 2, 62),
          on(40, Math.PI / 2, 62),
        ]),
        opacity: 0.85,
      },
      { d: rim, opacity: 1, ground: true },
      { d: rim, opacity: 0.16 },
      ...range(6).map((k) => ({ d: hoop(r * (0.86 - k * 0.14)), opacity: 0.09 })),
      hair(
        range(9)
          .map((k) => hoop(r * (0.9 - k * 0.1)))
          .join("") +
          range(24)
            .map((k) =>
              line(range(9).map((j) => on((j * r) / 8, (k * TURN) / 24, -deep((j * r) / 8)))),
            )
            .join(""),
        0.6,
      ),
      { d: rim, opacity: 0.95, stroke: MARK },
      {
        d: [0.5, 2.6, 4.7].map((t) => line([on(r, t), focus])).join(""),
        opacity: 0.95,
        stroke: LINE,
      },
      { d: ring(...focus, 11), opacity: 1, accent: true },
      {
        d: [20, 32, 44].map((q) => ring(...focus, q)).join(""),
        opacity: 0.9,
        stroke: LINE,
        accent: true,
      },
    ];
  },
  /** Silos above the furrows. */
  field: (random, behind) => {
    const view = camera([random(-3, 3), 2.5, 9.4], [0, 1.75, 0], 31);
    const marked = pick(random, 4);
    const base = view.project([0, 0, 0])[1];
    const silos = [
      [-3, -0.5, 0.95, 2.4],
      [-0.95, 0.1, 1.05, 3],
      [1.25, -0.2, 0.95, 2.6],
      [3.3, 0.2, 0.9, 2],
    ] as const;
    return [
      ...(behind ?? [
        hair(
          range(16)
            .map((i) => ring(130, base, 50 + i * 9 + i * i * 1.3))
            .join(""),
          0.3,
        ),
      ]),
      { d: `M-10 ${n(base - 12)}H650V380H-10z`, opacity: 1, ground: true },
      { d: `M-10 ${n(base - 12)}H650V380H-10z`, opacity: 0.14 },
      hair(
        range(37)
          .map((i) => `M${n(320 + (i - 18) * 13)} ${n(base - 12)}L${n(320 + (i - 18) * 62)} 372`)
          .join(""),
        0.5,
      ),
      ...silos.flatMap(([x, z, r, h], i) => [
        shadow(view, x + 0.15, z + 0.2, r * 1.25),
        ...solids(
          range(6).map((k) => drum([x, (h / 6) * (k + 0.5), z], [r, r, h / 6], { tone: 0.4 })),
          view,
        ),
        ...solids(
          [
            cone([x, h + 0.34, z], [r * 1.06, 0.68], {
              accent: i === marked,
              tone: 0.55,
              bold: true,
            }),
          ],
          view,
        ),
        ...solids([drum([x, h + 0.7, z], [0.13, 0.13, 0.16], { tone: 0.9 })], view),
        {
          d:
            [-0.1, 0.1]
              .map((o) =>
                trace(
                  [
                    [x + o + r * 0.35, 0.05, z + r * 0.94],
                    [x + o + r * 0.35, h, z + r * 0.94],
                  ],
                  view,
                ),
              )
              .join("") +
            range(12)
              .map((k) =>
                trace(
                  [
                    [x - 0.1 + r * 0.35, (h / 12) * k, z + r * 0.94],
                    [x + 0.1 + r * 0.35, (h / 12) * k, z + r * 0.94],
                  ],
                  view,
                ),
              )
              .join(""),
          opacity: 0.8,
          stroke: HAIR,
        },
      ]),
    ];
  },
  /** Wheels that turn one another. */
  factory: (random, behind) => {
    const gear = (
      x: number,
      y: number,
      teeth: number,
      phase: number,
      accent: boolean,
    ): CoverShape[] => {
      const r = teeth * 5.2;
      const at = (q: number, t: number) => polar(x, y, q, t);
      const edge = range(teeth).flatMap((i) => {
        const t = phase + (i * TURN) / teeth;
        const w = TURN / teeth;
        return [
          at(r - 9, t - w * 0.31),
          at(r + 9, t - w * 0.17),
          at(r + 9, t + w * 0.17),
          at(r - 9, t + w * 0.31),
        ];
      });
      const holes = range(5).map((k) => ring(...at(r * 0.56, phase + (k * TURN) / 5), r * 0.17));
      return [
        { d: polygon(edge), opacity: 1, ground: true },
        { d: polygon(edge), opacity: accent ? 0.75 : 0.42, accent },
        { d: ring(x, y, r * 0.84), opacity: 0.16, accent },
        { d: holes.join(""), opacity: 1, ground: true },
        hair(
          holes.join("") +
            range(5)
              .map((k) => ring(x, y, r * (0.84 - k * 0.025)))
              .join(""),
          0.75,
          accent,
        ),
        { d: polygon(edge), opacity: 0.95, stroke: LINE, accent },
        { d: ring(x, y, r * 0.24), opacity: 0.95, accent },
        { d: ring(x, y, r * 0.11), opacity: 1, ground: true },
      ];
    };
    // Two wheels touch when the distance is the sum of their pitch radii.
    const [a, b, c] = [24, 15, 19];
    const [ax, ay] = [random(170, 200), random(196, 216)];
    const [t, u] = [random(-0.62, -0.42), random(0.42, 0.62)];
    const [bx, by] = polar(ax, ay, (a + b) * 5.2, t);
    const [cx, cy] = polar(bx, by, (b + c) * 5.2, u);
    const phaseB = Math.PI + t + Math.PI / b - ((0 - t) * a) / b;
    const phaseC = Math.PI + u + Math.PI / c + ((u - phaseB) * b) / c;
    return [
      ...(behind ?? ruled),
      ...gear(ax, ay, a, 0, false),
      ...gear(cx, cy, c, phaseC, false),
      ...gear(bx, by, b, phaseB, true),
    ];
  },
} satisfies Record<string, Scene>;
