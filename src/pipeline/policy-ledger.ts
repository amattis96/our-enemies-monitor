import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { ReferenceCode } from "../model/index.ts";
import { splitFrontMatter } from "./articles.ts";
import { dossierFigures, type Figure, replaceFigures } from "./figures.ts";

/**
 * Mechanical checks of a policy dossier against its evidence register
 * (docs/POLICY_DOSSIERS.md, "Evidence register"). The register stays out of the
 * repository. Nothing here can tell whether a source is right or well read: it
 * finds figures without a row, sums that do not add up, languages that differ
 * and the places a correction has to reach.
 */
const text = z.string().trim().min(1);

export const LedgerRow = z
  .strictObject({
    /** Null only for a calculation or an assumption of our own. */
    ref: ReferenceCode.nullable(),
    claim: text,
    /** Every form of the figure used in the text; empty for a claim without numbers. */
    values: z.array(z.number()).default([]),
    unit: text.nullable().default(null),
    period: text,
    scope: text,
    where: text,
    passage: text,
    read: z.enum(["full", "summary", "blocked"]),
    against: text,
    /** Arithmetic that gives the first value, e.g. "1476 - 153". */
    calc: text.nullable().default(null),
    /** Filled in by the verifier, never by the author. */
    check: z.enum(["held", "failed", "blocked"]).nullable().default(null),
  })
  .refine((row) => row.ref !== null || row.calc !== null, {
    message: "a row without a reference needs its calculation",
  })
  .refine((row) => row.calc === null || row.values.length > 0, {
    message: "a calculation needs its result in values",
  });
export type LedgerRow = z.infer<typeof LedgerRow>;

export function parseLedger(yaml: string): { rows: LedgerRow[]; problems: string[] } {
  let data: unknown;
  try {
    data = parseYaml(yaml);
  } catch (cause) {
    return { rows: [], problems: [`register: invalid YAML (${(cause as Error).message})`] };
  }
  if (!Array.isArray(data) || data.length === 0)
    return { rows: [], problems: ["register: a list of rows is expected"] };
  const rows: LedgerRow[] = [];
  const problems: string[] = [];
  for (const [i, item] of data.entries()) {
    const parsed = LedgerRow.safeParse(item);
    if (parsed.success) rows.push(parsed.data);
    else
      for (const issue of parsed.error.issues)
        problems.push(`register row ${i + 1}: ${issue.path.join(".") || "row"}: ${issue.message}`);
  }
  return { rows, problems };
}

/** Value of `+ - * / ( )` arithmetic; null when it is anything else. */
export function calculate(expression: string): number | null {
  const tokens = expression.match(/\d+(?:\.\d+)?|[-+*/()]|\S/g) ?? [];
  let at = 0;
  const factor = (): number => {
    const token = tokens[at++] ?? "";
    if (token === "-") return -factor();
    if (token === "(") {
      const value = sum();
      return tokens[at++] === ")" ? value : Number.NaN;
    }
    return /^\d/.test(token) ? Number(token) : Number.NaN;
  };
  const product = (): number => {
    let value = factor();
    while (tokens[at] === "*" || tokens[at] === "/")
      value = tokens[at++] === "*" ? value * factor() : value / factor();
    return value;
  };
  function sum(): number {
    let value = product();
    while (tokens[at] === "+" || tokens[at] === "-")
      value = tokens[at++] === "+" ? value + product() : value - product();
    return value;
  }
  const value = sum();
  return at === tokens.length && Number.isFinite(value) ? value : null;
}

const decimals = (n: number) => (String(n).split(".")[1] ?? "").length;
/** The shown figure is the exact one, or the exact one rounded to the digits shown. */
export const roundsTo = (exact: number, shown: number) =>
  Math.abs(Math.abs(exact) - Math.abs(shown)) <= 0.5 * 10 ** -decimals(shown) + 1e-9;

export type Language = "it" | "en";
/** A piece of the dossier that is read, checked and corrected as one. */
export type Block = {
  at: string;
  text: string;
  /** References named in the text itself. */
  cites: string[];
  /** Also those of the card or figure it belongs to. */
  refs: string[];
  numbers: number[];
  kind: "text" | "chart" | "flow" | "numbers";
};

const cited = (value: string) => [...value.matchAll(/\[(R[1-9]\d?)\]/g)].map((m) => m[1] ?? "");
const NUMBER = /\d+(?:[.,]\d+)*/g;
/** Codes, pages, law numbers and list numbers are not figures. */
const NOT_FIGURES =
  /\[R\d+\]|\b(?:p|pp|n|no|art)\.\s*\d+|\b(?:legge|decreto|decreto-legge|law|act|decree(?:-law)?)\s+(?:n\.\s*)?\d+|^\s*\d+\.\s/gi;

/** Figures of a text, years left out. */
export function numbersIn(value: string, lang: Language): number[] {
  const thousands = lang === "it" ? /\.(?=\d{3}(?!\d))/g : /,(?=\d{3}(?!\d))/g;
  return [...value.replace(NOT_FIGURES, " ").matchAll(NUMBER)]
    .map(([raw]) => Number(raw.replace(thousands, "").replace(",", ".")))
    .filter((n) => Number.isFinite(n) && !(Number.isInteger(n) && n >= 1900 && n <= 2100));
}

function figureBlock(figure: Figure, at: string, lang: Language): Block {
  const words: string[] = [];
  const numbers: number[] = [];
  const walk = (value: unknown, key = ""): void => {
    if (key === "sources" || key === "kind" || key === "type") return;
    if (typeof value === "number") numbers.push(value);
    else if (typeof value === "string") {
      words.push(value);
      numbers.push(...numbersIn(value, lang));
    } else if (Array.isArray(value)) for (const item of value) walk(item);
    else if (value) for (const [k, v] of Object.entries(value)) walk(v, k);
  };
  walk(figure);
  return {
    at,
    text: `${words.join(" | ")} | ${numbers.join(" ")}`,
    cites: figure.sources,
    refs: figure.sources,
    numbers: numbers.filter((n) => !(Number.isInteger(n) && n >= 1900 && n <= 2100)),
    kind: figure.kind,
  };
}

type Card = { evidence?: string[]; goal_source?: string[] };
/** Everything a reader sees of one language file, except mandate, authors and verification. */
export function dossierBlocks(file: string, lang: Language): Block[] {
  const split = splitFrontMatter(file);
  if (!split) throw new Error("missing YAML front matter");
  const front = split.data as { title?: string; summary?: string; policy?: { measures?: Card[] } };
  const blocks: Block[] = [];
  const add = (at: string, value: unknown, more: readonly string[] = []) => {
    if (typeof value !== "string" || !value.trim()) return;
    const cites = cited(value);
    const refs = [...new Set([...cites, ...more])];
    blocks.push({
      at,
      text: value.trim(),
      cites,
      refs,
      numbers: numbersIn(value, lang),
      kind: "text",
    });
  };
  add("title", front.title);
  add("summary", front.summary);
  for (const [i, card] of (front.policy?.measures ?? []).entries()) {
    const more = [...(card.evidence ?? []), ...(card.goal_source ?? [])];
    const fields = card as Record<string, unknown>;
    for (const key of ["measure", "goal", "reason", "objection", "alternative"])
      add(`card ${i + 1}, ${key}`, fields[key], more);
    for (const [k, effect] of ((fields.effects ?? []) as Record<string, unknown>[]).entries())
      for (const key of ["effect", "reason"])
        add(`card ${i + 1}, effect ${k + 1}, ${key}`, effect[key], effect.evidence as string[]);
  }
  const figures = dossierFigures(split.body);
  let section = "opening";
  let count = 0;
  for (const line of replaceFigures(split.body, (_, i) => `\u0000${i}`).split(/\r?\n/)) {
    if (!line.trim() || /^[\s|:-]+$/.test(line)) continue;
    const heading = /^#+\s+(.*)/.exec(line);
    if (heading) {
      section = heading[1] ?? "";
      count = 0;
    }
    const at = `«${section}», ${heading ? "heading" : `block ${++count}`}`;
    const figure = line.startsWith("\u0000") ? figures[Number(line.slice(1))] : undefined;
    if (figure) blocks.push(figureBlock(figure, at, lang));
    else add(at, line);
  }
  return blocks;
}

const same = (a: readonly (string | number)[], b: readonly (string | number)[]) =>
  [...a].sort().join() === [...b].sort().join();

/** Places where the two languages cite or count differently. */
export function languageDifferences(it: readonly Block[], en: readonly Block[]): string[] {
  if (it.length !== en.length)
    return [`the languages have ${it.length} and ${en.length} blocks: align them first`];
  return it.flatMap((block, i) => {
    const other = en[i] as Block;
    const found: string[] = [];
    if (!same(block.cites, other.cites))
      found.push(`${block.at}: references ${block.cites.join(" ")} / ${other.cites.join(" ")}`);
    if (!same(block.numbers, other.numbers))
      found.push(`${block.at}: figures ${block.numbers.join(" ")} / ${other.numbers.join(" ")}`);
    return found;
  });
}

/** Words that claim more than a search can show. Each needs a source that says it. */
const ABSOLUTE = /\b(?:nessun[oa]?|unic[oa]|sempre|mai|non esiste|non esistono|senza eccezioni)\b/i;
export const absoluteClaims = (it: readonly Block[]): string[] =>
  it.flatMap(({ at, text: value }) =>
    value
      .split(/(?<=[.!?])\s+/)
      .filter((sentence) => ABSOLUTE.test(sentence))
      .map((sentence) => `${at}: ${sentence}`),
  );

/** What the register does not cover, and what in it does not hold together. */
export function ledgerProblems(
  file: string,
  rows: readonly LedgerRow[],
  { verified = false } = {},
): string[] {
  const problems: string[] = [];
  for (const [i, row] of rows.entries()) {
    const at = `register row ${i + 1} (${row.claim})`;
    if (row.calc !== null) {
      const result = calculate(row.calc);
      if (result === null) problems.push(`${at}: cannot read the calculation ${row.calc}`);
      else if (!roundsTo(result, row.values[0] as number))
        problems.push(`${at}: ${row.calc} = ${result}, not ${row.values[0]}`);
    }
    if (verified && row.check === null) problems.push(`${at}: not checked by the verifier`);
    if (verified && row.check === "failed") problems.push(`${at}: failed the check`);
  }
  for (const block of dossierBlocks(file, "it")) {
    // A chart carries a whole series: one row for each source is enough.
    if (block.kind === "chart" || block.kind === "flow") {
      for (const ref of block.refs)
        if (!rows.some((row) => row.ref === ref))
          problems.push(`${block.at}: no row for ${ref}, used by the figure`);
      continue;
    }
    const usable = rows.filter(
      (row) => row.ref === null || block.refs.length === 0 || block.refs.includes(row.ref),
    );
    const missing = block.numbers.filter(
      (n) => !usable.some((row) => row.values.some((value) => roundsTo(value, n))),
    );
    if (missing.length)
      problems.push(
        `${block.at}: no row${block.refs.length ? ` of ${block.refs.join(", ")}` : ""} has ${[...new Set(missing)].join(", ")}`,
      );
  }
  const front = splitFrontMatter(file)?.data as { policy?: { measures?: Card[] } };
  for (const [i, card] of (front.policy?.measures ?? []).entries()) {
    const evidence = card.evidence ?? [];
    for (const ref of evidence)
      if (!rows.some((row) => row.ref === ref))
        problems.push(`card ${i + 1}: no row for ${ref}, evidence of the verdict`);
    if (!rows.some((row) => row.read === "full" && row.ref && evidence.includes(row.ref)))
      problems.push(`card ${i + 1}: no evidence of the verdict was opened in full`);
  }
  return problems;
}

export type Recheck = { changed: string[]; related: string[] };
/**
 * What a correction touched, and the unchanged blocks that repeat one of its
 * figures or removed figures: the perimeter of the second check.
 */
export function recheckScope(before: readonly Block[], after: readonly Block[]): Recheck {
  const count = (blocks: readonly Block[]) => {
    const seen = new Map<string, number>();
    for (const { text: value } of blocks) seen.set(value, (seen.get(value) ?? 0) + 1);
    return seen;
  };
  const only = (blocks: readonly Block[], others: readonly Block[]) => {
    const left = count(others);
    return blocks.filter(({ text: value }) => {
      const n = left.get(value) ?? 0;
      left.set(value, n - 1);
      return n <= 0;
    });
  };
  const added = only(after, before);
  const removed = only(before, after);
  const touched = [...added, ...removed];
  const related = after.filter(
    (block) =>
      !added.includes(block) &&
      touched.some(
        (t) =>
          block.numbers.some((n) => t.numbers.includes(n) && (n >= 10 || !Number.isInteger(n))) &&
          (block.refs.length === 0 ||
            t.refs.length === 0 ||
            block.refs.some((ref) => t.refs.includes(ref))),
      ),
  );
  const show = (block: Block) => `${block.at}: ${block.text}`;
  return {
    changed: [...added.map((b) => `+ ${show(b)}`), ...removed.map((b) => `- ${show(b)}`)],
    related: related.map(show),
  };
}
