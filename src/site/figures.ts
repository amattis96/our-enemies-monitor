import type { Language } from "../model/index.ts";
import { type Chart, type Figure, type Flow, figureRows, flowRows } from "../pipeline/figures.ts";

/**
 * Charts and flows of an article, drawn as SVG at build time: readers receive no
 * chart library. Each figure is drawn three times, from a phone to a wide column,
 * so its text keeps its size. Colours come from the tokens through CSS classes.
 */
const WIDTHS = [
  ["narrow", 340],
  ["medium", 620],
  ["wide", 880],
] as const;

export const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );
const px = (n: number) => String(Math.round(n * 10) / 10);

const WORDS = {
  it: {
    from: "Da",
    to: "A",
    data: "Dati e CSV",
    csv: "Scarica CSV",
    source: "Fonte",
    unknown: "n.d.",
  },
  en: {
    from: "From",
    to: "To",
    data: "Data and CSV",
    csv: "Download CSV",
    source: "Source",
    unknown: "n/a",
  },
} as const;
export const figureWords = (lang: Language) => WORDS[lang];

const formatter = (lang: Language) => {
  const format = new Intl.NumberFormat(lang === "it" ? "it-IT" : "en-GB", {
    maximumFractionDigits: 3,
  });
  return (n: number) => format.format(n);
};

/** Round steps that cover the range, zero included when asked. */
export function niceTicks(low: number, high: number, count: number): number[] {
  const span = high - low || Math.abs(high) || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw * 0.999) ?? 10) * power;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.ceil(high / step - 1e-9);
  return Array.from({ length: Math.max(last - first, 1) + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12)),
  );
}

const label = (x: number, y: number, text: string, cls: string, anchor = "start") =>
  `<text x="${px(x)}" y="${px(y)}" class="${cls}" text-anchor="${anchor}">${escapeHtml(text)}</text>`;

/** Approximate width of a 13 px label: enough to wrap and to keep margins. */
const textWidth = (text: string) => text.length * 6.9;

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && textWidth(`${last} ${word}`) <= width)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

type Drawing = { height: number; body: string };

/**
 * Heights of labels that must not overlap, as near as possible to where they belong.
 * Crowded labels move apart around their middle and stay between `top` and `bottom`.
 */
export function spreadLabels(wanted: readonly number[], gap: number, top: number, bottom: number) {
  const order = wanted.map((_, i) => i).sort((a, b) => (wanted[a] ?? 0) - (wanted[b] ?? 0));
  const groups: { items: number[]; middle: number }[] = [];
  const half = (g: { items: number[] }) => ((g.items.length - 1) * gap) / 2;
  const fit = (items: number[]) => {
    const mean = items.reduce((n, i) => n + (wanted[i] ?? 0), 0) / items.length;
    const room = half({ items });
    return { items, middle: Math.max(top + room, Math.min(bottom - room, mean)) };
  };
  for (const i of order) {
    let group = fit([i]);
    // Joins every group above that it would touch.
    for (let last = groups.at(-1); last; last = groups.at(-1)) {
      if (group.middle - half(group) - (last.middle + half(last)) >= gap) break;
      groups.pop();
      group = fit([...last.items, ...group.items]);
    }
    groups.push(group);
  }
  const placed = [...wanted];
  for (const g of groups)
    for (const [k, i] of g.items.entries()) placed[i] = g.middle - half(g) + k * gap;
  return placed;
}

/** Horizontal bars under their name, so that long names fit a phone. */
function drawBars(chart: Chart, width: number, show: (n: number) => string): Drawing {
  const values = chart.series.flatMap((s) => s.values.filter((v) => v !== null));
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const room = Math.max(...values.map((v) => textWidth(show(v)))) + 10;
  const [left, right] = [low < 0 ? room : 0, width - (high > 0 ? room : 0)];
  const at = (v: number) => left + ((v - low) / (high - low || 1)) * (right - left);
  const thick = chart.series.length === 1 ? 18 : 14;
  const zero = at(0);
  let y = 0;
  let body = "";
  for (const [i, x] of chart.x.entries()) {
    for (const row of wrap(String(x), width)) {
      y += 16;
      body += label(0, y - 3, row, low < 0 ? "fig-name fig-over" : "fig-name");
    }
    y += 3;
    for (const [k, series] of chart.series.entries()) {
      const v = series.values[i] ?? null;
      const middle = y + thick / 2 + 4.5;
      if (v === null) body += label(zero + 6, middle, "—", "fig-value");
      else {
        const length = Math.abs(at(v) - zero);
        const r = Math.min(4, length);
        const side = v < 0 ? -1 : 1;
        // Square on the zero line, rounded at the data end.
        body += `<path class="fig-s${k + 1}" d="M${px(zero)} ${px(y)}h${px(side * (length - r))}q${px(side * r)} 0 ${px(side * r)} ${px(r)}v${px(thick - 2 * r)}q0 ${px(r)} ${px(-side * r)} ${px(r)}h${px(-side * (length - r))}z"/>`;
        body += label(at(v) + side * 6, middle, show(v), "fig-value", v < 0 ? "end" : "start");
      }
      y += thick + 2;
    }
    y += 12;
  }
  const height = y - 10;
  // The bars themselves draw the zero line, unless some go the other way.
  const axis = low < 0 ? `<path class="fig-axis" d="M${px(zero)} 0V${px(height)}"/>` : "";
  return { height, body: axis + body };
}

function drawLines(chart: Chart, width: number, show: (n: number) => string): Drawing {
  const stacked = chart.type === "area";
  const xs = chart.x.map(Number);
  const bases = xs.map(() => 0);
  // Upper edge of every series; an area rests on the one before it.
  const tops = chart.series.map((s) =>
    s.values.map((v, i) => {
      if (!stacked || v === null) return v;
      bases[i] = (bases[i] ?? 0) + v;
      return bases[i] ?? 0;
    }),
  );
  const values = tops.flat().filter((v) => v !== null);
  const ticks = niceTicks(
    stacked ? 0 : Math.min(...values),
    Math.max(...values),
    width > 500 ? 5 : 4,
  );
  const [low, high] = [ticks[0] ?? 0, ticks.at(-1) ?? 1];
  const left = Math.max(...ticks.map((t) => textWidth(show(t)))) + 8;
  const height = width > 800 ? 400 : width > 500 ? 320 : 250;
  // Room at the end of the lines for their last value.
  const ends = stacked ? [] : chart.series.map((s) => s.values.at(-1) ?? null);
  const room = Math.max(0, ...ends.map((v) => (v === null ? 0 : textWidth(show(v)) + 20)));
  const [top, bottom, right] = [10, height - 24, width - 14 - room];
  const [first, last] = [xs[0] ?? 0, xs.at(-1) ?? 1];
  const px_ = (x: number) => left + ((x - first) / (last - first)) * (right - left);
  const py = (v: number) => bottom - ((v - low) / (high - low)) * (bottom - top);

  let body = ticks
    .map(
      (t) =>
        `<path class="${t === 0 ? "fig-axis" : "fig-grid"}" d="M${px(left)} ${px(py(t))}H${px(right)}"/>${label(left - 8, py(t) + 4, show(t), "fig-tick", "end")}`,
    )
    .join("");
  // As many years as fit, the last one always among them.
  const every = Math.max(1, Math.ceil(xs.length / Math.floor((right - left) / 52)));
  for (const [i, x] of xs.entries())
    if ((xs.length - 1 - i) % every === 0)
      body += label(
        px_(x),
        height - 5,
        String(x),
        "fig-tick",
        i === xs.length - 1 ? "end" : "middle",
      );

  for (const [k, line] of tops.entries()) {
    const under = stacked ? (k === 0 ? xs.map(() => 0) : (tops[k - 1] ?? [])) : [];
    if (stacked) {
      const go = line.map((v, i) => `${px(px_(xs[i] ?? 0))} ${px(py(v ?? 0))}`);
      const back = under.map((v, i) => `${px(px_(xs[i] ?? 0))} ${px(py(v ?? 0))}`).reverse();
      body += `<path class="fig-s${k + 1} fig-area" d="M${go.join("L")}L${back.join("L")}z"/>`;
      continue;
    }
    // An unknown value breaks the line: nothing is drawn across the gap.
    let pen = "M";
    let d = "";
    for (const [i, v] of line.entries()) {
      if (v === null) pen = "M";
      else {
        d += `${pen}${px(px_(xs[i] ?? 0))} ${px(py(v))}`;
        pen = "L";
      }
    }
    body += `<path class="fig-l${k + 1}" d="${d}"/>`;
    const lone = line.flatMap((v, i) => {
      const alone = (line[i - 1] ?? null) === null && (line[i + 1] ?? null) === null;
      return v !== null && (alone || i === line.length - 1) ? [[xs[i] ?? 0, v] as const] : [];
    });
    for (const [x, v] of lone)
      body += `<circle class="fig-s${k + 1} fig-dot" cx="${px(px_(x))}" cy="${px(py(v))}" r="4.5"/>`;
  }
  // The last value of each line. Close ones move apart, each tied to its line by its colour.
  const last_ = ends.flatMap((value, k) => (value === null ? [] : [{ k, value, y: py(value) }]));
  const spread = spreadLabels(
    last_.map((e) => e.y),
    16,
    top,
    bottom,
  );
  for (const [i, { k, value, y }] of last_.entries()) {
    const to = spread[i] ?? y;
    body += `<path class="fig-l${k + 1} fig-lead" d="M${px(right + 7)} ${px(y)}L${px(right + 17)} ${px(to)}"/>`;
    body += label(right + 21, to + 4.5, show(value), "fig-value");
  }
  // One invisible band per x: the pointer aims at a year, never at a thin line.
  for (const [i, x] of xs.entries()) {
    const from = i === 0 ? left : (px_(xs[i - 1] ?? x) + px_(x)) / 2;
    const to = i === xs.length - 1 ? right : (px_(x) + px_(xs[i + 1] ?? x)) / 2;
    const tip = chart.series
      .map((s, k) => [k + 1, s.name, (s.values[i] ?? null) === null ? "—" : show(s.values[i] ?? 0)])
      .reverse();
    if (!stacked) tip.reverse();
    body += `<g class="fig-hit" data-x="${escapeHtml(String(x))}" data-tip="${escapeHtml(JSON.stringify(tip))}"><path class="fig-cross" d="M${px(px_(x))} ${top}V${bottom}"/><rect x="${px(from)}" y="0" width="${px(to - from)}" height="${height}"/></g>`;
  }
  return { height, body };
}

type Slot = { name: string | null; key: string; x: number; width: number; lines: string[] };
type Step = { from: Slot; to: Slot; value: number };

/** Boxes in rows from top to bottom; a link that skips a row gets a free lane through it. */
function drawFlow(flow: Flow, width: number, show: (n: number) => string): Drawing {
  const names = flowRows(flow) ?? [];
  const rowOf = new Map(names.flatMap((row, i) => row.map((name) => [name, i] as const)));
  const valued = flow.links.some((l) => l.value !== undefined);
  const total = (name: string) => {
    const sum = (side: "from" | "to") =>
      flow.links.reduce((n, l) => n + (l[side] === name ? (l.value ?? 0) : 0), 0);
    return Number(Math.max(sum("from"), sum("to")).toPrecision(12));
  };
  const rows: Slot[][] = names.map((row) =>
    row.map((name) => ({ name, key: name, x: 0, width: 0, lines: [] })),
  );
  const find = (key: string) => rows.flat().find((slot) => slot.key === key) as Slot;
  const steps: Step[] = [];
  for (const [n, link] of flow.links.entries()) {
    let from = find(link.from);
    for (let r = (rowOf.get(link.from) ?? 0) + 1; r < (rowOf.get(link.to) ?? 0); r++) {
      const lane: Slot = { name: null, key: `lane ${n} ${r}`, x: 0, width: 0, lines: [] };
      rows[r]?.push(lane);
      steps.push({ from, to: lane, value: link.value ?? 1 });
      from = lane;
    }
    steps.push({ from, to: find(link.to), value: link.value ?? 1 });
  }

  const gap = width > 500 ? 20 : 8;
  const LANE = 14;
  for (const row of rows) {
    const boxes = row.filter((s) => s.name !== null).length;
    const free = width - gap * (row.length - 1) - LANE * (row.length - boxes);
    const box = Math.min(free / boxes, 240);
    // Under the boxes they come from, so that fewer links cross.
    const above = (slot: Slot) => {
      const parents = steps.filter((s) => s.to === slot).map((s) => s.from.x + s.from.width / 2);
      return parents.length ? parents.reduce((a, b) => a + b, 0) / parents.length : width / 2;
    };
    row.sort((a, b) => above(a) - above(b));
    const used = box * boxes + LANE * (row.length - boxes) + gap * (row.length - 1);
    let x = (width - used) / 2;
    for (const slot of row) {
      slot.width = slot.name === null ? LANE : box;
      slot.x = x;
      x += slot.width + gap;
      if (slot.name !== null) slot.lines = wrap(slot.name, box - 16);
    }
  }

  const heaviest = (slot: Slot) =>
    Math.max(
      steps.reduce((n, s) => n + (s.from === slot ? s.value : 0), 0),
      steps.reduce((n, s) => n + (s.to === slot ? s.value : 0), 0),
    );
  // One scale for the whole flow: a band twice as wide carries twice as much.
  const scale = Math.min(
    ...rows.flat().map((s) => (s.name === null ? LANE + gap : s.width * 0.6) / heaviest(s)),
  );
  const thick = (s: Step) => (valued ? Math.max(1, s.value * scale) : 1.5);

  const LEG = valued ? 72 : 46;
  let y = 1;
  const place = new Map<Slot, { top: number; bottom: number }>();
  let boxes = "";
  for (const row of rows) {
    const lines = Math.max(...row.map((s) => s.lines.length));
    const height = lines * 16 + (valued ? 18 : 0) + 16;
    for (const slot of row) {
      place.set(slot, { top: y, bottom: y + height });
      if (slot.name === null) continue;
      const middle = slot.x + slot.width / 2;
      const text = slot.lines.length * 16 + (valued ? 18 : 0);
      const start = y + (height - text) / 2 + 12;
      boxes += `<rect class="fig-box" x="${px(slot.x)}" y="${px(y)}" width="${px(slot.width)}" height="${px(height)}" rx="10"/>`;
      boxes += slot.lines
        .map((line, i) => label(middle, start + i * 16, line, "fig-name", "middle"))
        .join("");
      if (valued)
        boxes += label(
          middle,
          start + slot.lines.length * 16 + 2,
          show(total(slot.name)),
          "fig-value",
          "middle",
        );
    }
    y += height + LEG;
  }

  // Links leave and arrive side by side, in the order of the boxes at the other end.
  const port = (side: "from" | "to") => {
    const other = side === "from" ? "to" : "from";
    const at = new Map<Step, number>();
    for (const slot of rows.flat()) {
      const own = steps.filter((s) => s[side] === slot).sort((a, b) => a[other].x - b[other].x);
      const space = valued ? 0 : 14;
      const full = own.reduce((n, s) => n + thick(s) + space, 0) - space;
      let x = slot.x + slot.width / 2 - full / 2;
      for (const step of own) {
        at.set(step, x + thick(step) / 2);
        x += thick(step) + space;
      }
    }
    return at;
  };
  const [out, into] = [port("from"), port("to")];
  // With values a link is a filled band, so its width stays true along the curve.
  const join = (x1: number, y1: number, x2: number, y2: number, width: number) => {
    const middle = (y1 + y2) / 2;
    const curve = (from: number, a: number, to: number, b: number) =>
      `${px(from)} ${px(a)}C${px(from)} ${px(middle)} ${px(to)} ${px(middle)} ${px(to)} ${px(b)}`;
    if (!valued) return `<path class="fig-link" d="M${curve(x1, y1, x2, y2)}"/>`;
    const half = width / 2;
    return `<path class="fig-band" d="M${curve(x1 - half, y1, x2 - half, y2)}L${curve(x2 + half, y2, x1 + half, y1)}z"/>`;
  };
  let links = "";
  for (const step of steps) {
    const [x1, x2] = [out.get(step) ?? 0, into.get(step) ?? 0];
    const y1 = place.get(step.from)?.bottom ?? 0;
    const y2 = place.get(step.to)?.top ?? 0;
    const arrow = !valued && step.to.name !== null;
    links += join(x1, y1, x2, arrow ? y2 - 5 : y2, thick(step));
    // A lane continues the same link across the row it skips.
    if (step.to.name === null)
      links += join(x2, y2, x2, place.get(step.to)?.bottom ?? y2, thick(step));
    else if (arrow) links += `<path class="fig-tip" d="M${px(x2 - 5)} ${px(y2 - 8)}h10l-5 7z"/>`;
  }
  return { height: y - LEG + 1, body: links + boxes };
}

const draw = (figure: Chart | Flow, width: number, show: (n: number) => string): Drawing =>
  figure.kind === "flow"
    ? drawFlow(figure, width, show)
    : figure.type === "bar"
      ? drawBars(figure, width, show)
      : drawLines(figure, width, show);

/** The figure with its title, legend, source, data table and CSV link. */
export function figureHtml(figure: Figure, index: number, lang: Language, csvHref: string): string {
  const show = formatter(lang);
  const words = WORDS[lang];
  const id = `figure-${index + 1}`;
  const legend =
    figure.kind === "chart" && figure.series.length > 1
      ? `<ul class="fig-legend">${figure.series.map((s, k) => `<li><i class="fig-k${k + 1}"></i>${escapeHtml(s.name)}</li>`).join("")}</ul>`
      : "";
  const source = `<p class="fig-source">${figure.note ? `${escapeHtml(figure.note)} ` : ""}${words.source}: ${figure.sources.map((code) => `[${code}]`).join(" ")}</p>`;
  if (figure.kind === "numbers")
    return [
      `<figure class="figure fig-numbers" id="${id}"><figcaption><b>${escapeHtml(figure.title)}</b>${figure.unit ? `<span>${escapeHtml(figure.unit)}</span>` : ""}</figcaption><ul>`,
      ...figure.items.map(
        (n) =>
          `<li class="card"><b>${escapeHtml(n.before)}${show(n.value)}<small>${escapeHtml(n.after)}</small></b><span>${escapeHtml(n.label)}</span></li>`,
      ),
      `</ul>${source}</figure>`,
    ].join("");
  const drawings = WIDTHS.map(([name, width]) => {
    const { height, body } = draw(figure, width, show);
    return `<svg class="fig-${name}" viewBox="0 0 ${width} ${px(height)}" role="img" aria-labelledby="${id}-title">${body}</svg>`;
  }).join("");
  const [head = [], ...rows] = figureRows(figure, words);
  const cell = (v: string | number | null) =>
    v === null ? words.unknown : typeof v === "number" ? show(v) : escapeHtml(v);
  const table = `<table><thead><tr>${head.map((h) => `<th scope="col">${cell(h)}</th>`).join("")}</tr></thead><tbody>${rows
    .map(
      ([first = "", ...rest]) =>
        `<tr><th scope="row">${cell(first)}</th>${rest.map((v) => `<td${typeof v === "string" ? "" : ' class="num"'}>${cell(v)}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
  return [
    `<figure class="figure card" id="${id}">`,
    `<figcaption><b id="${id}-title">${escapeHtml(figure.title)}</b>${figure.unit ? `<span>${escapeHtml(figure.unit)}</span>` : ""}</figcaption>`,
    legend,
    `<div class="fig-plot">${drawings}<div class="fig-tooltip" hidden></div></div>`,
    source,
    `<details class="fig-data"><summary>${words.data}</summary><div class="table-wrap">${table}</div><p><a class="btn btn-soft" href="${escapeHtml(csvHref)}" download>${words.csv}</a></p></details>`,
    "</figure>",
  ].join("");
}

/** The figure for the Markdown download: its data as a table. */
export function figureMarkdown(figure: Figure, lang: Language): string {
  const words = WORDS[lang];
  const show = formatter(lang);
  const line = (row: (string | number | null)[]) =>
    `| ${row.map((v) => (v === null ? words.unknown : typeof v === "number" ? show(v) : v.replaceAll("|", "\\|"))).join(" | ")} |`;
  const [head = [], ...rows] = figureRows(figure, words);
  return [
    `**${figure.title}**${figure.unit ? ` (${figure.unit})` : ""}`,
    "",
    line(head),
    `|${head.map(() => " --- |").join("")}`,
    ...rows.map(line),
    "",
    `${figure.note ? `${figure.note} ` : ""}${words.source}: ${figure.sources.map((c) => `[${c}]`).join(" ")}`,
  ].join("\n");
}
