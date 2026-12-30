import type { LocalizedText } from "../model/index.ts";

/**
 * Article covers, drawn at build time. The Italian title picks a subject, the
 * subject has one drawing, and the article ID varies its composition. Same
 * article, same cover; no image service, no stored file, nothing to approve.
 *
 * The style is that of engravings, charts and technical drawings: fine dense
 * lines, sharp edges, muted grounds, one marked line. Never pictorial or playful.
 *
 * A cover is decorative: no words, no real places, no flags or people, and
 * nothing that reads as data, blame or damage. Colours come from the tokens.
 */

export const COVER_SIZE = { width: 640, height: 360 } as const;
export const COVER_GROUNDS = ["blue", "brass", "green", "ink", "slate", "umber"] as const;
export type CoverGround = (typeof COVER_GROUNDS)[number];

/** One path: filled unless `stroke` gives a width; `accent` uses the second tone. */
export type CoverShape = { d: string; opacity: number; stroke?: number; accent?: boolean };
export type Cover = { subject: CoverSubject; ground: CoverGround; shapes: CoverShape[] };

type Random = (min: number, max: number) => number;
type Point = [number, number];

/** Line weights of an engraving: a hairline, a drawn line, one marked line. */
const HAIR = 1.3;
const LINE = 2.2;
const MARK = 4;

const n = (value: number) => Math.round(value * 10) / 10;
const range = (length: number) => Array.from({ length }, (_, i) => i);

const ring = (cx: number, cy: number, rx: number, ry = rx, tilt = 0) => {
  const [dx, dy] = [rx * Math.cos(tilt), rx * Math.sin(tilt)];
  const arc = `A${n(rx)} ${n(ry)} ${n((tilt * 180) / Math.PI)} 1 0`;
  return `M${n(cx - dx)} ${n(cy - dy)}${arc} ${n(cx + dx)} ${n(cy + dy)}${arc} ${n(cx - dx)} ${n(cy - dy)}`;
};
const box = (x: number, y: number, w: number, h: number) =>
  `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
const line = (points: Point[]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`;
const polygon = (points: Point[]) => `${line(points)}z`;

/** Smooth curve through points, for contours. */
const curve = (points: Point[]) => {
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
const terrain = (random: Random) => {
  const [a, b, c, d] = [random(0, 6), random(0, 6), random(70, 110), random(150, 230)];
  return (x: number, level: number) =>
    15 * Math.sin(x / c + a + level * 0.22) + 24 * Math.sin(x / d + b - level * 0.13);
};
const contours = (random: Random, from: number, count: number, step: number, calm = 1) => {
  const height = terrain(random);
  return range(count).map((i) =>
    curve(range(18).map((k) => [-20 + k * 40, from + i * step + height(k * 40, i) * calm])),
  );
};

const DRAWINGS = {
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
  /** A long hull low on the water, crossed by bearings. */
  shipping: (random) => {
    const [x, w] = [random(90, 170), random(330, 390)];
    const from: Point = [random(480, 620), 350];
    const deck = range(9).map((i) => box(x + 34 + i * ((w - 150) / 9), 170, 14, 7));
    return [
      { d: contours(random, 206, 13, 13, 0.3).join(""), opacity: 0.55, stroke: HAIR },
      {
        d: range(7)
          .map((i) => line([from, [60 + i * 95, -10]]))
          .join(""),
        opacity: 0.34,
        stroke: HAIR,
      },
      { d: `M${n(x)} 177h${n(w)}l-15 25h${n(28 - w)}z`, opacity: 0.86 },
      {
        d: `${box(x + w - 76, 146, 42, 31)}${box(x + w - 60, 130, 12, 16)}${deck.join("")}`,
        opacity: 0.86,
      },
      { d: `M-10 202H650`, opacity: 1, stroke: LINE, accent: true },
    ];
  },
  /** Orbital planes around a limb. */
  orbit: (random) => {
    const [x, y, tilt] = [random(230, 410), random(170, 200), random(-0.5, 0.5)];
    const at = (rx: number, ry: number, angle: number): Point => [
      x + rx * Math.cos(angle) * Math.cos(tilt) - ry * Math.sin(angle) * Math.sin(tilt),
      y + rx * Math.cos(angle) * Math.sin(tilt) + ry * Math.sin(angle) * Math.cos(tilt),
    ];
    return [
      {
        d: range(8)
          .map((i) => ring(x, y, 78, 78 * Math.cos((i * Math.PI) / 16), tilt))
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
      {
        d: range(6)
          .map((i) => ring(x, y, 78 * Math.cos((i * Math.PI) / 12), 78, tilt))
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
      {
        d: range(11)
          .map((i) => ring(x, y, 128 + i * 26, 40 + i * 13, tilt))
          .join(""),
        opacity: 0.5,
        stroke: HAIR,
      },
      { d: ring(x, y, 232, 92, tilt), opacity: 1, stroke: LINE, accent: true },
      {
        d: range(3)
          .map((i) => ring(...at(232, 92, random(0, 1.6) + i * 2.1), 6))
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
  /** A die with dense traces that bend at 45 degrees. */
  chip: (random) => {
    const [x, y] = [random(220, 330), random(100, 130)];
    const side = 130;
    const traces = range(14).flatMap((i) => {
      const at = 6 + i * 9;
      const fan = (i - 6.5) * random(7, 11);
      const run = 34 + Math.abs(i - 6.5) * 6;
      const [cx, cy] = [x + at, y + at];
      return [
        line([
          [cx, y],
          [cx, y - run / 2],
          [cx + fan, y - run / 2 - Math.abs(fan)],
          [cx + fan, -20],
        ]),
        line([
          [cx, y + side],
          [cx, y + side + run / 2],
          [cx + fan, y + side + run / 2 + Math.abs(fan)],
          [cx + fan, 380],
        ]),
        line([
          [x, cy],
          [x - run, cy],
          [x - run - Math.abs(fan), cy + fan],
          [-20, cy + fan],
        ]),
        line([
          [x + side, cy],
          [x + side + run, cy],
          [x + side + run + Math.abs(fan), cy + fan],
          [660, cy + fan],
        ]),
      ];
    });
    return [
      { d: traces.join(""), opacity: 0.6, stroke: HAIR },
      { d: box(x, y, side, side), opacity: 0.88 },
      {
        d: range(9)
          .map((i) => box(x + 23 + i * 9.5, y + 23, 5, 84))
          .join(""),
        opacity: 1,
        accent: true,
      },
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
  /** Bundles of ducts, and tanks seen from above. */
  energy: (random) => {
    const [x, y, tanks] = [random(210, 290), random(70, 110), random(430, 470)];
    const duct = (i: number) =>
      line([
        [-20, y + i * 9],
        [x - i * 9, y + i * 9],
        [x - i * 9, 290 - i * 9],
        [660, 290 - i * 9],
      ]);
    return [
      {
        d: range(9)
          .filter((i) => i !== 4)
          .map(duct)
          .join(""),
        opacity: 0.7,
        stroke: HAIR,
      },
      { d: duct(4), opacity: 1, stroke: MARK, accent: true },
      {
        d: range(2)
          .flatMap((t) => range(9).map((i) => ring(tanks + t * 132, 118, 58 - i * 6)))
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
      { d: `${ring(tanks, 118, 58)}${ring(tanks + 132, 118, 58)}`, opacity: 0.2 },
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
  /** Volumes in axonometry, shaded by hatching. */
  parcels: (random) => {
    const marked = Math.floor(random(1, 5));
    return range(6).flatMap((i) => {
      const [x, w, h] = [40 + i * 106, random(40, 56), random(70, 190)];
      const y = 330 - (i % 2) * 34;
      const k = w * 0.5;
      const top: Point[] = [
        [x, y - h],
        [x + w, y - h - k],
        [x + 2 * w, y - h],
        [x + w, y - h + k],
      ];
      const hatch = range(Math.floor(h / 6)).map((j) =>
        line([
          [x + w, y + k - j * 6],
          [x + 2 * w, y - j * 6],
        ]),
      );
      const accent = i === marked;
      return [
        {
          d: polygon([
            [x, y - h],
            [x + w, y - h + k],
            [x + w, y + k],
            [x, y],
          ]),
          opacity: 0.34,
          accent,
        },
        { d: hatch.join(""), opacity: 0.7, stroke: HAIR, accent },
        { d: polygon(top), opacity: 0.8, stroke: HAIR, accent },
      ];
    });
  },
  /** Vaults in section, in receding rows. */
  depots: (random) => {
    const vault = (x: number, y: number, r: number) =>
      `M${n(x - r)} ${n(y)}V${n(y - r * 0.4)}a${n(r)} ${n(r)} 0 0 1 ${n(2 * r)} 0V${n(y)}`;
    const marked = Math.floor(random(1, 4));
    return range(3).flatMap((row) => {
      const [r, y, shift] = [44 + row * 16, 120 + row * 102, random(-30, 30)];
      return range(7).map((i) => ({
        d: range(6)
          .map((k) => vault(shift + i * (2 * r + 10), y, r - k * (r / 7)))
          .join(""),
        opacity: 0.4 + row * 0.18,
        stroke: HAIR,
        accent: row === 1 && i === marked,
      }));
    });
  },
  /** A recorded voice. */
  voice: (random) => {
    const [a, b, c] = [random(0, 6), random(0, 6), random(160, 460)];
    const strokes = range(124).map((i) => {
      const x = 10 + i * 5;
      const envelope = 0.24 + 0.76 * Math.exp(-(((x - c) / 150) ** 2));
      const h =
        6 +
        140 * envelope * Math.abs(Math.sin(i / 3.1 + a) * Math.sin(i / 11 + b)) * random(0.6, 1);
      return { x, d: `M${x} ${n(180 - h)}V${n(180 + h)}` };
    });
    const near = (x: number) => Math.abs(x - c) < 34;
    return [
      { d: "M-10 180H650", opacity: 0.6, stroke: HAIR },
      {
        d: strokes
          .filter((s) => !near(s.x))
          .map((s) => s.d)
          .join(""),
        opacity: 0.7,
        stroke: LINE,
      },
      {
        d: strokes
          .filter((s) => near(s.x))
          .map((s) => s.d)
          .join(""),
        opacity: 1,
        stroke: LINE,
        accent: true,
      },
    ];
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
  /** Fluted columns, drawn as an elevation. */
  law: (random) => {
    const [count, x] = [Math.round(random(5, 7)), random(-30, 10)];
    const pitch = 680 / count;
    const w = pitch * 0.5;
    const marked = Math.floor(random(1, count - 1));
    return [
      {
        d: range(7)
          .map((i) => `M-10 ${34 + i * 6}H650`)
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
      ...range(count).map((i) => ({
        d: range(12)
          .map(
            (k) => `M${n(x + i * pitch + w * (0.5 - 0.5 * Math.cos((k * Math.PI) / 11)))} 84V312`,
          )
          .join(""),
        opacity: 0.75,
        stroke: HAIR,
        accent: i === marked,
      })),
      {
        d: range(count)
          .map(
            (i) =>
              `${box(x + i * pitch - 8, 74, w + 16, 10)}${box(x + i * pitch - 8, 312, w + 16, 10)}`,
          )
          .join(""),
        opacity: 0.6,
      },
      {
        d: range(4)
          .map((i) => `M-10 ${328 + i * 9}H650`)
          .join(""),
        opacity: 0.6,
        stroke: HAIR,
      },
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
  /** A terminal yard from above. */
  port: (random) => {
    const berth = random(250, 290);
    const slots = range(6).flatMap((row) => {
      const y = 14 + row * 40;
      return range(26).map((i) => ({
        d: box(8 + i * 25, y, 21, 9) + box(8 + i * 25, y + 12, 21, 9),
        fill: random(0, 1),
      }));
    });
    return [
      { d: slots.map((s) => s.d).join(""), opacity: 0.5, stroke: HAIR },
      {
        d: slots
          .filter((s) => s.fill > 0.5 && s.fill <= 0.94)
          .map((s) => s.d)
          .join(""),
        opacity: 0.5,
      },
      {
        d: slots
          .filter((s) => s.fill > 0.94)
          .map((s) => s.d)
          .join(""),
        opacity: 1,
        accent: true,
      },
      { d: `M-10 ${n(berth)}H650`, opacity: 1, stroke: LINE },
      { d: contours(random, berth + 26, 8, 12, 0.2).join(""), opacity: 0.45, stroke: HAIR },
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

export type CoverSubject = keyof typeof DRAWINGS;
export const COVER_SUBJECTS = Object.keys(DRAWINGS) as CoverSubject[];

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

export function buildCover(article: {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
}): Cover {
  const subject = coverSubject(article.title.it, article.summary.it);
  // Neighbours in the list have consecutive numbers: the ground never repeats side by side.
  const number = Number(article.id.replace(/\D/g, "")) || 0;
  const ground = COVER_GROUNDS[number % COVER_GROUNDS.length] ?? "blue";
  const shapes = DRAWINGS[subject](seeded(article.id)) as CoverShape[];
  return { subject, ground, shapes: shapes.filter((shape) => shape.opacity > 0) };
}
