import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { ReferenceCode } from "../model/index.ts";

/**
 * Figures of an article: a fenced `chart`, `flow` or `numbers` block that holds its own data
 * as YAML. The data sit in the text, so the hashes, the evidence diff and the
 * verification cover them. Drawing is in src/site/figures.ts.
 */
const text = z.coerce.string().trim().min(1);
const common = {
  title: text,
  /** What the numbers count, shown under the title. */
  unit: text.nullable().default(null),
  note: text.nullable().default(null),
  sources: z.array(ReferenceCode).min(1),
};

const Chart = z.strictObject({
  ...common,
  unit: text,
  type: z.enum(["bar", "line", "area"]),
  x: z.array(z.union([z.string().min(1), z.number()])).min(1),
  series: z
    .array(z.strictObject({ name: text, values: z.array(z.number().nullable()) }))
    .min(1)
    .max(6),
});

const Flow = z.strictObject({
  ...common,
  links: z
    .array(z.strictObject({ from: text, to: text, value: z.number().positive().optional() }))
    .min(1)
    .max(24),
});

/** Two to four figures the reader should remember, in large type. */
const Numbers = z.strictObject({
  ...common,
  items: z
    .array(
      z.strictObject({
        value: z.number(),
        before: z.string().max(4).default(""),
        after: z.string().max(12).default(""),
        label: text,
      }),
    )
    .min(2)
    .max(4),
});

export type Chart = z.infer<typeof Chart> & { kind: "chart" };
export type Flow = z.infer<typeof Flow> & { kind: "flow" };
export type Numbers = z.infer<typeof Numbers> & { kind: "numbers" };
export type Figure = Chart | Flow | Numbers;
const SCHEMAS = { chart: Chart, flow: Flow, numbers: Numbers };

const FENCE = /^```(chart|flow|numbers)[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm;
/** Boxes side by side that a phone can still show. */
export const FLOW_ROW = 4;

function parseFigure(kind: string, yaml: string): { figure: Figure } | { problem: string } {
  let data: unknown;
  try {
    data = parseYaml(yaml);
  } catch (cause) {
    return { problem: `invalid YAML (${(cause as Error).message.split("\n")[0]})` };
  }
  const parsed = SCHEMAS[kind as keyof typeof SCHEMAS].safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { problem: `${issue?.path.join(".") || "block"}: ${issue?.message}` };
  }
  return { figure: { ...parsed.data, kind } as Figure };
}

/** Replace every figure block of a body. A block that cannot be read stays as code. */
export function replaceFigures(body: string, show: (figure: Figure, index: number) => string) {
  let index = 0;
  return body.replace(FENCE, (block, kind: string, yaml: string) => {
    const parsed = parseFigure(kind, yaml);
    return "figure" in parsed ? show(parsed.figure, index++) : block;
  });
}

export function dossierFigures(body: string): Figure[] {
  const figures: Figure[] = [];
  replaceFigures(body, (figure) => {
    figures.push(figure);
    return "";
  });
  return figures;
}

/** Row of each box: one below the lowest box that leads to it. Null when the flow has a loop. */
export function flowRows(flow: Flow): string[][] | null {
  const names = [...new Set(flow.links.flatMap((l) => [l.from, l.to]))];
  const row = new Map(names.map((name) => [name, 0]));
  for (let pass = 0; pass <= names.length; pass++) {
    let moved = false;
    for (const { from, to } of flow.links) {
      const next = (row.get(from) ?? 0) + 1;
      if ((row.get(to) ?? 0) >= next) continue;
      row.set(to, next);
      moved = true;
    }
    if (!moved) {
      const rows: string[][] = [];
      for (const name of names) {
        const at = row.get(name) ?? 0;
        rows[at] = [...(rows[at] ?? []), name];
      }
      return rows;
    }
  }
  return null;
}

function chartProblem(chart: Chart): string | null {
  const { type, x, series } = chart;
  const values = series.flatMap((s) => s.values);
  if (series.some((s) => s.values.length !== x.length))
    return "every series needs one value for each x (null when unknown)";
  if (values.every((v) => v === null)) return "no value to draw";
  if (new Set(series.map((s) => s.name)).size !== series.length) return "two series share a name";
  if (type === "bar") return x.length * series.length > 30 ? "at most 30 bars" : null;
  if (
    x.length < 2 ||
    !x.every((v, i) => typeof v === "number" && (i === 0 || v > Number(x[i - 1])))
  )
    return `a ${type} needs at least two increasing numbers in x`;
  if (type === "area" && values.some((v) => v === null || v < 0))
    return "an area adds its series: no unknown or negative value";
  return null;
}

function flowProblem(flow: Flow): string | null {
  const valued = flow.links.filter((l) => l.value !== undefined).length;
  if (valued !== 0 && valued !== flow.links.length) return "give a value to every link or to none";
  if (valued > 0 && !flow.unit) return "a flow with values needs a unit";
  if (new Set(flow.links.map((l) => `${l.from}\n${l.to}`)).size !== flow.links.length)
    return "the same link appears twice";
  const rows = flowRows(flow);
  if (!rows) return "the flow has a loop";
  return rows.some((row) => row.length > FLOW_ROW) ? `at most ${FLOW_ROW} boxes in a row` : null;
}

/** Everything that would leave a figure undrawn, misleading or without a source. */
export function figureProblems(body: string, knownReference: (code: string) => boolean): string[] {
  const problems: string[] = [];
  let count = 0;
  for (const [, kind = "", yaml = ""] of body.matchAll(FENCE)) {
    const name = `figure ${++count}`;
    const parsed = parseFigure(kind, yaml);
    if ("problem" in parsed) {
      problems.push(`${name}: ${parsed.problem}`);
      continue;
    }
    const { figure } = parsed;
    const problem =
      figure.kind === "chart"
        ? chartProblem(figure)
        : figure.kind === "flow"
          ? flowProblem(figure)
          : null;
    if (problem) problems.push(`${name}: ${problem}`);
    const unknown = figure.sources.filter((code) => !knownReference(code));
    if (unknown.length) problems.push(`${name}: unknown reference ${unknown.join(", ")}`);
  }
  if ((body.match(/^\s*```\s*(?:chart|flow|numbers)\b/gm) ?? []).length !== count)
    problems.push("a figure block is not closed or not at the start of the line");
  return problems;
}

/** What must not change in a translation: the numbers, the shape and the sources. */
function skeleton(figure: Figure): unknown {
  if (figure.kind === "chart")
    return [
      figure.type,
      figure.sources,
      figure.type === "bar" ? figure.x.length : figure.x,
      figure.series.map((s) => s.values),
    ];
  if (figure.kind === "numbers") return [figure.sources, figure.items.map((n) => n.value)];
  const names = [...new Set(figure.links.flatMap((l) => [l.from, l.to]))];
  return [
    figure.sources,
    figure.links.map((l) => [names.indexOf(l.from), names.indexOf(l.to), l.value ?? null]),
  ];
}
export const sameFigures = (a: readonly Figure[], b: readonly Figure[]) =>
  JSON.stringify(a.map(skeleton)) === JSON.stringify(b.map(skeleton));

/** Data of a figure as rows, the header first. */
export function figureRows(
  figure: Figure,
  words: { from: string; to: string },
): (string | number | null)[][] {
  if (figure.kind === "chart")
    return [
      ["", ...figure.series.map((s) => s.name)],
      ...figure.x.map((x, i) => [String(x), ...figure.series.map((s) => s.values[i] ?? null)]),
    ];
  if (figure.kind === "numbers")
    return [
      ["", figure.unit ?? ""],
      ...figure.items.map((n) => [
        `${n.label} (${`${n.before}${n.after}`.trim()})`.replace(" ()", ""),
        n.value,
      ]),
    ];
  const valued = figure.links.some((l) => l.value !== undefined);
  return [
    [words.from, words.to, ...(valued ? [figure.unit ?? ""] : [])],
    ...figure.links.map((l) => [l.from, l.to, ...(valued ? [l.value ?? null] : [])]),
  ];
}
