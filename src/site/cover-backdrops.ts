import { contours as isolines } from "d3-contour";
import { Delaunay } from "d3-delaunay";
import { createNoise2D } from "simplex-noise";
import {
  box,
  type CoverShape,
  contours,
  curve,
  HAIR,
  LINE,
  line,
  n,
  type Point,
  polygon,
  type Random,
  range,
  ring,
} from "./cover-shapes.ts";
import type { CoverSubject } from "./cover-subjects.ts";

/**
 * What lies behind the main drawing. The second subject of the article chooses
 * it: shelves behind a capsule when the text also speaks of stocks. Always
 * faint: it must not compete with the first subject.
 */
export type Backdrop = (random: Random) => CoverShape[];
const TURN = 2 * Math.PI;

/** Smooth noise, seeded by the article like everything else. */
export const noise = (random: Random) => createNoise2D(() => random(0, 1));

/** Closed curves of equal height of a field sampled every `step` units. */
export function levels(
  field: (x: number, y: number) => number,
  thresholds: number[],
  step = 8,
): string[] {
  const [w, h] = [Math.ceil(680 / step) + 1, Math.ceil(400 / step) + 1];
  const values = range(w * h).map((i) => field((i % w) * step - 20, Math.floor(i / w) * step - 20));
  return isolines()
    .size([w, h])
    .thresholds(thresholds)(values)
    .map(({ coordinates }) =>
      coordinates
        .flat()
        .map((loop) => line(loop.map(([x = 0, y = 0]): Point => [x * step - 24, y * step - 24])))
        .join(""),
    );
}

const hair = (d: string, opacity: number): CoverShape => ({ d, opacity, stroke: HAIR });

const relief: Backdrop = (random) => {
  const height = noise(random);
  const d = levels(
    (x, y) => height(x / 230, y / 230) + 0.3 * height(x / 90, y / 90),
    range(14).map((i) => -1.05 + i * 0.16),
    14,
  );
  return [hair(d.join(""), 0.34)];
};
const waves: Backdrop = (random) => [hair(contours(random, 6, 26, 14, 0.7).join(""), 0.34)];
const shelves: Backdrop = (random) => {
  const boards = range(5).map((i) => 62 + i * 78);
  const goods = boards.flatMap((y) => {
    const out: string[] = [];
    for (let x = -14; x < 650; ) {
      const [w, h] = [random(18, 46), random(22, 56)];
      if (random(0, 1) > 0.16) out.push(box(x, y - h, w, h));
      x += w + random(3, 9);
    }
    return out;
  });
  return [
    { d: goods.join(""), opacity: 0.1 },
    hair(goods.join(""), 0.34),
    { d: boards.map((y) => box(-10, y, 660, 5)).join(""), opacity: 0.24 },
  ];
};
const columns: Backdrop = (random) => {
  const start = random(-60, 0);
  const shafts = range(8).map((i) => start + i * 98);
  return [
    { d: shafts.map((x) => box(x, 40, 50, 330)).join(""), opacity: 0.09 },
    hair(
      shafts
        .flatMap((x) =>
          range(9).map((k) => `M${n(x + 25 - 25 * Math.cos((k * Math.PI) / 8))} 40V370`),
        )
        .join(""),
      0.32,
    ),
    { d: shafts.map((x) => box(x - 9, 26, 68, 12)).join(""), opacity: 0.22 },
    hair("M-10 20H650M-10 8H650", 0.4),
  ];
};
const register: Backdrop = (random) => {
  const rows = range(16).map((i) => 16 + i * 23);
  const words = rows.flatMap((y) => {
    let x = 40;
    return range(5).map(() => {
      const w = random(30, 120);
      const d = box(x, y - 12, w, 6);
      x += w + 12;
      return d;
    });
  });
  return [
    { d: words.join(""), opacity: 0.14 },
    hair(rows.map((y) => `M-10 ${y}H650`).join(""), 0.28),
  ];
};
const circuit: Backdrop = (random) => {
  const tracks = range(34).map((i) => {
    const y = -6 + i * 11.5;
    const [a, b] = [random(20, 280), random(320, 600)];
    const [s, t] = [random(-1, 1) > 0 ? 23 : -23, random(-1, 1) > 0 ? 23 : -23];
    return line([
      [-10, y],
      [a, y],
      [a + 23, y + s],
      [b, y + s],
      [b + 23, y + s + t],
      [650, y + s + t],
    ]);
  });
  const pads = range(26).map(() => ring(random(10, 630), random(10, 350), 4));
  return [
    hair(tracks.filter((_, i) => i % 3 !== 1).join(""), 0.3),
    { d: pads.join(""), opacity: 0.22 },
  ];
};
const web: Backdrop = (random) => {
  const points = range(70).map((): Point => [random(-30, 670), random(-30, 390)]);
  const net = Delaunay.from(points);
  return [
    hair([...net.trianglePolygons()].map((t) => polygon(t as Point[])).join(""), 0.26),
    { d: points.map(([x, y]) => ring(x, y, 3.4)).join(""), opacity: 0.3 },
  ];
};
const orbits: Backdrop = (random) => {
  const [x, y] = [random(80, 560), random(620, 760)];
  return [
    {
      d: range(80)
        .map(() => ring(random(0, 640), random(0, 360), random(0.7, 1.9)))
        .join(""),
      opacity: 0.5,
    },
    hair(
      range(14)
        .map((i) => ring(x, y, 330 + i * (22 + i)))
        .join(""),
      0.32,
    ),
  ];
};
const rings: Backdrop = (random) => {
  const [x, y] = [random(60, 580), random(40, 320)];
  return [
    hair(
      range(24)
        .map((i) => ring(x, y, 20 + i * 14 + i * i * 0.5))
        .join(""),
      0.32,
    ),
  ];
};
const flows: Backdrop = (random) => {
  const ends = range(5).map(() => [random(-20, 380), random(-20, 380)] as const);
  return [
    hair(
      ends
        .flatMap(([a, b]) =>
          range(8).map(
            (k) =>
              `M-10 ${n(a + k * 5)}C240 ${n(a + k * 5)} 400 ${n(b + k * 5)} 650 ${n(b + k * 5)}`,
          ),
        )
        .join(""),
      0.32,
    ),
  ];
};
const seats: Backdrop = (random) => {
  const x = random(240, 400);
  const dots = range(13).flatMap((row) => {
    const r = 70 + row * 32;
    const count = Math.round((Math.PI * r) / 27);
    return range(count + 1).map((i) => {
      const a = -Math.PI + (i * Math.PI) / count;
      return ring(x + r * Math.cos(a), 380 + r * Math.sin(a), 6);
    });
  });
  return [
    { d: dots.join(""), opacity: 0.15 },
    hair(
      range(13)
        .map((i) => ring(x, 380, 86 + i * 32))
        .join(""),
      0.22,
    ),
  ];
};
/** Lines carried upwards by a slow wind. */
export const plume = (random: Random, from: number, width: number, count: number, steps = 34) => {
  const wind = noise(random);
  return range(count).map((i) => {
    const points: Point[] = [[from + (i / (count - 1) - 0.5) * width, 372]];
    for (let k = 1; k < steps; k++) {
      const [x, y] = points[k - 1] ?? [0, 0];
      const spread = ((i / (count - 1) - 0.5) * k * width) / 420;
      points.push([x + spread + 11 * wind(x / 190, y / 150) + 2.4, y - 12]);
    }
    return curve(points);
  });
};
const smoke: Backdrop = (random) => [hair(plume(random, random(180, 460), 300, 46).join(""), 0.32)];
const roofs: Backdrop = (random) => {
  const skyline = (base: number, w: number, h: number) => {
    const shift = random(-w, 0);
    const teeth = range(Math.ceil(700 / w) + 1).map(
      (i) => `L${n(shift + i * w)} ${base}V${base - h}L${n(shift + (i + 1) * w)} ${base}`,
    );
    return `M-80 380V${base}${teeth.join("")}V380z`;
  };
  return [
    { d: skyline(170, 84, 34), opacity: 0.08 },
    hair(skyline(170, 84, 34), 0.3),
    { d: skyline(250, 150, 56), opacity: 0.1 },
    hair(skyline(250, 150, 56), 0.32),
  ];
};
/** A mosaic of rounded cells: random points, evened out. */
export const mosaic = (
  random: Random,
  count: number,
  rounds = 3,
): { at: Point; cell: Point[] }[] => {
  let points = range(count).map((): Point => [random(-40, 680), random(-40, 400)]);
  const cells = () => {
    const diagram = Delaunay.from(points).voronoi([-40, -40, 680, 400]);
    return points.map((at, i) => ({
      at,
      cell: ((diagram.cellPolygon(i) ?? []) as Point[]).slice(0, -1),
    }));
  };
  for (let k = 0; k < rounds; k++)
    points = cells().map(
      ({ at, cell }): Point =>
        cell.length
          ? [
              cell.reduce((s, p) => s + p[0], 0) / cell.length,
              cell.reduce((s, p) => s + p[1], 0) / cell.length,
            ]
          : at,
    );
  return cells().filter(({ cell }) => cell.length > 2);
};
const tiles: Backdrop = (random) => [
  hair(
    mosaic(random, 80)
      .map(({ cell }) => polygon(cell))
      .join(""),
    0.3,
  ),
];
const guilloche: Backdrop = (random) => {
  const phase = random(0, 6);
  return [
    hair(
      range(14)
        .flatMap((row) =>
          range(3).map((k) =>
            curve(
              range(34).map((i) => [
                -10 + i * 20,
                -4 + row * 29 + 10 * Math.sin(i * 0.9 + phase + (k * TURN) / 3),
              ]),
            ),
          ),
        )
        .join(""),
      0.28,
    ),
  ];
};
const grid: Backdrop = () => [
  hair(
    range(17)
      .map((i) => `M${-20 + i * 42} -10V370`)
      .concat(range(10).map((i) => `M-10 ${-9 + i * 42}H650`))
      .join(""),
    0.22,
  ),
];
const facets: Backdrop = (random) => {
  const net = Delaunay.from(range(46).map((): Point => [random(-60, 700), random(-60, 420)]));
  const faces = [...net.trianglePolygons()].map((t) => polygon(t as Point[]));
  return [
    ...[0, 1, 2].map((k) => ({
      d: faces.filter((_, i) => i % 4 === k).join(""),
      opacity: 0.05 + k * 0.045,
    })),
    hair(faces.join(""), 0.22),
  ];
};
/** Pylons far away and the wires between them. */
const wires: Backdrop = (random) => {
  const start = random(-60, 0);
  const posts = range(5).map((i) => start + i * 175);
  return [
    hair(
      posts
        .map(
          (x) =>
            `M${n(x - 22)} 370L${n(x)} 60L${n(x + 22)} 370M${n(x - 40)} 96H${n(x + 40)}M${n(x - 30)} 132H${n(x + 30)}M${n(x - 14)} 260L${n(x + 9)} 190L${n(x - 6)} 132`,
        )
        .join(""),
      0.4,
    ),
    hair(
      posts
        .flatMap((x) =>
          [-40, 40].map((o) => `M${n(x + o)} 96Q${n(x + o + 87)} 168 ${n(x + o + 175)} 96`),
        )
        .join(""),
      0.34,
    ),
  ];
};
/** Three lines of a chart paper and the slope of a front. */
const fronts: Backdrop = (random) => {
  const height = noise(random);
  const edge = range(18).map((i): Point => [-20 + i * 40, 180 + 60 * height(i / 6, 0)]);
  return [
    hair(
      range(30)
        .map((i) =>
          line([
            [-60 + i * 26, -10],
            [-180 + i * 26, 370],
          ]),
        )
        .join(""),
      0.2,
    ),
    { d: `${curve(edge)}V380H-20z`, opacity: 0.1 },
    { d: curve(edge), opacity: 0.3, stroke: LINE },
  ];
};

const BEHIND: Record<Exclude<CoverSubject, "threads">, Backdrop> = {
  cables: waves,
  signal: rings,
  drone: relief,
  orbit: orbits,
  chip: circuit,
  minerals: facets,
  nuclear: tiles,
  oil: waves,
  energy: wires,
  shipping: waves,
  port: waves,
  parcels: shelves,
  depots: shelves,
  arms: grid,
  fire: smoke,
  truce: fronts,
  border: relief,
  visas: guilloche,
  lens: rings,
  maze: circuit,
  leak: circuit,
  synthetic: facets,
  clones: web,
  social: web,
  voice: rings,
  press: register,
  ballot: seats,
  protest: web,
  papers: register,
  court: columns,
  sanctions: register,
  law: columns,
  money: flows,
  pensions: guilloche,
  budget: register,
  banks: guilloche,
  shells: tiles,
  trade: shelves,
  diplomacy: seats,
  assembly: seats,
  pharma: tiles,
  molecule: tiles,
  solar: wires,
  cloud: circuit,
  defence: grid,
  runway: orbits,
  rail: fronts,
  mast: rings,
  field: relief,
  water: waves,
  cells: grid,
  bearings: relief,
  factory: roofs,
};
export const backdrop = (subject: CoverSubject | null, random: Random): CoverShape[] | null =>
  subject && subject !== "threads" ? BEHIND[subject](random) : null;
