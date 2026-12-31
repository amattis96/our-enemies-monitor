import type { LocalizedText } from "../model/index.ts";
import { MORE_DRAWINGS, SECOND_DRAWINGS } from "./cover-drawings.ts";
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

/**
 * Article covers, drawn at build time. The Italian title picks a subject and
 * the article ID varies its composition. `buildCovers` looks at all the
 * articles: a subject that returns takes another scene, then a mirrored one, so
 * no two covers are alike. No image service, no stored file, nothing to approve.
 *
 * The style is that of engravings, charts and technical drawings: fine dense
 * lines, sharp edges, muted grounds, depth and one source of light. Never pictorial or playful.
 *
 * A cover is decorative: no words, no real places, no flags or people, and
 * nothing that reads as data, blame or damage. Colours come from the tokens.
 */

export const COVER_SIZE = { width: 640, height: 360 } as const;
export const COVER_GROUNDS = ["blue", "brass", "green", "ink", "slate", "umber"] as const;
export type CoverGround = (typeof COVER_GROUNDS)[number];

export type Cover = {
  subject: CoverSubject;
  /** Which scene of the subject, from 0. */
  scene: number;
  /** Drawn from right to left. */
  mirrored: boolean;
  ground: CoverGround;
  shapes: CoverShape[];
};

const FIRST_DRAWINGS = {
  /** Depth contours, and one laid line across them. */
  cables: (random) => {
    const y = random(120, 170);
    const route: Point[] = range(9).map((i) => [-20 + i * 85, y + i * 9 + random(-26, 26)]);
    return [
      { d: contours(random, 40, 24, 14).join(""), opacity: 0.55, stroke: HAIR },
      { d: curve(route), opacity: 1, stroke: MARK, accent: true },
      { d: curve(route.map(([x, h]) => [x, h + 11])), opacity: 0.8, stroke: HAIR, accent: true },
    ];
  },
  /** A ghost hull in the haze, its reflection broken by the swell. */
  shipping: (random) => {
    const [x, moon] = [random(40, 130), random(400, 540)];
    const deck = range(13).map((i) => box(x + 70 + i * 24, 190 - (i % 3) * 3, 17, 12));
    const swell = range(30).map((i) => {
      const y = 214 + i * (2.4 + i * 0.13);
      const w = 16 + i * 5.5;
      return `M${n(moon - w * random(0.5, 1.2))} ${n(y)}H${n(moon + w * random(0.5, 1.2))}`;
    });
    return [
      {
        d: range(16)
          .map((i) => ring(moon, 122, 40 + i * i * 1.9 + i * 6))
          .join(""),
        opacity: 0.32,
        stroke: HAIR,
      },
      { d: ring(moon, 122, 34), opacity: 0.9, accent: true },
      { d: contours(random, 216, 15, 10, 0.22).join(""), opacity: 0.5, stroke: HAIR },
      { d: `M${n(x)} 186l18 -4h430l26 -12l-22 42h${n(-430)}z`, opacity: 0.92 },
      {
        d: `${box(x + 24, 138, 46, 46)}${box(x + 18, 146, 58, 6)}${box(x + 40, 116, 13, 24)}${box(x + 420, 150, 3, 26)}${deck.join("")}`,
        opacity: 0.92,
      },
      { d: swell.join(""), opacity: 0.95, stroke: LINE, accent: true },
    ];
  },
  /** The limb of a planet, and a train of lights above it. */
  orbit: (random) => {
    const [x, r] = [random(200, 440), 620];
    const y = 236 + r;
    const on = (radius: number, a: number): Point => [
      x + radius * Math.sin(a),
      y - radius * Math.cos(a),
    ];
    const start = random(-0.42, -0.3);
    const stars = range(70).map(() => ring(random(0, 640), random(0, 200), random(0.6, 1.7)));
    return [
      { d: stars.join(""), opacity: 0.75 },
      {
        d: range(13)
          .map((i) => ring(x, y, r + 14 + i * (6 + i * 0.9)))
          .join(""),
        opacity: 0.3,
        stroke: HAIR,
      },
      { d: ring(x, y, r), opacity: 0.16 },
      {
        d: range(20)
          .map((i) => ring(x, y, r - i * (3 + i * 0.35)))
          .join(""),
        opacity: 0.5,
        stroke: HAIR,
      },
      {
        d: range(31)
          .map((i) => line([on(r, -0.6 + i * 0.04), on(r - 170, -0.6 + i * 0.04)]))
          .join(""),
        opacity: 0.4,
        stroke: HAIR,
      },
      { d: ring(x, y, r), opacity: 1, stroke: LINE },
      { d: ring(x, y, r + 92), opacity: 0.7, stroke: HAIR, accent: true },
      {
        d: range(16)
          .map((i) => ring(...on(r + 92, start + i * 0.034), 2.2 + i * 0.16))
          .join(""),
        opacity: 1,
        accent: true,
      },
    ];
  },
  /** Two emitters and the pattern where they meet. */
  signal: (random) => {
    const [a, b, y] = [random(150, 240), random(400, 490), random(140, 220)];
    return [
      {
        d: range(26)
          .map((i) => ring(a, 180, 10 + i * 13))
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
      {
        d: range(26)
          .map((i) => ring(b, y, 10 + i * 13))
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
        accent: true,
      },
      { d: ring(a, 180, 5), opacity: 1 },
      { d: ring(b, y, 5), opacity: 1, accent: true },
    ];
  },
  /** A circuit as a city plain, lit from one tower. */
  chip: (random) => {
    const [vx, vy] = [random(230, 410), 110];
    const at = (x: number, z: number): Point => [vx + x / z, vy + 150 / z];
    const lanes = range(37).map((i) => {
      const x = (i - 18) * 40;
      const [bend, shift] = [random(0.9, 2.6), random(0, 1) > 0.5 ? 40 : -40];
      return line([at(x, 0.5), at(x, bend), at(x + shift, bend + 0.35), at(x + shift, 14)]);
    });
    const blocks = range(110)
      .map(() => ({ x: Math.round(random(-13, 13)) * 40, z: random(0.95, 7), h: random(10, 60) }))
      .filter((b) => Math.abs(b.x) > 60)
      .sort((a, b) => b.z - a.z);
    return [
      {
        d: range(12)
          .map((i) => ring(vx, vy, 26 + i * 12 + i * i * 1.6))
          .join(""),
        opacity: 0.28,
        stroke: HAIR,
      },
      { d: lanes.join(""), opacity: 0.6, stroke: HAIR },
      ...blocks.map(({ x, z, h }) => {
        const [left, y] = at(x - 15, z);
        return { d: box(left, y - h / z, 30 / z, h / z), opacity: Math.min(0.92, 0.3 + 0.75 / z) };
      }),
      { d: box(vx - 21, vy - 62, 42, 104), opacity: 0.96 },
      {
        d: range(9)
          .map((i) => box(vx - 14, vy - 54 + i * 10, 28, 4))
          .join(""),
        opacity: 1,
        accent: true,
      },
      { d: line([at(0, 0.5), at(0, 3.4)]), opacity: 1, stroke: MARK, accent: true },
    ];
  },
  /** Faceted surface. */
  minerals: (random) => {
    const p = range(5).map((row) =>
      range(8).map(
        (i): Point => [-30 + i * 100 + random(-34, 34), -20 + row * 100 + random(-32, 32)],
      ),
    );
    const facets = range(4).flatMap((row) =>
      range(7).flatMap((i) => {
        const [a, b, c, d] = [p[row]?.[i], p[row]?.[i + 1], p[row + 1]?.[i], p[row + 1]?.[i + 1]];
        return a && b && c && d ? [polygon([a, b, c]), polygon([b, d, c])] : [];
      }),
    );
    const vein = Math.floor(random(14, 34));
    return [
      ...facets.map((d, i) => ({
        d,
        opacity: random(0.06, 0.52),
        accent: i === vein || i === vein + 1,
      })),
      { d: facets.join(""), opacity: 0.5, stroke: HAIR },
    ];
  },
  /** A line of pipes that runs to a low sun. */
  energy: (random) => {
    const [vx, vy] = [random(380, 470), 150];
    const to = (x: number, y: number, depth: number): Point => [
      vx + (x - vx) * depth,
      vy + (y - vy) * depth,
    ];
    const pipe = (x: number, y: number) => line([to(x, y, 0.02), [x, y]]);
    const far = [1, 0.74, 0.55, 0.41, 0.305, 0.225, 0.165, 0.12, 0.09];
    const supports = far.map((k) =>
      line([to(-150, 470, k), to(-150, 290, k), to(150, 290, k), to(150, 470, k)]),
    );
    return [
      {
        d: range(20)
          .map((i) => ring(vx, vy, 30 + i * 7 + i * i * 0.9))
          .join(""),
        opacity: 0.28,
        stroke: HAIR,
      },
      { d: ring(vx, vy, 24), opacity: 1, accent: true },
      {
        d: range(17)
          .map((i) => `M-10 ${n(vy + 3 + i * i * 0.95)}H650`)
          .join(""),
        opacity: 0.4,
        stroke: HAIR,
      },
      {
        d: polygon([to(-130, 372, 0.02), [-130, 372], [120, 372], to(120, 372, 0.02)]),
        opacity: 0.5,
      },
      {
        d: range(14)
          .map((i) => pipe(-130 + i * 19, 372 - 60 * Math.sin((i * Math.PI) / 13)))
          .join(""),
        opacity: 0.85,
        stroke: HAIR,
      },
      { d: supports.join(""), opacity: 0.8, stroke: LINE },
      { d: pipe(20, 306), opacity: 1, stroke: MARK, accent: true },
    ];
  },
  /** Section of a fuel lattice. */
  nuclear: (random) => {
    const cells = range(77).map((i): Point => {
      const [row, column] = [Math.floor(i / 11), i % 11];
      return [10 + column * 62 + (row % 2) * 31, 18 + row * 54];
    });
    const hexagon = ([x, y]: Point) =>
      polygon(
        range(6).map((k) => [
          x + 34 * Math.sin((k * Math.PI) / 3),
          y + 34 * Math.cos((k * Math.PI) / 3),
        ]),
      );
    const rods = cells.filter(() => random(0, 1) > 0.62);
    const marked = Math.floor(random(3, 9));
    return [
      { d: cells.map(hexagon).join(""), opacity: 0.55, stroke: HAIR },
      { d: cells.map(([x, y]) => ring(x, y, 19)).join(""), opacity: 0.45, stroke: HAIR },
      { d: rods.map(([x, y]) => ring(x, y, 13)).join(""), opacity: 0.55 },
      {
        d: rods
          .slice(marked, marked + 3)
          .map(([x, y]) => ring(x, y, 19))
          .join(""),
        opacity: 1,
        accent: true,
      },
    ];
  },
  /** An aisle of stacked boxes, open on a light. */
  parcels: (random) => {
    const [vx, vy] = [random(270, 370), 176];
    const depth = range(11).map((i) => 2.8 * 0.74 ** i);
    const at = (x: number, y: number, k: number): Point => [vx + x * k, vy + y * k];
    const marked = Math.floor(random(2, 5));
    return depth.slice(0, -1).flatMap((k, i) => {
      const next = depth[i + 1] ?? k;
      const level = [-190, -122, -54, 14, 82, 140];
      const face = (side: number, j: number) => {
        const [top, bottom] = [level[j] ?? 0, (level[j + 1] ?? 0) - 5];
        const back = next + (k - next) * 0.12;
        return polygon([
          at(side, top, k),
          at(side, bottom, k),
          at(side, bottom, back),
          at(side, top, back),
        ]);
      };
      const faces = [-150, 150].flatMap((side) => range(5).map((j) => face(side, j)));
      const one = (i % 2) * 5 + marked;
      return [
        {
          d: faces.filter((_, j) => i !== 4 || j !== one).join(""),
          opacity: 0.16 + (9 - i) * 0.055,
        },
        { d: faces.join(""), opacity: 0.8, stroke: HAIR },
        ...(i === 4 ? [{ d: faces[one] ?? "", opacity: 1, accent: true }] : []),
        { d: line([at(-150, 140, k), at(150, 140, k)]), opacity: 0.5, stroke: HAIR },
      ];
    });
  },
  /** A vault that recedes to a lit doorway. */
  depots: (random) => {
    const [vx, vy] = [random(240, 400), 216];
    const vault = (k: number) => {
      const [r, floor] = [330 * k, vy + 150 * k];
      return `M${n(vx - r)} ${n(floor)}V${n(vy - 40 * k)}A${n(r)} ${n(r * 0.86)} 0 0 1 ${n(vx + r)} ${n(vy - 40 * k)}V${n(floor)}`;
    };
    const rib = range(13).map((i) => 1.25 * 0.79 ** i);
    const door = rib.at(-1) ?? 0.1;
    return [
      ...rib.map((k, i) => ({ d: `${vault(k)}z`, opacity: 0.1 + i * 0.012 })),
      {
        d: rib.flatMap((k) => [vault(k), vault(k * 0.965), vault(k * 0.93)]).join(""),
        opacity: 0.75,
        stroke: HAIR,
      },
      {
        d: range(19)
          .map((i) =>
            line([
              [vx + (i - 9) * 36 * door, vy + 150 * door],
              [vx + (i - 9) * 46, 380],
            ]),
          )
          .join(""),
        opacity: 0.45,
        stroke: HAIR,
      },
      { d: `${vault(door)}z`, opacity: 1, accent: true },
      {
        d: polygon([
          [vx - 330 * door, vy + 150 * door],
          [vx + 330 * door, vy + 150 * door],
          [vx + 120, 380],
          [vx - 120, 380],
        ]),
        opacity: 0.3,
        accent: true,
      },
    ];
  },
  /** A voice that becomes a mountain range. */
  voice: (random) => {
    const c = random(240, 400);
    const marked = Math.floor(random(9, 14));
    return range(23).flatMap((row) => {
      const y = 96 + row * 12;
      const points = range(54).map((i): Point => {
        const x = -10 + i * 12.5;
        const envelope = Math.exp(-(((x - c) / 105) ** 2));
        return [x, y - envelope * random(6, 88) * (0.5 + 0.5 * Math.sin(row / 5)) - random(0, 3)];
      });
      const d = curve(points);
      return [
        { d: `${d}V380H-10z`, opacity: 0.86, ground: true },
        {
          d,
          opacity: row === marked ? 1 : 0.35 + row * 0.024,
          stroke: row === marked ? LINE : HAIR,
          accent: row === marked,
        },
      ];
    });
  },
  /** Flows that split and join. */
  money: (random) => {
    const from = range(3).map((i) => 70 + i * 105 + random(-20, 20));
    const to = range(4).map((i) => 50 + i * 86 + random(-16, 16));
    const flow = (y1: number, y2: number) =>
      `M-10 ${n(y1)}H90C${n(random(250, 330))} ${n(y1)} ${n(random(310, 390))} ${n(y2)} 550 ${n(y2)}H650`;
    const marked = Math.floor(random(0, 12));
    return from.flatMap((y1, i) =>
      to.map((y2, j) => ({
        d: range(5)
          .map((k) => flow(y1 + (j * 5 + k - 10) * 2.6, y2 + (i * 5 + k - 7) * 2.6))
          .join(""),
        opacity: i * 4 + j === marked ? 1 : 0.5,
        stroke: HAIR,
        accent: i * 4 + j === marked,
      })),
    );
  },
  /** A colonnade seen from its floor, with the light between columns. */
  law: (random) => {
    const right = random(0, 1) > 0.5;
    const flip = (x: number) => (right ? 640 - x : x);
    const vy = 262;
    const depth = range(9).map((i) => 1.55 * 0.76 ** i);
    const at = (x: number, y: number, k: number): Point => [flip(520 - x * k), vy + y * k];
    const marked = Math.floor(random(2, 5));
    return [
      {
        d: range(17)
          .map((i) => line([at(0, 0, 0), at(-330 + i * 62, 110, 2)]))
          .join(""),
        opacity: 0.4,
        stroke: HAIR,
      },
      {
        d: range(7)
          .map((i) => line([at(0, 0, 0), at(330, -250 - i * 9, 2)]))
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
      ...depth.flatMap((k, i) => {
        const [x, w] = [330, 74];
        const flutes = range(11).map((j) => {
          const across = x - w * (0.5 - 0.5 * Math.cos((j * Math.PI) / 10));
          return line([at(across, -232, k), at(across, 62, k)]);
        });
        const accent = i === marked;
        return [
          {
            d: polygon([at(x, -232, k), at(x - w, -232, k), at(x - w, 62, k), at(x, 62, k)]),
            opacity: 0.3,
            accent,
          },
          { d: flutes.join(""), opacity: 0.8, stroke: HAIR, accent },
          {
            d: `${polygon([at(x + 10, -250, k), at(x - w - 10, -250, k), at(x - w - 10, -232, k), at(x + 10, -232, k)])}${polygon([at(x + 10, 62, k), at(x - w - 10, 62, k), at(x - w - 10, 76, k), at(x + 10, 76, k)])}`,
            opacity: 0.8,
          },
          {
            d: polygon([at(x - w, 76, k), at(x, 76, k), at(-60, 128, k), at(-190, 128, k)]),
            opacity: 0.16,
          },
        ];
      }),
    ];
  },
  /** A register with struck lines. */
  sanctions: (random) => {
    const rows = range(15).map((i) => 22 + i * 23);
    const marked = Math.floor(random(3, 11));
    const words = (y: number) => {
      let x = 74;
      return range(4).map(() => {
        const w = random(36, 130);
        const d = box(x, y - 13, w, 7);
        x += w + 12;
        return d;
      });
    };
    return [
      {
        d: `${rows.map((y) => `M-10 ${y}H650`).join("")}M52 -10V370M590 -10V370`,
        opacity: 0.45,
        stroke: HAIR,
      },
      {
        d: rows
          .filter((_, i) => i !== marked)
          .flatMap(words)
          .join(""),
        opacity: 0.5,
      },
      { d: box(74, (rows[marked] ?? 0) - 17, random(330, 480), 13), opacity: 1, accent: true },
    ];
  },
  /** Gantry cranes at first light, over their reflection. */
  port: (random) => {
    const [quay, sun] = [246, random(180, 460)];
    const crane = (x: number, k: number, up: boolean) => {
      const y = (v: number) => quay - v * k;
      const boom: Point = up ? [x + 78 * k, y(214)] : [x + 150 * k, y(128)];
      return [
        line([
          [x, y(0)],
          [x + 8 * k, y(128)],
          [x + 8 * k, y(178)],
        ]),
        line([
          [x + 62 * k, y(0)],
          [x + 54 * k, y(128)],
          [x + 8 * k, y(178)],
        ]),
        line([
          [x - 66 * k, y(128)],
          [x + 54 * k, y(128)],
          boom,
          [x + 8 * k, y(178)],
          [x - 66 * k, y(128)],
        ]),
        line([
          [x + 3 * k, y(56)],
          [x + 58 * k, y(56)],
          [x + 8 * k, y(128)],
        ]),
      ].join("");
    };
    const stacks = range(29).flatMap((i) =>
      range(1 + Math.floor(random(0, 4))).map((j) => box(-8 + i * 23, quay - 10 - j * 10, 21, 9)),
    );
    const glints = range(20).map((i) => {
      const w = 12 + i * 5;
      return `M${n(sun - w * random(0.4, 1.3))} ${quay + 8 + i * 6}H${n(sun + w * random(0.4, 1.3))}`;
    });
    return [
      {
        d: range(15)
          .map((i) => ring(sun, quay, 46 + i * 9 + i * i * 1.3))
          .join(""),
        opacity: 0.3,
        stroke: HAIR,
      },
      { d: `M${n(sun - 38)} ${quay}a38 38 0 0 1 76 0z`, opacity: 1, accent: true },
      {
        d: range(3)
          .map((i) => crane(random(20, 70) + i * 200, 0.6, false))
          .join(""),
        opacity: 0.45,
        stroke: HAIR,
      },
      {
        d: range(3)
          .map((i) => crane(random(60, 120) + i * 205, 1, random(0, 1) > 0.55))
          .join(""),
        opacity: 0.95,
        stroke: MARK,
      },
      { d: stacks.join(""), opacity: 0.85 },
      { d: box(-10, quay, 660, 130), opacity: 0.14 },
      { d: contours(random, quay + 10, 13, 9, 0.12).join(""), opacity: 0.45, stroke: HAIR },
      { d: glints.join(""), opacity: 0.85, stroke: LINE, accent: true },
    ];
  },
  /** Typed sheets, slightly out of line. */
  papers: (random) =>
    range(4).flatMap((i) => {
      const [x, y, lean] = [26 + i * 150, 34 + random(-14, 26), random(-0.07, 0.07)];
      const at = (dx: number, dy: number): Point => [x + dx - dy * lean, y + dy + dx * lean];
      const row = (j: number, to: number) => line([at(18, 34 + j * 17), at(to, 34 + j * 17)]);
      const marked = Math.floor(random(3, 12));
      return [
        { d: polygon([at(0, 0), at(138, 0), at(138, 290), at(0, 290)]), opacity: 0.13 },
        {
          d: polygon([at(0, 0), at(138, 0), at(138, 290), at(0, 290)]),
          opacity: 0.8,
          stroke: HAIR,
        },
        {
          d: range(14)
            .filter((j) => j !== marked)
            .map((j) => row(j, random(70, 122)))
            .join(""),
          opacity: 0.6,
          stroke: LINE,
        },
        { d: row(marked, 120), opacity: 1, stroke: 9, accent: i % 2 === 1 },
      ];
    }),
  /** Contours crossed by a surveyed line. */
  border: (random) => {
    const x = random(230, 380);
    const route = range(10).map(
      (i): Point => [x + i * random(4, 9) + random(-22, 22), -10 + i * 42],
    );
    return [
      { d: contours(random, -20, 30, 14, 1.3).join(""), opacity: 0.5, stroke: HAIR },
      { d: line(route), opacity: 1, stroke: LINE, accent: true },
      { d: line(route.map(([a, b]) => [a + 9, b])), opacity: 1, stroke: LINE, accent: true },
      { d: route.map(([a, b]) => box(a - 1, b - 5, 11, 11)).join(""), opacity: 1, accent: true },
    ];
  },
  /** An iris drawn as an instrument. */
  lens: (random) => {
    const [x, turn] = [random(230, 410), random(0, 1)];
    const ray = (i: number, count: number, from: number, to: number, skew = 0) => {
      const a = turn + (i * 2 * Math.PI) / count;
      return line([
        [x + from * Math.cos(a), 180 + from * Math.sin(a)],
        [x + to * Math.cos(a + skew), 180 + to * Math.sin(a + skew)],
      ]);
    };
    return [
      {
        d: range(120)
          .map((i) => ray(i, 120, 52, 128, 0.7))
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
      {
        d: range(72)
          .map((i) => ray(i, 72, 146, i % 6 ? 156 : 168))
          .join(""),
        opacity: 0.8,
        stroke: HAIR,
      },
      {
        d: range(5)
          .map((i) => ring(x, 180, 178 + i * 34))
          .join(""),
        opacity: 0.4,
        stroke: HAIR,
      },
      { d: `${ring(x, 180, 140)}${ring(x, 180, 132)}`, opacity: 0.8, stroke: HAIR },
      { d: ring(x, 180, 46), opacity: 0.88 },
      {
        d: `${ring(x, 180, 62)}M${n(x)} -10V120M${n(x)} 240V370`,
        opacity: 1,
        stroke: LINE,
        accent: true,
      },
    ];
  },
  /** Fallback: points and threads, as in the logo. */
  threads: (random) => {
    const p = range(26).map(
      (i): Point => [
        14 + (i % 9) * 76 + random(-26, 26),
        50 + Math.floor(i / 9) * 125 + random(-44, 44),
      ],
    );
    const pairs = p.flatMap((a, i) =>
      p
        .slice(i + 1)
        .filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 165)
        .map((b) => line([a, b])),
    );
    const from = Math.floor(random(2, 6));
    return [
      { d: pairs.join(""), opacity: 0.5, stroke: HAIR },
      { d: p.map(([x, y]) => ring(x, y, 5)).join(""), opacity: 0.85 },
      { d: line(p.slice(from, from + 4)), opacity: 1, stroke: LINE, accent: true },
    ];
  },
} satisfies Record<string, (random: Random) => CoverShape[]>;

const DRAWINGS = { ...FIRST_DRAWINGS, ...MORE_DRAWINGS };
export type CoverSubject = keyof typeof DRAWINGS;
export const COVER_SUBJECTS = Object.keys(DRAWINGS) as CoverSubject[];

/** The scenes of a subject, in the order in which articles take them. */
export const coverScenes = (subject: CoverSubject): ((random: Random) => CoverShape[])[] => [
  DRAWINGS[subject],
  ...((SECOND_DRAWINGS as Partial<Record<CoverSubject, typeof SECOND_DRAWINGS.cables>>)[subject] ??
    []),
];

/** Beginnings of Italian words. The first subject found in the title wins, then in the summary. */
const WORDS: [CoverSubject, string][] = [
  ["cables", "cav[oi]\\b|sottomarin"],
  ["signal", "gnss|gps|interferenze gnss|radio|jamming|dron[ei]|spazio aereo"],
  ["orbit", "satellit|starshield|starlink|iris|orbit"],
  ["chip", "chip|semicondutt|nexperia|microchip"],
  ["minerals", "terre rare|magnet|litio|gallio|germanio|miner"],
  ["nuclear", "nuclear|uranio|reattor|vver"],
  ["energy", "gas\\b|gnl|gasdott|petrolio raffinat|energi|elettric|oleodott"],
  ["shipping", "flotta|petrolier|nav[ei]\\b|maritt"],
  ["port", "port[oi]\\b|pireo|amburgo|container|cosco|dogan"],
  ["parcels", "pacch[io] incendiar|pacco|logistic|spedizion|corrier"],
  ["depots", "deposit|magazzin|munizion|arsenal"],
  ["border", "confin|frontier|migra|valic"],
  ["lens", "spyware|graphite|paragon|pegasus|sorveglian|intercett"],
  ["money", "vot[oi]\\b|elezion|pagament|banc[ah]|crypto|token|finanziament|fondi\\b|prestit"],
  ["voice", "influenza|propagand|disinform|media\\b|doppelg|narrativ"],
  ["papers", "spion|intelligence|agent[ei]\\b|dossier"],
  ["sanctions", "sanzion|designazion"],
  ["law", "wto|controversi|giustizia|tribunal|sentenz|cort[ei]\\b|process"],
  ["pharma", "farmac|medicin|insulin|antibiotic|vaccin|sanitari"],
  ["solar", "inverter|solar[ei]\\b|fotovolt|eolic|rinnovabil"],
  ["cloud", "cloud|data cent|centri dati|server|gatekeeper|intelligenza artificiale"],
  ["maze", "cyber|ransomware|malware|hacker|attacc[oh]i? informatic"],
  ["defence", "difesa|armament|militar|elicotter|carr[oi] armat|missil"],
  ["runway", "aeroport|aviazion|aere[io]\\b|vol[oi]\\b"],
  ["rail", "ferrovi|tren[oi]\\b|binari"],
  ["mast", "5g|telecom|antenn|ret[ei] mobil"],
  ["field", "gran[oi]\\b|cereal|fertilizz|agricol|aliment"],
  ["bearings", "attribuzion|depist"],
  ["assembly", "lobb|parlament|partit[oi]\\b|registr[oi]\\b|mandato|trasparenza"],
  ["factory", "industri|fabbric|acciai|stabiliment|automobil|batteri"],
];

export function coverSubject(title: string, summary = ""): CoverSubject {
  for (const text of [title, summary])
    for (const [subject, words] of WORDS)
      if (new RegExp(`(?<!\\p{L})(?:${words})`, "iu").test(text)) return subject;
  return "threads";
}

/** Small seeded generator (mulberry32): the same ID always gives the same numbers. */
function seeded(id: string): Random {
  let state = 2166136261;
  for (const char of id) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return (min, max) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}

type CoverArticle = { id: string; title: LocalizedText; summary: LocalizedText };

/** The cover of one article. `turn`: how many earlier articles have its subject. */
export function buildCover(article: CoverArticle, turn = 0): Cover {
  const subject = coverSubject(article.title.it, article.summary.it);
  // Neighbours in the list have consecutive numbers: the ground never repeats side by side.
  const number = Number(article.id.replace(/\D/g, "")) || 0;
  const ground = COVER_GROUNDS[number % COVER_GROUNDS.length] ?? "blue";
  const scenes = coverScenes(subject);
  const scene = turn % scenes.length;
  const shapes = scenes[scene]?.(seeded(article.id)) ?? [];
  return {
    subject,
    scene,
    mirrored: Math.floor(turn / scenes.length) % 2 === 1,
    ground,
    shapes: shapes.filter((shape) => shape.opacity > 0),
  };
}

/**
 * The covers of all the articles, by ID. Articles take their turn by date, then
 * by ID: a new article does not change the covers of the earlier ones.
 */
export function buildCovers(articles: readonly (CoverArticle & { date: string })[]) {
  const turns = new Map<CoverSubject, number>();
  const covers = new Map<string, Cover>();
  const key = (a: { date: string; id: string }) => `${a.date} ${a.id}`;
  for (const article of [...articles].sort((a, b) => (key(a) < key(b) ? -1 : 1))) {
    const subject = coverSubject(article.title.it, article.summary.it);
    const turn = turns.get(subject) ?? 0;
    turns.set(subject, turn + 1);
    covers.set(article.id, buildCover(article, turn));
  }
  return covers;
}
