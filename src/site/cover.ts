import type { LocalizedText } from "../model/index.ts";

/**
 * Article covers, drawn at build time. The Italian title picks a subject, the
 * subject has one drawing, and the article ID varies its composition. Same
 * article, same cover; no image service, no stored file, nothing to approve.
 *
 * A cover is decorative: no words, no real places, no flags or people, and
 * nothing that reads as data, blame or damage. Colours come from the tokens.
 */

export const COVER_SIZE = { width: 640, height: 360 } as const;
export const COVER_GROUNDS = ["blue", "brass", "green", "ink", "violet", "rose"] as const;
export type CoverGround = (typeof COVER_GROUNDS)[number];

/** One path: filled unless `stroke` gives a width; `accent` uses the second tone. */
export type CoverShape = { d: string; opacity: number; stroke?: number; accent?: boolean };
export type Cover = { subject: CoverSubject; ground: CoverGround; shapes: CoverShape[] };

type Random = (min: number, max: number) => number;

const n = (value: number) => Math.round(value * 10) / 10;
const range = (length: number) => Array.from({ length }, (_, i) => i);

const disc = (cx: number, cy: number, r: number) =>
  `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;

const box = (x: number, y: number, w: number, h: number, radius: number) => {
  const r = Math.min(radius, w / 2, h / 2);
  const corner = (dx: number, dy: number) => `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`;
  return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}${corner(r, r)}v${n(h - 2 * r)}${corner(-r, r)}h${n(2 * r - w)}${corner(-r, -r)}v${n(2 * r - h)}${corner(r, -r)}z`;
};

const polygon = (points: [number, number][]) =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}z`;

const around = (cx: number, cy: number, r: number, sides: number, turn = 0): [number, number][] =>
  range(sides).map((i) => {
    const angle = turn + (i * 2 * Math.PI) / sides;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  });

/** Smooth line across the whole width; closed to the bottom edge when `fill`. */
const wave = (y: number, swing: number, random: Random, fill = false) => {
  const h = range(4).map(() => y + random(-swing, swing));
  const line = `M-20 ${n(h[0] ?? y)}C120 ${n(h[1] ?? y)} 200 ${n(h[2] ?? y)} 320 ${n(y)}S540 ${n(h[3] ?? y)} 660 ${n(h[0] ?? y)}`;
  return fill ? `${line}V380H-20z` : line;
};

const DRAWINGS = {
  /** Lines laid on a sea floor. */
  cables: (random) => [
    ...range(3).map((i) => ({
      d: wave(190 + i * 58, 26, random, true),
      opacity: 0.14 + i * 0.1,
    })),
    ...range(3).map((i) => ({
      d: wave(120 + i * 66, 60, random),
      opacity: 0.85 - i * 0.2,
      stroke: 9 - i * 2.5,
      accent: i === 0,
    })),
  ],
  /** Hulls on a horizon. */
  shipping: (random) => {
    const x = random(60, 190);
    const hull = (left: number, y: number, w: number): string =>
      `M${n(left)} ${n(y)}h${n(w)}l${n(-w * 0.12)} ${n(w * 0.16)}h${n(-w * 0.74)}z`;
    return [
      { d: disc(random(420, 540), random(90, 130), 58), opacity: 0.5, accent: true },
      { d: hull(x + 250, 178, 170), opacity: 0.34 },
      { d: hull(x, 200, 300), opacity: 0.72 },
      { d: box(x + 36, 150, 54, 50, 10), opacity: 0.55 },
      { d: wave(238, 12, random, true), opacity: 0.34 },
      { d: wave(292, 16, random, true), opacity: 0.4 },
    ];
  },
  /** Orbits and the bodies on them. */
  orbit: (random) => {
    const [x, y] = [random(210, 430), 410];
    return [
      { d: disc(x, y, 150), opacity: 0.5 },
      ...range(4).map((i) => ({ d: disc(x, y, 205 + i * 52), opacity: 0.6 - i * 0.1, stroke: 3 })),
      ...range(4).map((i) => {
        const angle = -random(0.22, 0.78) * Math.PI;
        const r = 205 + i * 52;
        return {
          d: disc(x + r * Math.cos(angle), y + r * Math.sin(angle), 17 - i * 2),
          opacity: 0.95,
          accent: i % 2 === 0,
        };
      }),
    ];
  },
  /** Rings that fade before they meet. */
  signal: (random) => {
    const [a, b] = [random(130, 230), random(420, 520)];
    return [
      ...range(6).map((i) => ({
        d: disc(a, 190, 26 + i * 38),
        opacity: 0.8 - i * 0.11,
        stroke: i ? 7 : 20,
      })),
      ...range(4).map((i) => ({
        d: disc(b, 150, 20 + i * 34),
        opacity: 0.7 - i * 0.14,
        stroke: i ? 5 : 16,
        accent: true,
      })),
    ];
  },
  /** A die and its traces. */
  chip: (random) => {
    const [x, y] = [random(200, 330), random(80, 120)];
    const legs = range(5).flatMap((i) => {
      const at = 24 + i * 31;
      return [
        `M${n(x + at)} ${n(y - 6)}V${n(random(-20, 40))}`,
        `M${n(x + at)} ${n(y + 178)}V${n(random(310, 380))}`,
        `M${n(x - 6)} ${n(y + at)}H${n(random(-20, 110))}`,
        `M${n(x + 178)} ${n(y + at)}H${n(random(540, 660))}`,
      ];
    });
    return [
      { d: legs.join(""), opacity: 0.5, stroke: 6 },
      { d: box(x, y, 172, 172, 30), opacity: 0.62 },
      { d: box(x + 44, y + 44, 84, 84, 18), opacity: 0.9, accent: true },
    ];
  },
  /** Cut stones. */
  minerals: (random) =>
    range(4).flatMap((i) => {
      const [x, y] = [100 + i * 146 + random(-22, 22), 215 + random(-50, 40)];
      const r = random(76, 118);
      const p = around(x, y, r, 6, random(0, 1));
      const [first, second, third] = p;
      if (!first || !second || !third) return [];
      return [
        { d: polygon(p), opacity: 0.3 + i * 0.08, accent: i === 2 },
        { d: polygon([first, second, third, [x, y]]), opacity: 0.4, accent: i === 2 },
      ];
    }),
  /** Pipes with rounded turns, and round tanks. */
  energy: (random) => {
    const turn = random(200, 300);
    return [
      ...range(3).map((i) => ({ d: disc(410 + i * 92, 236, 70), opacity: 0.22 + i * 0.12 })),
      ...range(3).map((i) => {
        const [x, y] = [turn - i * 46, 70 + i * 46];
        return {
          d: `M-20 ${y}H${n(x - 40)}q40 0 40 40V${n(268 - i * 46)}q0 40 40 40H660`,
          opacity: 0.8 - i * 0.18,
          stroke: 22,
          accent: i === 0,
        };
      }),
    ];
  },
  /** Honeycomb of fuel cells. */
  nuclear: (random) => {
    const lit = Math.floor(random(5, 14));
    return range(21).map((i) => {
      const [row, column] = [Math.floor(i / 7), i % 7];
      const p = around(50 + column * 92 + (row % 2) * 46, 100 + row * 80, 46, 6, Math.PI / 6);
      return {
        d: polygon(p),
        opacity: i === lit || i === lit + 2 ? 0.92 : random(0.14, 0.46),
        accent: i === lit || i === lit + 2,
      };
    });
  },
  /** Parcels on a belt. */
  parcels: (random) => {
    let x = random(-30, 10);
    return [
      { d: "M-20 300H660", opacity: 0.6, stroke: 10 },
      ...range(5).flatMap((i) => {
        const [w, h] = [random(96, 140), random(84, 190)];
        const left = x;
        x += w + 16;
        return [
          { d: box(left, 292 - h, w, h, 16), opacity: 0.34 + (i % 3) * 0.14 },
          { d: box(left + w / 2 - 9, 292 - h, 18, h, 0), opacity: 0.5, accent: true },
        ];
      }),
    ];
  },
  /** Rows of long storage roofs. */
  depots: (random) => {
    const roof = (x: number, y: number, w: number) =>
      `M${n(x)} ${n(y)}v${n(-w * 0.2)}a${n(w / 2)} ${n(w / 2.6)} 0 0 1 ${n(w)} 0v${n(w * 0.2)}z`;
    return range(3).flatMap((row) => {
      const w = 130 + row * 44;
      const shift = random(-90, -10);
      return range(6).map((i) => ({
        d: roof(shift + i * (w + 18), 170 + row * 82, w),
        opacity: 0.22 + row * 0.2,
        accent: row === 1 && i === 2,
      }));
    });
  },
  /** Bars of a voice. */
  voice: (random) => {
    const peak = random(5, 15);
    return range(21).map((i) => {
      const h = 40 + 230 * Math.exp(-((i - peak) ** 2) / 30) * random(0.55, 1);
      return {
        d: box(18 + i * 29.5, 180 - h / 2, 17, h, 9),
        opacity: i % 5 === 2 ? 0.9 : 0.5,
        accent: i % 5 === 2,
      };
    });
  },
  /** Discs passing from hand to hand. */
  money: (random) => {
    const points = range(6).map((i): [number, number] => [58 + i * 105, 180 + random(-78, 78)]);
    return [
      { d: `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`, opacity: 0.6, stroke: 4 },
      ...points.map(([x, y], i) => ({
        d: disc(x, y, random(34, 66)),
        opacity: 0.34 + (i % 2) * 0.14,
      })),
      ...points.map(([x, y], i) => ({ d: disc(x, y, 14), opacity: 0.95, accent: i % 2 === 0 })),
    ];
  },
  /** Columns under a beam. */
  law: (random) => {
    const [x, count] = [random(60, 150), Math.round(random(5, 7))];
    const w = 420 / count;
    return [
      { d: disc(random(430, 540), 120, 96), opacity: 0.3, accent: true },
      { d: box(x - 20, 84, 440, 34, 12), opacity: 0.8 },
      ...range(count).map((i) => ({
        d: box(x + i * w, 130, w * 0.52, 164, 10),
        opacity: 0.4 + (i % 2) * 0.16,
      })),
      { d: box(x - 40, 306, 480, 80, 12), opacity: 0.6 },
    ];
  },
  /** Lines of a list, some of them closed. */
  sanctions: (random) =>
    range(6).flatMap((i) => {
      const y = 34 + i * 52;
      const w = random(200, 430);
      return [
        { d: disc(86, y + 15, 15), opacity: 0.85, accent: i % 2 === 0 },
        { d: box(126, y, w, 30, 15), opacity: 0.32 + (i % 3) * 0.14 },
        { d: box(140 + w, y, random(40, 110), 30, 15), opacity: 0.2 },
      ];
    }),
  /** Stacked containers. */
  port: (random) =>
    range(4).flatMap((row) => {
      const shift = random(-100, -10);
      return range(5).map((i) => ({
        d: box(shift + i * 158, 24 + row * 84, 148, 74, 12),
        opacity: random(0.2, 0.75) * (row === 0 && i % 2 ? 0 : 1),
        accent: (row + i) % 4 === 1,
      }));
    }),
  /** Overlapping sheets. */
  papers: (random) =>
    range(4).flatMap((i) => {
      const [x, y] = [70 + i * 116 + random(-14, 14), 50 + random(-16, 40)];
      return [
        { d: box(x, y, 190, 250, 22), opacity: 0.26 + i * 0.06, accent: i === 1 },
        ...range(4).map((line) => ({
          d: box(x + 26, y + 40 + line * 40, random(60, 138), 12, 6),
          opacity: 0.55,
        })),
      ];
    }),
  /** Tall slats with one gap. */
  border: (random) => {
    const gap = Math.floor(random(3, 9));
    return [
      { d: disc(58 + gap * 48, 150, 74), opacity: 0.6, accent: true },
      { d: wave(290, 18, random, true), opacity: 0.3 },
      ...range(13)
        .filter((i) => i !== gap)
        .map((i) => ({ d: box(18 + i * 48, random(50, 90), 24, 330, 12), opacity: 0.56 })),
    ];
  },
  /** An aperture that opens on a point. */
  lens: (random) => {
    const [x, turn] = [random(220, 420), random(0, 1)];
    const outer = around(x, 180, 168, 6, turn);
    const inner = around(x, 180, 70, 6, turn + 0.7);
    return [
      { d: disc(x, 180, 214), opacity: 0.16 },
      ...range(6).flatMap((i) => {
        const [a, b, c] = [outer[i], outer[(i + 1) % 6], inner[i]];
        return a && b && c ? [{ d: polygon([a, b, c]), opacity: 0.3 + (i % 3) * 0.16 }] : [];
      }),
      { d: disc(x, 180, 34), opacity: 0.95, accent: true },
    ];
  },
  /** Fallback: nodes and threads, as in the logo. */
  threads: (random) => {
    const p = range(7).map((i): [number, number] => [50 + i * 90, 180 + random(-120, 120)]);
    const links = p.slice(2).map(([x, y], i) => {
      const from = p[i];
      return from ? `M${n(from[0])} ${n(from[1])}L${n(x)} ${n(y)}` : "";
    });
    return [
      { d: links.join(""), opacity: 0.6, stroke: 4 },
      ...p.map(([x, y], i) => ({
        d: disc(x, y, random(18, 44)),
        opacity: 0.7,
        accent: i % 3 === 0,
      })),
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
