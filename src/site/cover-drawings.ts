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
 * More cover drawings, same rules as `cover.ts`. `MORE_DRAWINGS` adds subjects,
 * `SECOND_DRAWINGS` other scenes for a subject that already has one.
 */
type Drawing = (random: Random) => CoverShape[];

const TURN = 2 * Math.PI;
const polar = (x: number, y: number, r: number, a: number): Point => [
  x + r * Math.cos(a),
  y + r * Math.sin(a),
];
/** Floor in one-point perspective: `z` grows with the distance. */
const floor =
  (vx: number, vy: number) =>
  (x: number, z: number, h = 0): Point => [vx + x / z, vy + (150 - h) / z];
/** Rings of light that open as they leave the source. */
const glow = (x: number, y: number, from: number, count = 15): CoverShape => ({
  d: range(count)
    .map((i) => ring(x, y, from + i * 8 + i * i * 1.2))
    .join(""),
  opacity: 0.3,
  stroke: HAIR,
});
/** Horizontal lines, wider apart towards the reader. */
const plain = (y: number): CoverShape => ({
  d: range(16)
    .map((i) => `M-10 ${n(y + i * i * 0.9)}H650`)
    .join(""),
  opacity: 0.35,
  stroke: HAIR,
});

export const MORE_DRAWINGS = {
  /** A field of panels under a low sun. */
  solar: (random) => {
    const [vx, vy] = [random(200, 440), 128];
    const at = floor(vx, vy);
    const sun = vx + random(-110, 110);
    const rows = range(8).map((i) => 6.4 * 0.7 ** i);
    return [
      glow(sun, 92, 40),
      { d: ring(sun, 92, 27), opacity: 1, accent: true },
      { d: `M-10 ${vy}H650`, opacity: 0.8, stroke: HAIR },
      plain(vy),
      ...rows.flatMap((z, row) => {
        const back = z * 1.13;
        const panel = (i: number) => {
          const [a, b] = [i * 150 - 68, i * 150 + 68];
          const on = (u: number, v: number): Point => {
            const [x1, y1] = at(a + (b - a) * u, z, 16);
            const [x2, y2] = at(a + (b - a) * u, back, 78);
            return [x1 + (x2 - x1) * v, y1 + (y2 - y1) * v];
          };
          const face = polygon([on(0, 0), on(1, 0), on(1, 1), on(0, 1)]);
          const cells = [
            ...range(5).map((k) => line([on((k + 1) / 6, 0), on((k + 1) / 6, 1)])),
            ...range(2).map((k) => line([on(0, (k + 1) / 3), on(1, (k + 1) / 3)])),
          ].join("");
          return { face, cells, leg: line([on(0.5, 0), at((a + b) / 2, z)]) };
        };
        const span = Math.min(24, Math.ceil((z * 400) / 150) + 1);
        const panels = range(span * 2 + 1).map((i) => ({ i: i - span, ...panel(i - span) }));
        const isMarked = (i: number) => row === 6 && i === 0;
        const faces = panels.filter((p) => !isMarked(p.i)).map((p) => p.face);
        const one = panels.find((p) => isMarked(p.i));
        return [
          { d: panels.map((p) => p.face).join(""), opacity: 1, ground: true },
          { d: faces.join(""), opacity: 0.3 + row * 0.06 },
          ...(one ? [{ d: one.face, opacity: 0.9, accent: true }] : []),
          { d: panels.map((p) => p.leg).join(""), opacity: 0.6, stroke: HAIR },
          ...(row > 2
            ? [{ d: panels.map((p) => p.cells).join(""), opacity: 0.9, stroke: HAIR, ground: true }]
            : []),
        ];
      }),
    ];
  },
  /** Blocks of machines on a plate, a few of them lit. */
  cloud: (random) => {
    const [cx, cy] = [random(290, 350), random(28, 48)];
    const iso = (x: number, y: number, z: number): Point => [
      cx + (x - y) * 0.87,
      cy + (x + y) * 0.44 - z,
    ];
    const [size, gap, side] = [56, 80, 7];
    const lit = new Set(range(4).map(() => Math.floor(random(16, 44))));
    const plate = range(side * 2 + 3).map((i) => (i - 1) * (gap / 2) - 12);
    const [from, to] = [-52, gap * side + 28];
    const order = range(side * side).sort(
      (a, b) => (a % side) + Math.floor(a / side) - (b % side) - Math.floor(b / side),
    );
    return [
      {
        d: plate
          .flatMap((p) => [
            line([iso(p, from, 0), iso(p, to, 0)]),
            line([iso(from, p, 0), iso(to, p, 0)]),
          ])
          .join(""),
        opacity: 0.4,
        stroke: HAIR,
      },
      ...order.flatMap((i) => {
        const [x, y] = [(i % side) * gap, Math.floor(i / side) * gap];
        const h = random(26, 74);
        const [r, f] = [x + size, y + size];
        const left = polygon([iso(x, f, 0), iso(r, f, 0), iso(r, f, h), iso(x, f, h)]);
        const right = polygon([iso(r, f, 0), iso(r, y, 0), iso(r, y, h), iso(r, f, h)]);
        const top = polygon([iso(x, y, h), iso(r, y, h), iso(r, f, h), iso(x, f, h)]);
        const slots = range(Math.floor(h / 7) - 1).map((k) => 7 + k * 7);
        const accent = lit.has(i);
        return [
          { d: `${left}${right}${top}`, opacity: 1, ground: true },
          { d: left, opacity: 0.42 },
          { d: right, opacity: 0.78 },
          { d: top, opacity: accent ? 0.95 : 0.12, accent },
          {
            d: slots.map((z) => line([iso(x + 7, f, z), iso(r - 7, f, z)])).join(""),
            opacity: 0.9,
            stroke: HAIR,
            accent,
          },
          { d: `${left}${right}${top}`, opacity: 0.7, stroke: HAIR },
        ];
      }),
    ];
  },
  /** A capsule, engraved, that opens on its grains. */
  pharma: (random) => {
    const [a, r, gap] = [random(-0.52, -0.3), 82, 74];
    const [cx, cy] = [random(300, 340), 180];
    const on = (u: number, v: number): Point => [
      cx + u * Math.cos(a) - v * Math.sin(a),
      cy + u * Math.sin(a) + v * Math.cos(a),
    ];
    const half = (s: number, length: number) => {
      const cap = range(25).map((i) => -Math.PI / 2 + (i * Math.PI) / 24);
      const body = polygon([
        on(s * gap, -r),
        ...cap.map((t) => on(s * (gap + length + r * Math.cos(t)), r * Math.sin(t))),
        on(s * gap, r),
      ]);
      // Lines along the axis crowd towards the lower edge: a cylinder in shade.
      const shade = range(26).map((i) => {
        const v = r * Math.sin(-0.35 + (i / 25) ** 0.7 * 1.86);
        const end = gap + length + Math.sqrt(Math.max(0, r * r - v * v));
        return line([on(s * gap, v), on(s * (end - 3), v)]);
      });
      const mouth = range(33).map((i) => (i * TURN) / 32);
      return {
        body,
        shade: shade.join(""),
        mouth: polygon(mouth.map((t) => on(s * gap + 20 * Math.cos(t), r * Math.sin(t)))),
        shine: line([on(s * (gap + 16), -r * 0.62), on(s * (gap + length), -r * 0.62)]),
      };
    };
    const [left, right] = [half(-1, 92), half(1, 92)];
    const grains = range(46).map(() => {
      const u = random(-gap - 6, gap + 6);
      const spread = 58 - Math.abs(u) * 0.12;
      return { at: on(u, random(-spread, spread)), r: random(4, 8.5) };
    });
    return [
      {
        d: range(24)
          .map((i) => line([on(-420, -230 + i * 20), on(420, -230 + i * 20)]))
          .join(""),
        opacity: 0.28,
        stroke: HAIR,
      },
      { d: `${left.body}${right.body}`, opacity: 1, ground: true },
      { d: left.body, opacity: 0.62 },
      { d: right.body, opacity: 0.14 },
      { d: left.shade, opacity: 0.5, stroke: HAIR, ground: true },
      { d: right.shade, opacity: 0.75, stroke: HAIR },
      { d: `${left.body}${right.body}`, opacity: 0.95, stroke: LINE },
      { d: `${left.mouth}${right.mouth}`, opacity: 1, ground: true },
      { d: `${left.mouth}${right.mouth}`, opacity: 0.28 },
      { d: `${left.mouth}${right.mouth}`, opacity: 0.95, stroke: LINE },
      { d: left.shine, opacity: 0.8, stroke: MARK, ground: true },
      { d: right.shine, opacity: 0.5, stroke: LINE },
      { d: grains.map((g) => ring(...g.at, g.r)).join(""), opacity: 1, ground: true },
      {
        d: grains
          .filter((_, i) => i % 3 > 0)
          .map((g) => ring(...g.at, g.r))
          .join(""),
        opacity: 0.9,
        accent: true,
      },
      { d: grains.map((g) => ring(...g.at, g.r)).join(""), opacity: 0.8, stroke: HAIR },
    ];
  },
  /** An assembly drawn apart along its axis. */
  defence: (random) => {
    const a = random(-0.46, -0.32);
    const [cx, cy] = [320, 184];
    const along = (u: number): Point => [cx + u * Math.cos(a), cy + u * Math.sin(a)];
    const squash = 0.36;
    const on = (u: number, r: number, t: number): Point => {
      const [x, y] = along(u);
      const [p, q] = [r * squash * Math.cos(t), r * Math.sin(t)];
      return [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)];
    };
    const disc = (u: number, r: number) => ring(...along(u), r * squash, r, a);
    const marked = Math.floor(random(2, 5));
    const stages = range(7).map((i) => ({
      u: 272 - i * 92,
      r: [62, 96, 82, 122, 92, 134, 70][i] ?? 90,
      hub: [20, 34, 50, 40, 58, 44, 26][i] ?? 30,
      blades: [0, 26, 10, 34, 14, 40, 8][i] ?? 12,
      deep: [30, 14, 26, 14, 26, 16, 34][i] ?? 16,
    }));
    return [
      {
        d: range(17)
          .map((i) => `M${-20 + i * 42} -10V370`)
          .concat(range(10).map((i) => `M-10 ${n(-9 + i * 42)}H650`))
          .join(""),
        opacity: 0.2,
        stroke: HAIR,
      },
      ...stages.flatMap(({ u, r, hub, blades, deep }, i) => {
        const accent = i === marked;
        const skin = polygon([
          on(u, r, -Math.PI / 2),
          on(u - deep, r, -Math.PI / 2),
          on(u - deep, r, Math.PI / 2),
          on(u, r, Math.PI / 2),
        ]);
        const spokes = range(blades).map((k) => {
          const t = (k * TURN) / blades;
          return line([on(u - deep, hub, t), on(u - deep, r - 7, t + 0.24)]);
        });
        const rim = range(30).map((k) => {
          const t = Math.PI / 2 + (k * Math.PI) / 29;
          return line([on(u, r, t), on(u - deep, r, t)]);
        });
        return [
          { d: `${disc(u, r)}${skin}${disc(u - deep, r)}`, opacity: 1, ground: true },
          { d: `${disc(u, r)}${skin}`, opacity: 0.5, accent },
          { d: disc(u - deep, r), opacity: 1, ground: true },
          { d: disc(u - deep, r), opacity: accent ? 0.28 : 0.16, accent },
          { d: rim.join(""), opacity: 0.5, stroke: HAIR, accent },
          { d: `${disc(u, r)}${disc(u - deep, r)}`, opacity: 0.95, stroke: LINE, accent },
          { d: `${disc(u - deep, r - 7)}${spokes.join("")}`, opacity: 0.8, stroke: HAIR, accent },
          { d: disc(u - deep, hub), opacity: 1, ground: true },
          { d: disc(u - deep, hub), opacity: 0.6, accent },
          { d: disc(u - deep, hub * 0.45), opacity: 1, ground: true },
        ];
      }),
      { d: line([along(-430), along(-314)]), opacity: 0.8, stroke: HAIR },
      { d: line([along(276), along(430)]), opacity: 0.8, stroke: HAIR },
    ];
  },
  /** The seats of a chamber around an empty floor. */
  assembly: (random) => {
    const [x, y] = [random(270, 370), 352];
    const rows = range(10).map((i) => 92 + i * 30);
    const seats = rows.flatMap((r, row) => {
      const count = Math.round((Math.PI * r) / 23);
      return range(count + 1).map((i) => ({ row, r, a: -Math.PI + (i * Math.PI) / count }));
    });
    const aisles = [-2.62, -2.1, -1.57, -1.04, -0.52];
    const free = seats.filter((s) => aisles.every((a) => Math.abs(a - s.a) * s.r > 13));
    const seat = ({ r, a }: { r: number; a: number }) => {
      const w = 7.5 / r;
      return polygon([
        polar(x, y, r - 7, a - w),
        polar(x, y, r + 7, a - w),
        polar(x, y, r + 7, a + w),
        polar(x, y, r - 7, a + w),
      ]);
    };
    const upper = free.filter((s) => s.row > 3 && s.row < 6 && Math.abs(s.a + 1.57) < 0.9);
    const marked = upper[Math.floor(random(0, upper.length))];
    return [
      { d: rows.map((r) => ring(x, y, r + 15)).join(""), opacity: 0.4, stroke: HAIR },
      {
        d: aisles
          .flatMap((a) =>
            [-7, 7].map((o) => line([polar(x, y, 77, a + o / 77), polar(x, y, 400, a + o / 400)])),
          )
          .join(""),
        opacity: 0.4,
        stroke: HAIR,
      },
      ...rows.map((_, row) => ({
        d: free
          .filter((s) => s.row === row && s !== marked)
          .map(seat)
          .join(""),
        opacity: 0.88 - row * 0.065,
      })),
      ...(marked
        ? [
            { d: seat(marked), opacity: 1, accent: true },
            {
              d: line([polar(x, y, marked.r - 12, marked.a), [x, y - 34]]),
              opacity: 1,
              stroke: LINE,
              accent: true,
            },
          ]
        : []),
      { d: `${ring(x, y, 62)}${ring(x, y, 54)}`, opacity: 0.8, stroke: HAIR },
      { d: ring(x, y, 34), opacity: 0.92 },
    ];
  },
  /** Bearings from distant stations that nearly meet. */
  bearings: (random) => {
    const target: Point = [random(290, 370), random(150, 200)];
    const stations: Point[] = [
      [random(40, 90), random(250, 310)],
      [random(540, 600), random(240, 310)],
      [random(130, 210), random(30, 60)],
      [random(480, 560), random(40, 80)],
    ];
    const aims = stations.map(([x, y], i) => ({
      x,
      y,
      a: Math.atan2(target[1] - y, target[0] - x) + (i % 2 ? 1 : -1) * random(0.05, 0.1),
      size: random(34, 54),
    }));
    const far = aims.map(({ x, y, a, size }) => line([polar(x, y, size, a), polar(x, y, 760, a)]));
    return [
      { d: contours(random, -10, 27, 15, 1.15).join(""), opacity: 0.32, stroke: HAIR },
      {
        d: aims
          .map(({ x, y, a }) =>
            polygon([[x, y], polar(x, y, 760, a - 0.05), polar(x, y, 760, a + 0.05)]),
          )
          .join(""),
        opacity: 0.13,
      },
      { d: far.join(""), opacity: 0.95, stroke: LINE },
      ...aims.flatMap(({ x, y, a, size }) => [
        { d: ring(x, y, size + 13), opacity: 1, ground: true },
        {
          d: range(60)
            .map((k) => {
              const t = a + (k * TURN) / 60;
              return line([polar(x, y, size, t), polar(x, y, size + (k % 5 ? 6 : 12), t)]);
            })
            .join(""),
          opacity: 0.85,
          stroke: HAIR,
        },
        { d: `${ring(x, y, size)}${ring(x, y, size - 5)}`, opacity: 0.8, stroke: HAIR },
        {
          d: line([polar(x, y, size - 5, a + Math.PI), polar(x, y, size - 5, a)]),
          opacity: 1,
          stroke: LINE,
        },
        { d: ring(x, y, 6), opacity: 1 },
      ]),
      { d: `${ring(...target, 40)}${ring(...target, 46)}`, opacity: 1, stroke: LINE, accent: true },
      {
        d: range(4)
          .map((k) =>
            line([polar(...target, 46, (k * TURN) / 4), polar(...target, 66, (k * TURN) / 4)]),
          )
          .join(""),
        opacity: 1,
        stroke: LINE,
        accent: true,
      },
    ];
  },
  /** A round maze and the way to its centre. */
  maze: (random) => {
    const [x, y, step] = [random(250, 390), 180, 27];
    const rings = range(12).map((i) => 34 + i * step);
    // Beyond the height of the drawing the openings stay on one side, in view.
    const side = random(0, 1) > 0.5 ? 0 : Math.PI;
    const gaps = rings.map((r) => (r < 140 ? random(0, TURN) : side + random(-0.5, 0.5)));
    const turns = rings.map((_, i) => {
      const by = (gaps[i + 1] ?? 0) - (gaps[i] ?? 0);
      return Math.atan2(Math.sin(by), Math.cos(by));
    });
    const arc = (r: number, from: number, to: number): Point[] =>
      range(41).map((k) => polar(x, y, r, from + ((to - from) * k) / 40));
    const walls = rings.flatMap((r, i) => {
      const [gap, turn, w] = [gaps[i] ?? 0, turns[i] ?? 0, 12 / r];
      // Walls between two rings leave the marked way free.
      const rest = TURN - Math.abs(turn) - 1;
      const count = 1 + Math.floor(i / 2);
      const radial = range(count).map((k) => {
        const t = gap - Math.sign(turn) * (0.5 + ((k + random(0.1, 0.9)) * rest) / count);
        return line([polar(x, y, r, t), polar(x, y, r + step, t)]);
      });
      return [line(arc(r, gap + w, gap + TURN - w)), ...radial];
    });
    const way = rings.slice(0, -1).flatMap((r, i): Point[] => {
      const from = gaps[i] ?? 0;
      return arc(r + step / 2, from, from + (turns[i] ?? 0));
    });
    return [
      {
        d: rings.map((r) => ring(x, y, r + step / 2)).join(""),
        opacity: 0.09,
        stroke: step - 8,
      },
      { d: walls.join(""), opacity: 0.9, stroke: MARK },
      { d: line([[x, y], ...way]), opacity: 1, stroke: MARK, accent: true },
      { d: ring(x, y, 10), opacity: 1, accent: true },
    ];
  },
  /** A runway at night, seen on the approach. */
  runway: (random) => {
    const [vx, vy] = [random(250, 390), 132];
    const at = floor(vx, vy);
    const depth = range(26).map((i) => 0.62 * 1.165 ** i);
    const lights = (x: number) =>
      depth.map((z) => ring(...at(x, z), Math.max(0.9, 4.6 / z))).join("");
    const stars = range(60).map(() => ring(random(0, 640), random(0, 118), random(0.6, 1.6)));
    return [
      { d: stars.join(""), opacity: 0.7 },
      glow(vx, vy, 30, 13),
      { d: box(-10, vy, 660, 240), opacity: 0.16 },
      plain(vy),
      { d: polygon([at(-150, 0.5), at(-150, 60), at(150, 60), at(150, 0.5)]), opacity: 0.72 },
      {
        d: range(14)
          .map((i) => 0.6 * 1.3 ** i)
          .map((z) => polygon([at(-5, z), at(-5, z * 1.14), at(5, z * 1.14), at(5, z)]))
          .join(""),
        opacity: 1,
        ground: true,
      },
      {
        d: range(12)
          .filter((i) => i !== 5 && i !== 6)
          .map((i) => {
            const x = -132 + i * 24;
            return polygon([at(x - 7, 0.8), at(x - 7, 1.02), at(x + 7, 1.02), at(x + 7, 0.8)]);
          })
          .join(""),
        opacity: 1,
        ground: true,
      },
      { d: `${lights(-166)}${lights(166)}`, opacity: 1, accent: true },
      { d: `${lights(-290)}${lights(290)}`, opacity: 0.85 },
      { d: `M-10 ${vy}H650`, opacity: 0.9, stroke: LINE },
    ];
  },
  /** Furrows that run to the horizon, ears in the foreground. */
  field: (random) => {
    const [vx, sun] = [random(180, 460), random(170, 470)];
    const vy = 176;
    const rows = range(45).map((i) => {
      const x = (i - 22) * 46;
      return curve([
        [vx + x * 0.05, vy],
        [vx + x * 0.5, vy + 26],
        [vx + x * 1.5 + 12, vy + 90],
        [vx + x * 3, vy + 220],
      ]);
    });
    const ears = range(15).map((i) => {
      const [x, top, lean] = [20 + i * 43 + random(-14, 14), random(96, 190), random(-26, 26)];
      const stem = (t: number): Point => [x + lean * t * t, 372 - (372 - top) * t];
      const grains = range(9).flatMap((k) => {
        const [gx, gy] = stem(0.98 - k * 0.043);
        return [-1, 1].map((s) => ring(gx + s * 5.5, gy, 3.4, 7.6, s * 0.42 + lean * 0.006));
      });
      const beard = range(5).map((k) => {
        const [bx, by] = stem(1);
        return line([
          [bx, by],
          [bx + (k - 2) * 8 + lean * 0.3, by - 34],
        ]);
      });
      return {
        stem: `${curve(range(7).map((k) => stem(k / 6)))}${beard.join("")}`,
        grains: grains.join(""),
      };
    });
    const marked = Math.floor(random(4, 11));
    const rest = ears.filter((_, i) => i !== marked);
    const one = ears[marked];
    return [
      glow(sun, vy, 58),
      { d: `M${n(sun - 46)} ${vy}a46 46 0 0 1 92 0z`, opacity: 0.34 },
      { d: box(-10, vy, 660, 200), opacity: 0.12 },
      { d: rows.join(""), opacity: 0.55, stroke: HAIR },
      { d: `M-10 ${vy}H650`, opacity: 0.8, stroke: HAIR },
      { d: rest.map((e) => e.stem).join(""), opacity: 0.85, stroke: HAIR },
      { d: rest.map((e) => e.grains).join(""), opacity: 0.88 },
      ...(one
        ? [
            { d: one.stem, opacity: 1, stroke: LINE, accent: true },
            { d: one.grains, opacity: 1, accent: true },
          ]
        : []),
    ];
  },
  /** Tracks that part at a junction. */
  rail: (random) => {
    const [vx, vy] = [random(270, 370), 96];
    const at = floor(vx, vy);
    const depth = range(40).map((i) => 0.55 * 1.1 ** i);
    const tracks = [-2, -1, 0, 1, 2].map((k) => ({
      k,
      x: (z: number) => k * 118 * Math.min(1, Math.max(0, (7 - z) / 4.6)) ** 1.6,
    }));
    const marked = Math.round(random(-1.4, 1.4));
    const rails = (x: (z: number) => number) =>
      [-26, 26].map((o) => line(depth.map((z) => at(x(z) + o, z)))).join("");
    return [
      glow(vx, vy, 26, 16),
      { d: ring(vx, vy, 16), opacity: 0.9 },
      { d: box(-10, vy, 660, 280), opacity: 0.12 },
      { d: `M-10 ${vy}H650`, opacity: 0.7, stroke: HAIR },
      ...depth
        .slice(0, 30)
        .reverse()
        .map((z) => ({
          d: tracks
            .map(({ x }) =>
              polygon([
                at(x(z) - 42, z),
                at(x(z) + 42, z),
                at(x(z) + 42, z * 1.035),
                at(x(z) - 42, z * 1.035),
              ]),
            )
            .join(""),
          opacity: Math.min(0.62, 0.2 + 0.4 / z),
        })),
      {
        d: tracks
          .filter(({ k }) => k !== marked)
          .map(({ x }) => rails(x))
          .join(""),
        opacity: 0.95,
        stroke: LINE,
      },
      {
        d: tracks
          .filter(({ k }) => k === marked)
          .map(({ x }) => rails(x))
          .join(""),
        opacity: 1,
        stroke: MARK,
        accent: true,
      },
    ];
  },
  /** A lattice mast above the hills. */
  mast: (random) => {
    const x = random(210, 430);
    const width = (t: number) => 7 + 50 * (1 - t) ** 1.7;
    const tower = (cx: number, base: number, h: number) => {
      const joint = range(15).map((i) => i / 14);
      const side = (s: number, t: number): Point => [cx + (s * width(t) * h) / 300, base - h * t];
      return [
        ...[-1, 1].map((s) => line(joint.map((t) => side(s, t)))),
        ...joint.slice(1).flatMap((t, i) => {
          const before = joint[i] ?? 0;
          return [
            line([side(-1, before), side(1, t)]),
            line([side(1, before), side(-1, t)]),
            line([side(-1, t), side(1, t)]),
          ];
        }),
        line([side(0, 1), [cx, base - h * 1.12]]),
      ].join("");
    };
    const top = 70;
    return [
      {
        d: range(22)
          .map((i) => ring(x, top - 8, 26 + i * 15))
          .join(""),
        opacity: 0.35,
        stroke: HAIR,
      },
      ...range(4).map((i) => ({
        d: `${ring(x, top - 8, 26 + i * 15)}`,
        opacity: 1 - i * 0.2,
        stroke: LINE,
        accent: true,
      })),
      { d: tower(x + (x > 320 ? -190 : 190), 300, 120), opacity: 0.55, stroke: HAIR },
      { d: tower(x + (x > 320 ? -290 : 290), 290, 70), opacity: 0.4, stroke: HAIR },
      ...contours(random, 280, 9, 11, 0.8).flatMap((d) => [
        { d: `${d}V380H-20z`, opacity: 1, ground: true },
        { d: `${d}V380H-20z`, opacity: 0.12 },
        { d, opacity: 0.6, stroke: HAIR },
      ]),
      { d: tower(x, 346, 276), opacity: 0.95, stroke: LINE },
      {
        d: [0, 26, 52]
          .map((h) => box(x - 15, top + h, 6, 18) + box(x + 9, top + h, 6, 18))
          .join(""),
        opacity: 1,
      },
      { d: ring(x, top - 32, 5), opacity: 1, accent: true },
    ];
  },
  /** Saw-tooth roofs, one bay lit. */
  factory: (random) => {
    const sun = random(150, 490);
    const marked = Math.floor(random(1, 4));
    const row = (base: number, w: number, h: number, shift: number, front: boolean) => {
      const bays = range(Math.ceil(700 / w) + 1).map((i) => shift + i * w);
      const roof = bays
        .map((x) => `L${n(x)} ${n(base)}L${n(x)} ${n(base - h)}L${n(x + w)} ${n(base)}`)
        .join("");
      const body = `M-60 380V${n(base)}${roof}V380z`;
      const slats = bays.map((x) =>
        range(9)
          .map((k) =>
            line([
              [x + (k * w) / 9, base - h * (1 - k / 9)],
              [x + (k * w) / 9, base],
            ]),
          )
          .join(""),
      );
      const windows = bays.map((x) =>
        range(front ? 3 : 0)
          .map((k) => box(x + w * (0.12 + k * 0.28), base + 24, w * 0.2, 46))
          .join(""),
      );
      return [
        { d: body, opacity: 1, ground: true },
        { d: body, opacity: front ? 0.72 : 0.3 },
        { d: slats.join(""), opacity: 0.6, stroke: HAIR, ground: front },
        { d: body, opacity: 0.8, stroke: HAIR },
        { d: windows.filter((_, i) => i !== marked).join(""), opacity: 0.85, ground: true },
        { d: windows[marked] ?? "", opacity: front ? 1 : 0, accent: true },
      ].filter((s) => s.d);
    };
    const stack = (x: number, top: number, w: number) =>
      polygon([
        [x - w, 300],
        [x - w * 0.62, top],
        [x + w * 0.62, top],
        [x + w, 300],
      ]);
    const stacks = [random(70, 150), random(200, 300), random(420, 560)];
    return [
      glow(sun, 150, 44),
      { d: ring(sun, 150, 34), opacity: 0.32 },
      { d: stacks.map((x, i) => stack(x, 46 + i * 22, 13)).join(""), opacity: 0.6 },
      ...row(196, 92, 34, random(-90, -40), false),
      ...row(262, 164, 62, random(-150, -80), true),
    ];
  },
} satisfies Record<string, Drawing>;

/** Threads crossing over and under. */
const weave: Drawing = (random) => {
  const [step, lean] = [46, random(0.32, 0.5)];
  const [mx, my] = [Math.floor(random(5, 9)), Math.floor(random(3, 6))];
  const at = (u: number, v: number): Point => [
    u * step + v * step * lean - 150,
    v * step - u * step * lean + 100,
  ];
  const strand = (a: Point, b: Point, accent: boolean) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy);
    const off = (p: Point, o: number): Point => [p[0] - (dy / l) * o, p[1] + (dx / l) * o];
    return [
      { d: polygon([off(a, -16), off(b, -16), off(b, 16), off(a, 16)]), opacity: 1, ground: true },
      {
        d: polygon([off(a, -16), off(b, -16), off(b, 16), off(a, 16)]),
        opacity: accent ? 0.42 : 0.12,
        accent,
      },
      {
        d: range(7)
          .map((k) => line([off(a, -16 + k * 5.33), off(b, -16 + k * 5.33)]))
          .join(""),
        opacity: accent ? 1 : 0.62,
        stroke: HAIR,
        accent,
      },
    ];
  };
  const cells = range(21).flatMap((u) => range(18).map((v) => [u - 1, v - 3] as const));
  const seen = cells.filter(([u, v]) => {
    const [x, y] = at(u, v);
    return x > -50 && x < 690 && y > -50 && y < 410;
  });
  const across = ([u, v]: readonly [number, number]) =>
    strand(at(u - 0.5, v), at(u + 0.5, v), v === my);
  const down = ([u, v]: readonly [number, number]) =>
    strand(at(u, v - 0.5), at(u, v + 0.5), u === mx);
  // The strand on top is drawn after the one it crosses.
  return seen.flatMap((c) =>
    (c[0] + c[1]) % 2 ? [...across(c), ...down(c)] : [...down(c), ...across(c)],
  );
};
/** Seeds of a flower head, by the golden angle. */
const spiral: Drawing = (random) => {
  const [x, y, turn] = [random(230, 410), random(150, 210), random(0, 6)];
  const seeds = range(560).map((i) => {
    const r = 15.5 * Math.sqrt(i + 0.5);
    return { i, at: polar(x, y, r, turn + i * 2.39996), size: 1.6 + r * 0.0165 };
  });
  const inView = (arm: number) =>
    seeds.filter(
      ({ i, at: [sx, sy] }) => i % 21 === arm && sx > 0 && sx < 640 && sy > 20 && sy < 340,
    ).length;
  const arm = range(21).reduce((best, k) => (inView(k) > inView(best) ? k : best), 0);
  const marked = seeds.filter((s) => s.i % 21 === arm && s.i > 20);
  const veins = range(34).map((k) =>
    curve(seeds.filter((s) => s.i % 34 === k && s.i > 30).map((s) => s.at)),
  );
  return [
    { d: veins.filter(Boolean).join(""), opacity: 0.35, stroke: HAIR },
    {
      d: seeds
        .filter((s) => s.i % 21 !== arm || s.i <= 20)
        .map((s) => ring(...s.at, s.size))
        .join(""),
      opacity: 0.75,
    },
    { d: curve(marked.map((s) => s.at)), opacity: 1, stroke: LINE, accent: true },
    { d: marked.map((s) => ring(...s.at, s.size * 1.3)).join(""), opacity: 1, accent: true },
  ];
};
/** One beam, bent and parted by a prism. */
const prism: Drawing = (random) => {
  const [x, y, size] = [random(270, 350), 192, 128];
  const p = range(3).map((k) => polar(x, y, size, -Math.PI / 2 + (k * TURN) / 3));
  const [top, right, left] = [p[0] ?? [0, 0], p[1] ?? [0, 0], p[2] ?? [0, 0]] as [
    Point,
    Point,
    Point,
  ];
  const mix = (a: Point, b: Point, t: number): Point => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const enter = mix(top, left, random(0.48, 0.6));
  const marked = Math.floor(random(8, 24));
  const rays = range(34).map((i) => {
    const out = mix(top, right, 0.36 + i * 0.0085);
    return line([enter, out, [660, out[1] + (i - 9) * 11.5]]);
  });
  return [
    {
      d: range(36)
        .map((i) => `M-10 ${n(-20 + i * 11)}H650`)
        .join(""),
      opacity: 0.22,
      stroke: HAIR,
    },
    { d: polygon([top, right, left]), opacity: 1, ground: true },
    { d: polygon([top, right, left]), opacity: 0.16 },
    { d: rays.filter((_, i) => i !== marked).join(""), opacity: 0.75, stroke: HAIR },
    { d: line([[-10, enter[1] + 74], enter]), opacity: 1, stroke: MARK },
    { d: rays[marked] ?? "", opacity: 1, stroke: MARK, accent: true },
    {
      d: `${polygon([top, right, left])}${polygon(p.map((q) => mix(q, [x, y], 0.07)))}`,
      opacity: 0.95,
      stroke: LINE,
    },
  ];
};
/** Layers of ground, folded and cut by a fault. */
const strata: Drawing = (random) => {
  const [cut, drop, bend] = [random(230, 410), random(38, 62), random(0, 6)];
  const top = (x: number, i: number) => 56 + i * 31 + 24 * Math.sin(x / 105 + bend + i * 0.06);
  const marked = Math.floor(random(3, 6));
  const edge = (y: number) => cut + (180 - y) * 0.34;
  const side = (i: number, right: boolean): Point[] =>
    range(12).map((k) => {
      const near = edge(top(cut, i) + (right ? drop : 0));
      const x = right ? near + ((660 - near) * k) / 11 : -20 + ((near + 20) * k) / 11;
      return [x, top(x, i) + (right ? drop : 0)];
    });
  return range(11).flatMap((i) =>
    [false, true].flatMap((right) => {
      const [a, b] = [side(i, right), side(i + 1, right)];
      const accent = i === marked;
      const hatch = a.flatMap((p, k) => {
        const q = b[k];
        const [p2, q2] = [a[k + 1], b[k + 1]];
        return q && p2 && q2 && i % 3 === 1
          ? range(5).map((m) => {
              const t = m / 5;
              return line([
                [p[0] + (p2[0] - p[0]) * t, p[1] + (p2[1] - p[1]) * t],
                [q[0] + (q2[0] - q[0]) * t - 9, q[1] + (q2[1] - q[1]) * t],
              ]);
            })
          : [];
      });
      const fine = range(i % 3 === 2 ? 5 : 0).map((m) =>
        line(a.map(([x, y], k) => [x, y + (((b[k]?.[1] ?? y) - y) * (m + 1)) / 6])),
      );
      return [
        {
          d: polygon([...a, ...[...b].reverse()]),
          opacity: accent ? 0.85 : 0.14 + ((i * 5) % 7) * 0.07,
          accent,
        },
        { d: `${line(a)}${hatch.join("")}${fine.join("")}`, opacity: 0.7, stroke: HAIR },
      ];
    }),
  );
};

/** Pylons and their lines, across a plain. */
const pylons: Drawing = (random) => {
  const sun = random(420, 540);
  const left = random(20, 70);
  const posts = range(7).map((i) => {
    const k = 0.66 ** i;
    return { k, x: 560 - (560 - left) * k + (1 - k) * 0, base: 232 + 116 * k };
  });
  const arms = [0.98, 0.82, 0.66];
  const tip = (p: { k: number; x: number; base: number }, a: number, s: number): Point => [
    p.x + s * 62 * p.k * (a < 0.7 ? 1.15 : a < 0.9 ? 1 : 0.8),
    p.base - 330 * p.k * a,
  ];
  const post = (p: { k: number; x: number; base: number }) => {
    const side = (s: number, t: number): Point => [
      p.x + s * p.k * (6 + 34 * (1 - t) ** 1.8),
      p.base - 330 * p.k * t,
    ];
    const joint = [0, 0.2, 0.38, 0.52, 0.64, 0.74, 0.83, 0.91, 1];
    return [
      ...[-1, 1].map((s) => line(joint.map((t) => side(s, t)))),
      ...joint
        .slice(1)
        .flatMap((t, i) => [
          line([side(-1, joint[i] ?? 0), side(1, t)]),
          line([side(1, joint[i] ?? 0), side(-1, t)]),
        ]),
      ...arms.map((a) =>
        line([side(-1, a - 0.04), tip(p, a, -1), side(0, a), tip(p, a, 1), side(1, a - 0.04)]),
      ),
    ].join("");
  };
  const wires = arms.flatMap((a) =>
    [-1, 1].map((s) =>
      posts
        .slice(1)
        .map((q, i) => {
          const p = posts[i] ?? q;
          const [u, v] = [tip(p, a, s), tip(q, a, s)];
          return `M${n(u[0])} ${n(u[1])}Q${n((u[0] + v[0]) / 2)} ${n((u[1] + v[1]) / 2 + 46 * p.k)} ${n(v[0])} ${n(v[1])}`;
        })
        .join(""),
    ),
  );
  const marked = Math.floor(random(0, 6));
  return [
    glow(sun, 232, 44),
    { d: `M${n(sun - 34)} 232a34 34 0 0 1 68 0z`, opacity: 0.4 },
    { d: box(-10, 232, 660, 150), opacity: 0.12 },
    plain(232),
    ...posts.map((p) => ({
      d: post(p),
      opacity: 0.55 + 0.4 * p.k,
      stroke: p.k > 0.4 ? LINE : HAIR,
    })),
    { d: wires.filter((_, i) => i !== marked).join(""), opacity: 0.85, stroke: HAIR },
    { d: wires[marked] ?? "", opacity: 1, stroke: MARK, accent: true },
  ];
};
/** Section of a laid cable: armour, sheath, fibres. */
const section: Drawing = (random) => {
  const [x, y, turn] = [random(230, 410), random(168, 192), random(0, 1)];
  const wires = (count: number, r: number, size: number) =>
    range(count).map((i) => ring(...polar(x, y, r, turn + (i * TURN) / count), size));
  const fibres = [...wires(6, 17, 7), ...wires(12, 35, 7)];
  const marked = Math.floor(random(6, 18));
  return [
    { d: contours(random, -10, 28, 14, 1.1).join(""), opacity: 0.4, stroke: HAIR },
    { d: ring(x, y, 168), opacity: 1, ground: true },
    { d: ring(x, y, 168), opacity: 0.82 },
    { d: ring(x, y, 154), opacity: 1, ground: true },
    { d: wires(34, 140, 11.5).join(""), opacity: 0.5 },
    { d: wires(34, 140, 11.5).join(""), opacity: 0.9, stroke: HAIR },
    { d: wires(34, 140, 5).join(""), opacity: 0.6, stroke: HAIR },
    { d: ring(x, y, 126), opacity: 0.35 },
    {
      d: range(5)
        .map((i) => ring(x, y, 126 - i * 4))
        .join(""),
      opacity: 0.8,
      stroke: HAIR,
    },
    { d: ring(x, y, 106), opacity: 1, ground: true },
    { d: wires(22, 93, 11.5).join(""), opacity: 0.22 },
    { d: wires(22, 93, 11.5).join(""), opacity: 0.9, stroke: HAIR },
    { d: ring(x, y, 78), opacity: 0.8 },
    { d: ring(x, y, 54), opacity: 1, ground: true },
    { d: fibres.filter((_, i) => i !== marked).join(""), opacity: 0.6 },
    { d: fibres[marked] ?? "", opacity: 1, accent: true },
    { d: ring(x, y, 60), opacity: 1, stroke: LINE, accent: true },
  ];
};
/** Terraces of an open pit. */
const pit: Drawing = (random) => {
  const [x, y] = [random(280, 380), random(170, 200)];
  const [a, b, c] = [random(0, 6), random(0, 6), random(0, 6)];
  const edge = (r: number, t: number): Point => {
    const w =
      r * (1 + 0.1 * Math.sin(2 * t + a) + 0.07 * Math.sin(3 * t + b) + 0.03 * Math.sin(7 * t + c));
    return [x + w * 1.45 * Math.cos(t), y + w * 0.82 * Math.sin(t)];
  };
  const loop = (r: number) => polygon(range(90).map((k) => edge(r, (k * TURN) / 90)));
  const steps = range(12).map((i) => 282 - i * 23);
  const road = range(120).map((k) => edge(270 - k * 2, c + k * 0.115));
  return [
    ...steps.flatMap((r, i) => [
      { d: loop(r), opacity: 0.05 + i * 0.014 },
      {
        // The wall of each terrace, longer on the side away from the light.
        d: range(120)
          .map((k) => {
            const t = (k * TURN) / 120;
            return line([edge(r, t), edge(r - 5 - 7 * (1 + Math.sin(t + 0.8)) * 0.6, t)]);
          })
          .join(""),
        opacity: 0.55,
        stroke: HAIR,
      },
      { d: loop(r), opacity: 0.8, stroke: HAIR },
    ]),
    { d: line(road), opacity: 1, stroke: MARK, accent: true },
    { d: loop(20), opacity: 0.85 },
  ];
};
/** A rosette, as engraved on banknotes. */
const rosette: Drawing = (random) => {
  const [x, y] = [random(250, 390), 180];
  const lobes = Math.floor(random(9, 14));
  const wave = (r: number, depth: number, count: number, phase: number) =>
    polygon(
      range(181).map((k) => {
        const t = (k * TURN) / 180;
        return polar(x, y, r + depth * Math.sin(count * t + phase), t);
      }),
    );
  const band = (r: number, depth: number, count: number, lines: number) =>
    range(lines)
      .map((i) => wave(r, depth, count, (i * TURN) / lines))
      .join("");
  const rows = range(13).map((i) => -6 + i * 31);
  return [
    {
      d: rows
        .flatMap((h) =>
          range(3).map((k) =>
            curve(
              range(34).map((i) => [-10 + i * 20, h + 9 * Math.sin(i * 1.05 + (k * TURN) / 3)]),
            ),
          ),
        )
        .join(""),
      opacity: 0.3,
      stroke: HAIR,
    },
    { d: ring(x, y, 170), opacity: 1, ground: true },
    { d: ring(x, y, 170), opacity: 0.08 },
    { d: band(146, 20, lobes + 6, 5), opacity: 0.85, stroke: HAIR },
    { d: band(100, 24, lobes, 6), opacity: 0.8, stroke: HAIR },
    { d: band(66, 9, lobes + 6, 3), opacity: 1, stroke: HAIR, accent: true },
    { d: band(32, 20, 6, 5), opacity: 0.85, stroke: HAIR },
    { d: `${ring(x, y, 170)}${ring(x, y, 123)}${ring(x, y, 77)}`, opacity: 0.9, stroke: LINE },
    { d: ring(x, y, 8), opacity: 1, accent: true },
  ];
};
/** Chains, and one link that differs. */
const chains: Drawing = (random) => {
  const a = random(-0.34, -0.2);
  const marked = Math.floor(random(4, 7));
  const on = (u: number, v: number): Point => [
    320 + u * Math.cos(a) - v * Math.sin(a),
    180 + u * Math.sin(a) + v * Math.cos(a),
  ];
  const pill = (u: number, v: number, half: number, r: number) => {
    const at = (x: number, y: number) =>
      on(u + x, v + y)
        .map(n)
        .join(" ");
    const cap = `A${n(r)} ${n(r)} 0 0 1`;
    return `M${at(-half, -r)}L${at(half, -r)}${cap} ${at(half, r)}L${at(-half, r)}${cap} ${at(-half, -r)}z`;
  };
  return [-216, -108, 0, 108, 216].flatMap((v, row) => {
    const shift = row % 2 ? 48 : 0;
    const links = range(11)
      .map((i) => ({ u: (i - 5) * 96 + shift, accent: row === 2 && i === marked }))
      .filter(({ u }) => {
        const [x, y] = on(u, v);
        return x > -100 && x < 740 && y > -70 && y < 430;
      });
    return [
      ...links.flatMap(({ u, accent }) => [
        { d: pill(u, v, 26, 34), opacity: accent ? 0.9 : 0.5, stroke: 15, accent },
        {
          d: [41.5, 38, 30, 26.5].map((r) => pill(u, v, 26, r)).join(""),
          opacity: 0.9,
          stroke: HAIR,
          accent,
        },
      ]),
      ...links.flatMap(({ u }) => [
        { d: pill(u + 48, v, 30, 8), opacity: 1, ground: true },
        { d: pill(u + 48, v, 30, 8), opacity: 0.85 },
        {
          d: line([on(u + 20, v - 3), on(u + 76, v - 3)]),
          opacity: 0.8,
          stroke: HAIR,
          ground: true,
        },
      ]),
    ];
  });
};
/** A wall of index drawers, one left open. */
const drawers: Drawing = (random) => {
  const [w, h] = [84, 58];
  const [mx, my] = [Math.floor(random(2, 6)), Math.floor(random(2, 4))];
  const cells = range(56).map((i) => ({ x: -20 + (i % 8) * w, y: -22 + Math.floor(i / 8) * h, i }));
  const open = my * 8 + mx;
  const front = (x: number, y: number) => ({
    face: box(x + 3, y + 3, w - 6, h - 6),
    card: box(x + 19, y + 12, w - 38, 14),
    pull: `M${n(x + w / 2 - 11)} ${n(y + 38)}a11 9 0 0 0 22 0z`,
  });
  const shut = cells.filter((c) => c.i !== open);
  const [x, y] = [-20 + mx * w, -22 + my * h];
  const [ox, oy] = [x - 20, y + 30];
  const lit = front(ox, oy);
  return [
    ...shut.map((c) => ({ d: front(c.x, c.y).face, opacity: random(0.12, 0.42) })),
    { d: shut.map((c) => front(c.x, c.y).face).join(""), opacity: 0.75, stroke: HAIR },
    { d: shut.map((c) => front(c.x, c.y).card).join(""), opacity: 0.9, ground: true },
    {
      d: shut.map((c) => `M${n(c.x + 25)} ${n(c.y + 19)}h${n(random(14, 34))}`).join(""),
      opacity: 0.7,
      stroke: LINE,
    },
    { d: shut.map((c) => front(c.x, c.y).pull).join(""), opacity: 0.8 },
    { d: box(x + 3, y + 3, w - 6, h - 6), opacity: 0.95 },
    {
      d: polygon([
        [x + 3, y + 3],
        [x + w - 3, y + 3],
        [ox + w - 3, oy + 3],
        [ox + 3, oy + 3],
      ]),
      opacity: 1,
      ground: true,
    },
    {
      d: range(11)
        .map((k) => {
          const t = k / 11;
          return line([
            [x + 7 + (ox - x) * t, y + 4 + 28 * t],
            [x + w - 7 + (ox - x) * t, y + 4 + 28 * t],
          ]);
        })
        .join(""),
      opacity: 0.85,
      stroke: LINE,
    },
    {
      d: polygon([
        [x + w - 3, y + 3],
        [x + w - 3, y + h - 3],
        [ox + w - 3, oy + h - 3],
        [ox + w - 3, oy + 3],
      ]),
      opacity: 0.75,
    },
    { d: lit.face, opacity: 1, accent: true },
    { d: lit.card, opacity: 1, ground: true },
    { d: lit.pull, opacity: 1, ground: true },
  ];
};
/** A chart with its rose and one course laid across. */
const chart: Drawing = (random) => {
  const [x, y] = [random(150, 220), random(170, 210)];
  const course: Point[] = [
    [x, y],
    [x + 130, y - random(50, 80)],
    [x + 270, y - random(0, 40)],
    [x + 500, y - random(100, 130)],
  ];
  const points = (count: number, r: number, inner: number, turn = 0) =>
    range(count).map((k) => {
      const t = turn + (k * TURN) / count;
      const w = Math.PI / count;
      return {
        dark: polygon([[x, y], polar(x, y, r, t), polar(x, y, inner, t + w)]),
        all: polygon([
          polar(x, y, inner, t - w),
          polar(x, y, r, t),
          polar(x, y, inner, t + w),
          [x, y],
        ]),
      };
    });
  const [major, minor] = [points(4, 104, 26, 0), points(4, 72, 30, Math.PI / 4)];
  return [
    { d: contours(random, 20, 25, 14, 0.9).join(""), opacity: 0.3, stroke: HAIR },
    {
      d: range(32)
        .map((k) => line([[x, y], polar(x, y, 760, (k * TURN) / 32)]))
        .join(""),
      opacity: 0.4,
      stroke: HAIR,
    },
    { d: ring(x, y, 120), opacity: 1, ground: true },
    { d: `${ring(x, y, 120)}${ring(x, y, 112)}${ring(x, y, 84)}`, opacity: 0.85, stroke: HAIR },
    {
      d: range(72)
        .map((k) =>
          line([
            polar(x, y, 112, (k * TURN) / 72),
            polar(x, y, k % 6 ? 117 : 126, (k * TURN) / 72),
          ]),
        )
        .join(""),
      opacity: 0.9,
      stroke: HAIR,
    },
    ...[minor, major].flatMap((star) => [
      { d: star.map((s) => s.all).join(""), opacity: 1, ground: true },
      { d: star.map((s) => s.dark).join(""), opacity: 0.85 },
      { d: star.map((s) => s.all).join(""), opacity: 0.9, stroke: HAIR },
    ]),
    { d: line(course), opacity: 1, stroke: MARK, accent: true },
    { d: course.map(([a, b]) => ring(a, b, 7)).join(""), opacity: 1, accent: true },
  ];
};
/** Frequencies over time, with one that jumps. */
const spectrum: Drawing = (random) => {
  const [a, b, jump] = [random(0, 6), random(0, 6), random(260, 420)];
  const rows = range(36).map((i) => 4 + i * 10);
  const level = (x: number, y: number) =>
    Math.exp(-(((y - 110 - 26 * Math.sin(x / 90 + a)) / 26) ** 2)) +
    0.8 * Math.exp(-(((y - 250 - 18 * Math.sin(x / 60 + b)) / 20) ** 2));
  const bars = range(65).flatMap((i) =>
    rows.map((y) => ({ x: -4 + i * 10, y, v: level(i * 10, y) + random(-0.1, 0.22) })),
  );
  const tone = (low: number, high: number, opacity: number) => ({
    d: bars
      .filter(({ v }) => v > low && v <= high)
      .map(({ x, y }) => box(x, y, 7, 7))
      .join(""),
    opacity,
  });
  const track = (x: number) => (x < jump ? 178 : 62) + 5 * Math.sin(x / 26);
  return [
    tone(-1, 0.08, 0.1),
    tone(0.08, 0.3, 0.24),
    tone(0.3, 0.6, 0.48),
    tone(0.6, 0.85, 0.7),
    tone(0.85, 3, 0.95),
    {
      d: line(range(66).map((i) => [i * 10 - 5, track(i * 10 - 5)])),
      opacity: 1,
      stroke: MARK,
      accent: true,
    },
  ];
};

export const SECOND_DRAWINGS = {
  cables: [section],
  signal: [spectrum],
  shipping: [chart],
  minerals: [pit],
  energy: [pylons],
  money: [rosette],
  papers: [drawers],
  sanctions: [chains],
  threads: [weave, spiral, prism, strata],
} satisfies Record<string, Drawing[]>;
