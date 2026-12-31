import type { Scene } from "./cover-scenes.ts";
import {
  box,
  type CoverShape,
  HAIR,
  LINE,
  MARK,
  n,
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

/** Second scenes of the subjects that had only one. Same rules as `cover-scenes.ts`. */

const TURN = 2 * Math.PI;
const LYING: Vec = [Math.PI / 2, 0, 0];
const hair = (d: string, opacity: number, accent = false): CoverShape => ({
  d,
  opacity,
  stroke: HAIR,
  accent,
});
const pick = (random: Random, count: number) => Math.min(count - 1, Math.floor(random(0, count)));
const ruled: CoverShape[] = [
  hair(
    range(34)
      .map((i) => `M-10 ${-6 + i * 11.4}H650`)
      .join(""),
    0.2,
  ),
];
/** Points of a circle in space, around the given axis. */
const hoop = (at: Vec, r: number, axis: "y" | "z" = "y", from = 0, to = TURN, sides = 40): Vec[] =>
  range(sides + 1).map((i) => {
    const t = from + ((to - from) * i) / sides;
    const [c, s] = [r * Math.cos(t), r * Math.sin(t)];
    return axis === "y" ? [at[0] + c, at[1], at[2] + s] : [at[0] + c, at[1] + s, at[2]];
  });
const shadow = (view: Camera, x: number, z: number, r: number): CoverShape => ({
  d: patch(hoop([x, 0, z], r), view),
  opacity: 0.13,
});
/** Pieces drawn in the order given, for objects whose parts hide one another. */
const inOrder = (pieces: Piece[], view: Camera) => pieces.flatMap((piece) => solids([piece], view));
/** A flat plate in space that hides what lies behind it. */
const plate = (points: Vec[], view: Camera, opacity: number, accent = false): CoverShape[] => [
  { d: patch(points, view), opacity: 1, ground: true },
  { d: patch(points, view), opacity, accent },
  { d: patch(points, view), opacity: 0.95, stroke: LINE, accent },
];

export const SECOND_SCENES = {
  /** Storage tanks with their stairs. */
  oil: (random, behind) => {
    const view = camera([random(-3, 3), 4.6, 11], [0, 1.1, 0], 30);
    const marked = pick(random, 3);
    const tanks = [
      [-3.1, -1, 1.45, 2.1],
      [3, -1.2, 1.5, 2.3],
      [0, 0.5, 1.6, 2],
    ] as const;
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0, 5.2),
      ...tanks.flatMap(([x, z, r, h], i) => [
        ...solids([drum([x, h / 2, z], [r, r, h], { tone: 0.4, bold: true })], view),
        ...solids([cone([x, h + 0.2, z], [r * 1.02, 0.4], { accent: i === marked })], view),
        hair(
          [0.25, 0.5, 0.75]
            .map((k) => trace(hoop([x, h * k, z], r, "y", 0.1, Math.PI - 0.1), view))
            .join(""),
          0.6,
        ),
        {
          d: trace(
            range(20).map((k): Vec => {
              const t = 0.5 + (k / 19) * 1.7;
              return [x + r * 1.03 * Math.cos(t), (h * k) / 19, z + r * 1.03 * Math.sin(t)];
            }),
            view,
          ),
          opacity: 0.95,
          stroke: MARK,
        },
      ]),
    ];
  },
  /** Closed metal cases with a handle, in a row. */
  arms: (random, behind) => {
    const view = camera([random(3.2, 5), 4, 8.4], [0, 0.75, 0], 30);
    const marked = pick(random, 4);
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0, 3.9),
      ...range(4).flatMap((i) => {
        const x = -2.7 + i * 1.8;
        const accent = i === marked;
        return [
          ...solids(
            [block([x, 0.7, 0], [1.15, 1.4, 2.5], { accent, tone: 0.5, bold: true })],
            view,
          ),
          ...solids([block([x, 1.5, 0], [1.25, 0.2, 2.62], { accent, tone: 0.3 })], view),
          ...solids(
            pipe(
              [
                [x, 1.6, -0.55],
                [x, 1.88, -0.4],
                [x, 1.88, 0.4],
                [x, 1.6, 0.55],
              ],
              0.05,
              { tone: 0.9 },
            ),
            view,
          ),
          ...solids([block([x, 1.25, 1.29], [0.34, 0.5, 0.08], { tone: 0.9 })], view),
          hair(
            [0.3, 0.45]
              .map((y) =>
                trace(
                  [
                    [x - 0.42, y, 1.255],
                    [x + 0.42, y, 1.255],
                  ],
                  view,
                ),
              )
              .join(""),
            0.8,
          ),
        ];
      }),
    ];
  },
  /** An extinguisher and its hose. */
  fire: (random, behind) => {
    const view = camera([random(-2, 2), 2.7, 9.6], [0.1, 2.02, 0], 31);
    const side = random(0, 1) < 0.5 ? -1 : 1;
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0, 1.9),
      ...inOrder(
        [
          drum([0, 0.12, 0], [0.86, 0.86, 0.24], { tone: 0.95 }),
          ball([0, 2.72, 0], 0.82, { accent: true, tone: 0.45 }),
          drum([0, 1.48, 0], [0.82, 0.82, 2.5], { accent: true, tone: 0.45, bold: true }),
          drum([0, 3.6, 0], [0.24, 0.3, 0.36], { tone: 0.8 }),
          block([side * 0.42, 3.98, 0], [1.3, 0.13, 0.26], { tone: 0.6 }, [0, 0, side * 0.22]),
          block([side * 0.4, 3.74, 0], [1.1, 0.12, 0.26], { tone: 0.8 }),
          drum([-side * 0.34, 3.62, 0.18], [0.19, 0.19, 0.1], { tone: 0.2 }, LYING),
          ...pipe(
            range(15).map((k): Vec => {
              const t = (k / 14) * Math.PI;
              return [
                -side * (0.25 + 1.05 * Math.sin(t * 0.86)),
                3.62 - k * 0.17,
                0.35 + 0.35 * Math.sin(t),
              ];
            }),
            0.075,
            { tone: 0.9 },
          ),
          drum([-side * 0.78, 0.98, 0.42], [0.09, 0.2, 0.75], { tone: 0.85 }),
        ],
        view,
      ),
      {
        d: patch(
          hoop([0, 1.9, 0], 0.83, "y", 0.45, Math.PI - 0.45).concat(
            hoop([0, 1.05, 0], 0.83, "y", Math.PI - 0.45, 0.45),
          ),
          view,
        ),
        opacity: 0.9,
        ground: true,
      },
    ];
  },
  /** A sandglass: time that has been agreed. */
  truce: (random, behind) => {
    const view = camera([random(-1.6, 1.6), 3.2, 10], [0, 2, 0], 31);
    const level = random(0.45, 0.8);
    const at = (y: number) => 0.1 + 1.05 * Math.sqrt(Math.min(1, Math.abs(y - 2) / 1.55));
    const wall = (s: number) =>
      range(29).map((i): Vec => {
        const y = 0.3 + (i / 28) * 3.4;
        return [s * at(y), y, 0];
      });
    const glass = [...wall(-1), ...wall(1).reverse()];
    const sand = (from: number, to: number) => {
      const side = (s: number) =>
        range(12).map((i): Vec => {
          const y = from + ((to - from) * i) / 11;
          return [s * (at(y) - 0.07), y, 0];
        });
      return patch([...side(-1), ...side(1).reverse()], view);
    };
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0, 2.3),
      ...solids(
        [
          rod([-1.05, 0.2, -0.95], [-1.05, 3.8, -0.95], 0.08),
          rod([1.05, 0.2, -0.95], [1.05, 3.8, -0.95], 0.08),
        ],
        view,
      ),
      ...solids([drum([0, 0.13, 0], [1.65, 1.65, 0.26], { tone: 0.7, bold: true })], view),
      { d: patch(glass, view), opacity: 1, ground: true },
      { d: patch(glass, view), opacity: 0.12 },
      { d: sand(2.06, 2 + 1.7 * level), opacity: 0.9, accent: true },
      { d: sand(0.33, 1.3 - level * 0.6), opacity: 0.9, accent: true },
      {
        d: trace(
          [
            [0, 2.05, 0],
            [0, 0.8, 0],
          ],
          view,
        ),
        opacity: 1,
        stroke: LINE,
        accent: true,
      },
      { d: patch(glass, view), opacity: 0.95, stroke: LINE },
      ...solids([drum([0, 3.87, 0], [1.65, 1.65, 0.26], { tone: 0.7, bold: true })], view),
      ...solids(
        [
          rod([-1.3, 0.2, 0.75], [-1.3, 3.8, 0.75], 0.1, { tone: 0.6 }),
          rod([1.3, 0.2, 0.75], [1.3, 3.8, 0.75], 0.1, { tone: 0.6 }),
        ],
        view,
      ),
    ];
  },
  /** A closed booklet and the stamp beside it. */
  visas: (random, behind) => {
    const view = camera([random(-1.5, 1.5), 6, 7], [0, 0.35, 0], 31);
    const turn = random(-0.22, -0.08);
    const on = (u: number, v: number): Vec => [
      -1.25 + u * Math.cos(turn) + v * Math.sin(turn),
      0.4,
      0.1 - u * Math.sin(turn) + v * Math.cos(turn),
    ];
    const emblem = (r: number) =>
      trace(
        range(41).map((k) =>
          on(r * Math.cos((k * TURN) / 40), -0.35 + r * Math.sin((k * TURN) / 40)),
        ),
        view,
      );
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0.1, 3.7),
      ...solids([block([-1.25, 0.1, 0.1], [2.9, 0.16, 3.9], { tone: 0.8 }, [0, turn, 0])], view),
      ...solids(
        [block([-1.25, 0.27, 0.1], [2.95, 0.24, 3.95], { tone: 0.55, bold: true }, [0, turn, 0])],
        view,
      ),
      hair([0.78, 0.7, 0.4, 0.34].map(emblem).join(""), 0.95),
      hair(
        range(24)
          .map((k) => {
            const t = (k * TURN) / 24;
            return trace(
              [
                on(0.4 * Math.cos(t), -0.35 + 0.4 * Math.sin(t)),
                on(0.7 * Math.cos(t), -0.35 + 0.7 * Math.sin(t)),
              ],
              view,
            );
          })
          .join(""),
        0.8,
      ),
      {
        d: [1.15, 1.35].map((v) => trace([on(-0.7, v), on(0.7, v)], view)).join(""),
        opacity: 0.8,
        stroke: LINE,
      },
      ...inOrder(
        [
          block([2, 0.16, 0.5], [1.7, 0.32, 1.25], { accent: true, tone: 0.6, bold: true }),
          block([2, 0.45, 0.5], [1.45, 0.26, 1.05], { tone: 0.5 }),
          drum([2, 1.05, 0.5], [0.2, 0.36, 0.95], { tone: 0.6 }),
          ball([2, 1.78, 0.5], 0.46, { tone: 0.5, bold: true }),
        ],
        view,
      ),
    ];
  },
  /** A filing cabinet with one drawer left open. */
  leak: (random, behind) => {
    const view = camera([random(4.2, 5.6), 4.3, 9], [0.1, 1.75, 0.3], 30);
    const marked = 1 + pick(random, 2);
    const handle = (x: number, y: number, z: number) =>
      block([x, y, z], [0.5, 0.1, 0.1], { tone: 1 });
    return [
      ...(behind ?? ruled),
      shadow(view, 0, 0.3, 3.4),
      ...[-1.55, 1.55].flatMap((x, column) => [
        ...solids([block([x, 1.85, -0.4], [2.5, 3.7, 2], { tone: 0.45, bold: true })], view),
        ...range(4).flatMap((i) => {
          const y = 0.5 + i * 0.9;
          if (column === 0 && i === marked) return [];
          return inOrder(
            [block([x, y, 0.64], [2.3, 0.78, 0.08], { tone: 0.3 }), handle(x, y + 0.12, 0.72)],
            view,
          );
        }),
      ]),
      ...((y: number) =>
        inOrder(
          [
            block([-1.55, y - 0.12, 1.4], [2.2, 0.56, 1.6], { tone: 0.8 }),
            ...range(6).map((k) =>
              block(
                [-1.55 + (k % 2) * 0.12, y + 0.2 + (k % 3) * 0.06, 0.85 + k * 0.22],
                [1.9, 0.6, 0.03],
                { tone: 0.1 },
              ),
            ),
            block([-1.55, y, 2.24], [2.3, 0.78, 0.1], { accent: true, tone: 0.5, bold: true }),
            handle(-1.55, y + 0.12, 2.34),
          ],
          view,
        ))(0.5 + marked * 0.9),
    ];
  },
  /** A sphere half solid and half made of points. */
  synthetic: (random, behind) => {
    const [x, y, r] = [random(290, 350), 180, 136];
    const tilt = random(0.25, 0.45);
    const at = (lat: number, lon: number): [number, number, number] => {
      const [a, b, c] = [
        Math.cos(lat) * Math.sin(lon),
        Math.sin(lat),
        Math.cos(lat) * Math.cos(lon),
      ];
      return [
        x + r * a,
        y - r * (b * Math.cos(tilt) - c * Math.sin(tilt)),
        b * Math.sin(tilt) + c * Math.cos(tilt),
      ];
    };
    const dots = range(23).flatMap((i) => {
      const lat = -Math.PI / 2 + ((i + 0.5) * Math.PI) / 23;
      const count = Math.max(4, Math.round(44 * Math.cos(lat)));
      return (
        range(count)
          .map((k) => at(lat, (k * TURN) / count))
          .filter(([px, , depth]) => depth > 0 && px > x + 6)
          // Points drift away from the solid half.
          .map(([px, py, depth]) => {
            const away = ((px - x) / r) ** 3 * random(0, 60);
            return ring(px + away, py + (py - y) * 0.004 * away, 1.6 + 2.6 * depth);
          })
      );
    });
    const parallel = (i: number) => {
      const lat = -Math.PI / 2 + ((i + 1) * Math.PI) / 16;
      const seen = range(61)
        .map((k) => at(lat, -Math.PI + (k * Math.PI) / 60))
        .filter(([px, , depth]) => depth >= 0 && px <= x + 2);
      return seen.length > 1 ? `M${seen.map(([px, py]) => `${n(px)} ${n(py)}`).join("L")}` : "";
    };
    const half = `M${n(x)} ${n(y - r)}A${r} ${r} 0 0 0 ${n(x)} ${n(y + r)}z`;
    return [
      ...(behind ?? ruled),
      { d: ring(x, y, r), opacity: 1, ground: true },
      { d: half, opacity: 0.5 },
      ...range(4).map((k) => ({
        d: `M${n(x)} ${n(y - r)}A${r} ${r} 0 0 0 ${n(x)} ${n(y + r)}A${n(r * (1.06 + k * 0.16))} ${n(r * (1.02 + k * 0.05))} 0 0 1 ${n(x)} ${n(y - r)}z`,
        opacity: 0.14,
      })),
      hair(range(15).map(parallel).join(""), 0.9),
      { d: dots.join(""), opacity: 0.9 },
      { d: half, opacity: 0.95, stroke: LINE },
      { d: `M${n(x)} 14V346`, opacity: 1, stroke: MARK, accent: true },
      { d: ring(x, 14, 7) + ring(x, 346, 7), opacity: 1, accent: true },
    ];
  },
  /** The same page standing in line, one after the other. */
  clones: (random, behind) => {
    const view = camera([random(5.4, 6.6), 3.5, 8.6], [0.2, 1.25, -0.4], 31);
    const marked = 2 + pick(random, 3);
    return [
      ...(behind ?? ruled),
      shadow(view, 0, -0.4, 4.4),
      ...range(7).flatMap((i): CoverShape[] => {
        const z = -3.9 + i * 1.12;
        const x = -1.5 + i * 0.28;
        const accent = i === marked;
        const on = (u: number, v: number): Vec => [x + u, v, z + 0.07];
        const area = (u: number, v: number, w: number, h: number) =>
          patch([on(u, v), on(u + w, v), on(u + w, v + h), on(u, v + h)], view);
        return [
          ...solids(
            [block([x, 1.35, z], [3.5, 2.5, 0.12], { accent, tone: 0.2, bold: true })],
            view,
          ),
          { d: area(-1.75, 2.28, 3.5, 0.32), opacity: 0.7, accent },
          { d: area(-1.5, 1.05, 1.35, 0.95), opacity: 0.6, ground: accent },
          hair(
            range(6)
              .map((k) =>
                trace([on(0.1, 1.9 - k * 0.17), on(k === 5 ? 0.9 : 1.5, 1.9 - k * 0.17)], view),
              )
              .join("") +
              range(3)
                .map((k) => trace([on(-1.5, 0.8 - k * 0.17), on(1.5, 0.8 - k * 0.17)], view))
                .join(""),
            0.8,
          ),
        ];
      }),
    ];
  },
  /** A telephone and the messages that leave it, all blank. */
  social: (random, behind) => {
    const marked = pick(random, 4);
    const tilt = random(-0.1, 0.06);
    const [cx, cy] = [230, 184];
    const at = (u: number, v: number): [number, number] => [
      cx + u * Math.cos(tilt) - v * Math.sin(tilt),
      cy + u * Math.sin(tilt) + v * Math.cos(tilt),
    ];
    const sheet = (w: number, h: number, r: number) =>
      polygon(
        [
          [w - r, h - r, 0],
          [r - w, h - r, 1],
          [r - w, r - h, 2],
          [w - r, r - h, 3],
        ].flatMap(([u = 0, v = 0, q = 0]) =>
          range(7).map((k) => {
            const t = ((q + k / 6) * Math.PI) / 2;
            return at(u + r * Math.cos(t), v + r * Math.sin(t));
          }),
        ),
      );
    const bubble = (x: number, y: number, w: number, h: number) =>
      `M${n(x + 16)} ${n(y)}h${n(w - 32)}a16 16 0 0 1 16 16v${n(h - 32)}a16 16 0 0 1 -16 16h${n(44 - w)}l-24 16l4 -18a16 16 0 0 1 -8 -14v${n(32 - h)}a16 16 0 0 1 16 -16z`;
    const notes = [
      [306, 34, 190, 62],
      [352, 116, 226, 70],
      [318, 206, 160, 56],
      [372, 282, 196, 58],
    ] as const;
    return [
      ...(behind ?? ruled),
      { d: sheet(88, 154, 24), opacity: 1, ground: true },
      { d: sheet(88, 154, 24), opacity: 0.75 },
      { d: sheet(77, 134, 10), opacity: 1, ground: true },
      { d: sheet(77, 134, 10), opacity: 0.16 },
      hair(
        range(9)
          .map((i) => {
            const v = -112 + i * 27;
            const [a, b] = i % 3 === 1 ? [-20, 62] : [-62, 30];
            return `M${at(a, v).map(n).join(" ")}L${at(b, v).map(n).join(" ")}M${at(a, v + 9)
              .map(n)
              .join(" ")}L${at(b - 18, v + 9)
              .map(n)
              .join(" ")}`;
          })
          .join(""),
        0.9,
      ),
      ...notes.flatMap(([x, y, w, h], i): CoverShape[] => {
        const accent = i === marked;
        const d = bubble(x + random(-10, 10), y, w, h);
        return [
          { d, opacity: 1, ground: true },
          { d, opacity: accent ? 0.85 : 0.32, accent },
          { d, opacity: 0.95, stroke: LINE, accent },
        ];
      }),
    ];
  },
  /** Microphones on a table, waiting. */
  press: (random, behind) => {
    const view = camera([random(-2, 2), 2.7, 9], [0, 2.05, 0], 38);
    const marked = pick(random, 5);
    const stands = [
      [-2.5, -0.5, -1.35, 2.35],
      [2.5, -0.5, 1.4, 2.4],
      [0, -0.9, 0, 3.05],
      [-1.3, 0.5, -0.72, 1.95],
      [1.35, 0.5, 0.75, 2],
    ] as const;
    return [
      ...(behind ?? ruled),
      {
        d: patch(
          [
            [-9, 0, -2],
            [9, 0, -2],
            [9, 0, 4],
            [-9, 0, 4],
          ],
          view,
        ),
        opacity: 1,
        ground: true,
      },
      {
        d: patch(
          [
            [-9, 0, -2],
            [9, 0, -2],
            [9, 0, 4],
            [-9, 0, 4],
          ],
          view,
        ),
        opacity: 0.16,
      },
      ...stands.flatMap(([x, z, to, h], i) => {
        const accent = i === marked;
        const foot: Vec = [x, 0.1, z];
        const neck: Vec = [to, h, z + 0.4];
        // The head goes on along the stem.
        const on = (k: number): Vec => [
          foot[0] + (neck[0] - foot[0]) * k,
          foot[1] + (neck[1] - foot[1]) * k,
          foot[2] + (neck[2] - foot[2]) * k,
        ];
        const end = on(1 + 0.75 / h);
        return [
          shadow(view, x, z, 0.8),
          ...inOrder(
            [
              drum([x, 0.08, z], [0.56, 0.62, 0.16], { tone: 0.8 }),
              rod(foot, neck, 0.055, { tone: 0.9 }),
              rod(neck, end, 0.25, { accent, tone: 0.6 }, 20),
              ball(end, 0.38, { accent, tone: 0.35, bold: true }),
            ],
            view,
          ),
        ];
      }),
    ];
  },
  /** Barriers in a line, one pulled out of it. */
  protest: (random, behind) => {
    const view = camera([random(-5.4, -4), 3.3, 8.6], [0, 0.85, 0], 31);
    const marked = 1 + pick(random, 2);
    return [
      ...(behind ?? ruled),
      {
        d: patch(
          [
            [-14, 0, -5],
            [14, 0, -5],
            [14, 0, 5],
            [-14, 0, 5],
          ],
          view,
        ),
        opacity: 0.12,
      },
      ...range(4).flatMap((i) => {
        const accent = i === marked;
        const x = 4.05 - i * 2.7;
        const turn = accent ? 0.5 : 0;
        const at = (u: number, y: number, w = 0): Vec => [
          x + u * Math.cos(turn) + w * Math.sin(turn),
          y,
          (accent ? 0.75 : 0) - u * Math.sin(turn) + w * Math.cos(turn),
        ];
        const bar = (a: Vec, b: Vec, r: number) => rod(a, b, r, { accent, tone: 0.6 }, 10);
        return [
          {
            d: range(9)
              .map((k) => trace([at(-0.96 + k * 0.24, 0.4), at(-0.96 + k * 0.24, 1.75)], view))
              .join(""),
            opacity: 0.95,
            stroke: LINE,
            accent,
          },
          ...inOrder(
            [
              bar(at(-0.8, 0.06, -0.5), at(-0.8, 0.06, 0.5), 0.06),
              bar(at(0.8, 0.06, -0.5), at(0.8, 0.06, 0.5), 0.06),
              bar(at(-1.2, 0.4), at(1.2, 0.4), 0.05),
              bar(at(-1.2, 0.1), at(-1.2, 1.75), 0.06),
              bar(at(1.2, 0.1), at(1.2, 1.75), 0.06),
              bar(at(-1.2, 1.75), at(1.2, 1.75), 0.065),
            ],
            view,
          ),
        ];
      }),
    ];
  },
  /** The round door of a vault, closed. */
  banks: (random, behind) => {
    const [x, y] = [random(290, 350), 180];
    const turn = random(0, 1);
    const on = (r: number, t: number): [number, number] => [
      x + r * Math.cos(t),
      y + r * Math.sin(t),
    ];
    const bolts = (count: number, r: number, size: number) =>
      range(count)
        .map((i) => ring(...on(r, (i * TURN) / count), size))
        .join("");
    const spokes = range(5).map((i) => turn + (i * TURN) / 5);
    return [
      ...(behind ?? ruled),
      { d: ring(x, y, 172), opacity: 1, ground: true },
      { d: ring(x, y, 172), opacity: 0.55 },
      { d: bolts(24, 158, 6), opacity: 1, ground: true },
      { d: bolts(24, 158, 6), opacity: 0.95, stroke: HAIR },
      { d: ring(x, y, 143), opacity: 1, ground: true },
      { d: ring(x, y, 143), opacity: 0.25 },
      {
        d: `M${n(x)} ${n(y - 143)}A143 143 0 0 1 ${n(x)} ${n(y + 143)}A190 190 0 0 0 ${n(x)} ${n(y - 143)}z`,
        opacity: 0.22,
      },
      hair(
        range(9)
          .map((i) => ring(x, y, 138 - i * 4))
          .join(""),
        0.6,
      ),
      { d: ring(x, y, 143) + ring(x, y, 172), opacity: 0.95, stroke: LINE },
      { d: bolts(8, 88, 9), opacity: 0.75 },
      {
        d: spokes
          .map((t) => `M${on(18, t).map(n).join(" ")}L${on(84, t).map(n).join(" ")}`)
          .join(""),
        opacity: 1,
        stroke: 9,
        accent: true,
      },
      { d: ring(x, y, 62), opacity: 1, stroke: 8, accent: true },
      { d: spokes.map((t) => ring(...on(86, t), 9)).join(""), opacity: 1, accent: true },
      { d: ring(x, y, 24), opacity: 1 },
      { d: ring(x, y, 11), opacity: 1, ground: true },
    ];
  },
  /** Many letterboxes at one address. */
  shells: (random, behind) => {
    const [columns, rows, w, h] = [7, 4, 74, 66];
    const [left, top] = [320 - (columns * w) / 2, 180 - (rows * h) / 2];
    const marked = columns * (1 + pick(random, 2)) + 2 + pick(random, 3);
    const boxes = range(columns * rows).map((i) => ({
      x: left + (i % columns) * w,
      y: top + Math.floor(i / columns) * h,
      accent: i === marked,
    }));
    const face = ({ x, y }: { x: number; y: number }) => box(x + 5, y + 5, w - 10, h - 10);
    const plain = boxes.filter((b) => !b.accent);
    const one = boxes.filter((b) => b.accent);
    return [
      ...(behind ?? ruled),
      { d: box(left - 10, top - 10, columns * w + 20, rows * h + 20), opacity: 1, ground: true },
      { d: box(left - 10, top - 10, columns * w + 20, rows * h + 20), opacity: 0.6 },
      { d: boxes.map(face).join(""), opacity: 1, ground: true },
      { d: plain.map(face).join(""), opacity: 0.26 },
      { d: one.map(face).join(""), opacity: 0.85, accent: true },
      hair(
        plain
          .map(({ x, y }) =>
            range(6)
              .map((k) => `M${n(x + 9)} ${n(y + 38 + k * 3.4)}h${w - 18}`)
              .join(""),
          )
          .join(""),
        0.45,
      ),
      { d: plain.map(({ x, y }) => box(x + 14, y + 15, w - 28, 7)).join(""), opacity: 0.95 },
      {
        d: one.map(({ x, y }) => box(x + 14, y + 15, w - 28, 7)).join(""),
        opacity: 1,
        ground: true,
      },
      { d: boxes.map(({ x, y }) => ring(x + w / 2, y + 33, 3)).join(""), opacity: 0.95 },
      // Letters that nobody has collected.
      ...one.flatMap(({ x, y }): CoverShape[] => {
        const d = polygon([
          [x + 20, y + 20],
          [x + 18, y - 22],
          [x + 52, y - 26],
          [x + 54, y + 20],
        ]);
        return [
          { d, opacity: 1, ground: true },
          { d, opacity: 0.95, stroke: LINE },
          hair(
            `M${n(x + 18)} ${n(y - 22)}L${n(x + 37)} ${n(y - 6)}L${n(x + 52)} ${n(y - 26)}`,
            0.95,
          ),
        ];
      }),
      { d: boxes.map(face).join(""), opacity: 0.9, stroke: HAIR },
    ];
  },
  /** Flasks on a bench. */
  molecule: (random, behind) => {
    const view = camera([random(-1.8, 1.8), 3, 9.4], [0, 1.45, 0], 29);
    const marked = pick(random, 3);
    const flask = (x: number, z: number, r: number, h: number, accent: boolean) => {
      const fill = random(0.35, 0.6);
      const at = (k: number) => r - (r - 0.27) * k;
      return [
        shadow(view, x, z, r * 1.2),
        ...inOrder(
          [
            drum(
              [x, (h * fill) / 2, z],
              [at(fill), r, h * fill],
              { accent, tone: 0.7 },
              undefined,
              32,
            ),
            drum(
              [x, h * (fill + (1 - fill) / 2), z],
              [0.27, at(fill), h * (1 - fill)],
              { tone: 0, bold: true },
              undefined,
              32,
            ),
            drum([x, h + 0.4, z], [0.27, 0.27, 0.8], { tone: 0 }),
            drum([x, h + 0.84, z], [0.36, 0.36, 0.1], { tone: 0.5 }),
          ],
          view,
        ),
        hair(
          [0.2, 0.32, 0.44, 0.56, 0.68]
            .map((k) => trace(hoop([x, h * k, z], at(k) * 1.01, "y", 1.1, 1.75, 8), view))
            .join(""),
          0.95,
        ),
      ];
    };
    return [
      ...(behind ?? ruled),
      {
        d: patch(
          [
            [-9, 0, -2.2],
            [9, 0, -2.2],
            [9, 0, 4],
            [-9, 0, 4],
          ],
          view,
        ),
        opacity: 0.15,
      },
      ...flask(-2.35, -0.5, 1.05, 1.9, marked === 0),
      ...flask(2.4, -0.5, 1.1, 1.7, marked === 1),
      ...flask(0, 0.3, 1.35, 2.35, marked === 2),
    ];
  },
  /** A dam between two levels of water. */
  water: (random, behind) => {
    const view = camera([random(-2.5, 2.5), 4.6, 10.4], [0, 1.1, 0], 31);
    const marked = 2 + pick(random, 3);
    // The wall is an arc that leans against the water.
    const at = (t: number, y: number, out = 0): Vec => {
      const r = 7 + out - y * 0.16;
      return [r * Math.sin(t), y, 5.2 - r * Math.cos(t)];
    };
    const span = (from: number, to: number, y: number, out = 0) =>
      range(13).map((k) => at(from + ((to - from) * k) / 12, y, out));
    const wall = [...span(-0.82, 0.82, 3), ...span(0.82, -0.82, 0)];
    const gates = range(7).map((i) => -0.62 + i * 0.207);
    return [
      ...(behind ?? ruled),
      {
        d: patch([...span(-0.82, 0.82, 2.8, 0.3), [16, 2.8, -14], [-16, 2.8, -14]], view),
        opacity: 0.3,
      },
      ...plate(wall, view, 0.35),
      hair(
        range(8)
          .map((i) => trace(span(-0.82, 0.82, 0.36 * (i + 1)), view))
          .join("") +
          range(17)
            .map((i) => trace([at(-0.8 + i * 0.1, 0), at(-0.8 + i * 0.1, 3)], view))
            .join(""),
        0.5,
      ),
      ...gates.flatMap((t, i): CoverShape[] => {
        const accent = i === marked;
        const d = patch(
          [at(t - 0.055, 1.75), at(t + 0.055, 1.75), at(t + 0.055, 2.6), at(t - 0.055, 2.6)],
          view,
        );
        return [
          { d, opacity: 1, ground: true },
          { d, opacity: 0.85, accent },
          { d, opacity: 0.95, stroke: LINE, accent },
        ];
      }),
      ...plate([...span(-0.84, 0.84, 3.12, 0.35), ...span(0.84, -0.84, 3.12, -0.25)], view, 0.6),
      {
        d: patch([...span(-0.82, 0.82, 0), [9, 0, 8], [-9, 0, 8]], view),
        opacity: 1,
        ground: true,
      },
      { d: patch([...span(-0.82, 0.82, 0), [9, 0, 8], [-9, 0, 8]], view), opacity: 0.2 },
      hair(
        range(9)
          .map((i) => trace(span(-0.8 + i * 0.03, 0.8 - i * 0.03, 0, -0.5 - i * 0.42), view))
          .join(""),
        0.7,
      ),
    ];
  },
  /** A charging post, its cable and its plug. */
  cells: (random, behind) => {
    const view = camera([random(2.4, 3.8), 2.9, 9.2], [0.35, 1.85, 0], 32);
    const drop = random(0.25, 0.6);
    const cable = range(19).map((k): Vec => {
      const t = k / 18;
      return [
        -0.35 + 3.1 * t,
        2.35 - 5.6 * (1 - drop * 0.3) * t * (1 - t) - 0.25 * t,
        0.85 + 0.35 * Math.sin(t * Math.PI),
      ];
    });
    return [
      ...(behind ?? ruled),
      shadow(view, 0.2, 0.1, 2.9),
      ...inOrder(
        [
          block([-1.25, 0.1, 0], [2.3, 0.2, 1.6], { tone: 0.85 }),
          block([-1.25, 1.95, 0], [1.75, 3.5, 1.1], { tone: 0.35, bold: true }),
          block([-1.25, 3.78, 0], [1.9, 0.18, 1.25], { tone: 0.7 }),
          block([-1.25, 2.95, 0.57], [1.2, 0.75, 0.05], { tone: 0.9 }),
          drum([-0.55, 2.3, 0.65], [0.26, 0.26, 0.24], { tone: 0.8 }, LYING),
          ...pipe(cable, 0.085, { tone: 0.95 }),
          rod([2.75, 2.1, 0.85], [2.95, 2.75, 0.85], 0.17, { accent: true, tone: 0.6 }),
          rod(
            [2.7, 2.95, 0.85],
            [3.35, 2.8, 0.85],
            0.32,
            { accent: true, tone: 0.5, bold: true },
            20,
          ),
          rod([3.35, 2.8, 0.85], [3.75, 2.71, 0.85], 0.22, { tone: 0.5 }, 20),
        ],
        view,
      ),
      // Four cells and their charge, without a figure.
      {
        d: range(4)
          .map((i) => {
            const u = -1.72 + i * 0.25;
            return patch(
              [
                [u, 2.72, 0.6],
                [u + 0.17, 2.72, 0.6],
                [u + 0.17, 3.18, 0.6],
                [u, 3.18, 0.6],
              ],
              view,
            );
          })
          .join(""),
        opacity: 1,
        ground: true,
      },
    ];
  },
} satisfies Record<string, Scene>;
