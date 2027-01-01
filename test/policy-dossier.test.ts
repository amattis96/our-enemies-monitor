import { globSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Article, Dataset } from "../src/model/index.ts";
import { diffArticles } from "../src/pipeline/article-diff.ts";
import { articleReleaseFlags } from "../src/pipeline/article-release.ts";
import {
  type ArticleFile,
  articleHashes,
  splitFrontMatter,
  validateArticleFiles,
} from "../src/pipeline/articles.ts";
import { pathViolation } from "../src/pipeline/auto-merge.ts";
import { dossierFigures, figureProblems, sameFigures } from "../src/pipeline/figures.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { checkPolicy } from "../src/pipeline/policy.ts";
import {
  dossierFingerprint,
  readingProblem,
  verificationMethod,
} from "../src/pipeline/policy-dossier.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import {
  articleMarkdown,
  linkCitations,
  policyNotice,
  renderDossier,
  withheldReasons,
} from "../src/site/articles.ts";
import { figureHtml, niceTicks, spreadLabels } from "../src/site/figures.ts";
import { publishedDataset } from "../src/site/publication.ts";
import { buildReadModel } from "../src/site/read-model.ts";
import { draftPreview } from "../web/src/preview/integration.ts";
import { policyFiles } from "./helpers/policy-dossier.ts";

const importsOf = (file: string) =>
  [...readFileSync(file, "utf8").matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)]
    .map((m) => m[1])
    .join("\n");

let data: Dataset;
let published: Dataset;
beforeAll(() => {
  data = validateDataFiles(readDataFiles()).dataset;
  published = publishedDataset(data);
});

const check = (files: ArticleFile[]) => {
  const { articles, issues } = validateArticleFiles(files, data);
  const errors = issues.filter((i) => i.severity === "error").map((i) => i.message);
  return { article: articles[0] as Article, errors };
};
/** A dossier verified on its exact text. */
const verified = (edit: Parameters<typeof policyFiles>[0] = {}) => {
  const draft = check(policyFiles({ ...edit, verifier: "anthropic/claude-opus-5-6" })).article;
  return policyFiles({
    verifier: "anthropic/claude-opus-5-6",
    ...edit,
    status: "ai_verified",
    fingerprint: dossierFingerprint(draft),
  });
};

describe("policy dossiers", () => {
  it("accepts a complete draft and withholds it", () => {
    const { article, errors } = check(policyFiles());
    expect(errors).toEqual([]);
    expect(withheldReasons(article, published)).toEqual(["review status needs_review"]);
  });

  it("publishes a dossier verified on its exact text", () => {
    const { article, errors } = check(verified());
    expect(errors).toEqual([]);
    expect(withheldReasons(article, published)).toEqual([]);
  });

  it("voids the verification when a figure changes", () => {
    const files = verified().map((f) => ({
      ...f,
      text: f.text.replaceAll("[10, 20]", "[10, 21]"),
    }));
    expect(check(files).errors.join()).toContain("the text changed after its verification");
  });

  it("does not accept the Task C note in place of the verification", () => {
    const note = `AI-Verification: Task C; reviewed_head=${"a".repeat(40)}; date=2026-12-01; basis=${"x".repeat(20)}`;
    const files = policyFiles({ status: "ai_verified", notes: [note], verifier: null });
    expect(check(files).errors).toContain("policy.verification is missing");
  });

  it("works out the level of the verification from the names", () => {
    const method = (verifier: string) =>
      verificationMethod(check(policyFiles({ verifier })).article);
    expect(method("anthropic/claude-opus-5-6")).toBe("same_model");
    expect(method("anthropic/claude-sonnet-5-6")).toBe("same_provider");
    expect(method("google/gemini-3-pro")).toBe("other_provider");
    expect(method("someone/unknown-1")).toBeNull();
  });

  it("makes a proven verdict earn its name", () => {
    const { errors } = check(
      policyFiles({ verdict: "proven_harm", evidence: "[R1]", alternative: null }),
    );
    expect(errors.join()).toContain("needs a compared alternative");
    expect(errors.join()).toContain("needs two references of independent publishers");
    expect(check(policyFiles({ verdict: "proven_harm" })).errors).toEqual([]);
  });

  it("refuses unknown references and a different figure in English", () => {
    expect(check(policyFiles({ evidence: "[R9]" })).errors.join()).toContain(
      "unknown reference R9",
    );
    expect(check(policyFiles({ englishValues: "[10, 22]" })).errors.join()).toContain(
      "the figures of the two languages have different data",
    );
  });

  it("keeps the policy block to POL IDs", () => {
    const files = policyFiles().map((f) => ({
      path: f.path.replace("POL-0001", "ART-0999"),
      text: f.text.replace("id: POL-0001", "id: ART-0999"),
    }));
    expect(check(files).errors.join()).toContain("only POL-NNNN dossiers have a policy block");
  });

  it("covers the policy texts with the translation hashes", () => {
    const [it, en] = policyFiles().map((f) => splitFrontMatter(f.text));
    const hash = (question: string) => {
      const data = structuredClone(it?.data) as Parameters<typeof articleHashes>[0];
      if (data.policy) data.policy.question = question;
      return articleHashes(
        { ...data, body: it?.body ?? "" },
        { ...(en?.data as Parameters<typeof articleHashes>[1]), body: en?.body ?? "" },
      ).source_hash;
    };
    expect(hash("Una domanda?")).not.toBe(hash("Un'altra domanda?"));
  });
});

describe("optional fields of a dossier", () => {
  const effects = (verdict: string, evidence = "[R1, R2]"): [string, string] => [
    `, goal_source: [R2], effects: [{ effect: Conti, verdict: ${verdict}, reason: Motivo, evidence: ${evidence} }]`,
    ", effects: [{ effect: Accounts, reason: Reason }]",
  ];
  const people = (...rows: string[]): [string, string] => [
    `\n  contributors: [${rows.join(", ")}]`,
    `\n  contributors: [${rows.map(() => "Part").join(", ")}]`,
  ];
  const wrote = "{ model: anthropic/claude-opus-5-6, role: wrote, part: Testo, checked_by: null }";
  const added = (by: string) =>
    `{ model: openai/gpt-5, role: added, part: Scenari, checked_by: ${by} }`;
  const recheck: [string, string] = [
    '\n  recheck: { date: "2027-06-30", event: nuovo rapporto }',
    "\n  recheck: new report",
  ];

  it("leaves the hashes and the fingerprint of an older dossier as they were", () => {
    const { article } = check(policyFiles());
    expect(article.review.translations?.en?.source_hash).toBe("0d01a07b48ca95ba");
    expect(dossierFingerprint(article)).toBe(
      "da046beafbe6aae2405a02b95275c24588437a1ea208026acd841bac75a5b2c8",
    );
  });

  it("covers every new text with the hashes and the fingerprint", () => {
    const plain = check(policyFiles()).article;
    for (const edit of [
      { measure: effects("mixed") },
      { policy: people(wrote) },
      { policy: recheck },
    ]) {
      const { article, errors } = check(policyFiles(edit));
      expect(errors).toEqual([]);
      expect(dossierFingerprint(article)).not.toBe(dossierFingerprint(plain));
      const hashes = [plain, article].map((a) => a.review.translations?.en);
      expect(hashes[1]?.source_hash).not.toBe(hashes[0]?.source_hash);
      expect(hashes[1]?.target_hash).not.toBe(hashes[0]?.target_hash);
    }
  });

  it("wants the same items in both languages", () => {
    for (const [it] of [effects("mixed"), people(wrote), recheck]) {
      const edit = it.startsWith(",")
        ? { measure: [it, ""] as [string, string] }
        : { policy: [it, ""] as [string, string] };
      expect(check(policyFiles(edit)).errors.join()).toContain("has not the same items");
    }
  });

  it("asks of the verdict on an effect what it asks of the overall one", () => {
    const errors = (verdict: string, evidence?: string, alternative?: null) =>
      check(
        policyFiles({
          measure: effects(verdict, evidence),
          ...(alternative === null && { alternative }),
        }),
      ).errors.join();
    expect(errors("proven_harm")).toBe("");
    expect(errors("proven_harm", "[R1]")).toContain("effects[0]: proven_harm needs two references");
    expect(errors("proven_harm", "[R1, R2]", null)).toContain("needs a compared alternative");
    expect(errors("mixed", "[R7]")).toContain("effects[0]: unknown reference R7");
    const above = check(policyFiles({ verdict: "proven_harm", measure: effects("mixed") }));
    expect(above.errors.join()).toContain("stronger than the verdict on every effect");
  });

  it("lets no reviewer check a part of their own", () => {
    const released = (by: string) => check(verified({ policy: people(wrote, added(by)) }));
    expect(check(policyFiles({ policy: people(wrote, added("null")) })).errors).toEqual([]);
    expect(released("null").errors.join()).toContain("must be checked before the release");
    expect(released("openai/gpt-5").errors.join()).toContain("did not write it");
    expect(released("anthropic/claude-opus-5-6").errors).toEqual([]);
    expect(check(policyFiles({ policy: people(added("null")) })).errors.join()).toContain(
      "must name who wrote",
    );
    const other = verified({ policy: people(wrote.replace("opus-5-6", "sonnet-5-6")) });
    expect(check(other).errors.join()).toContain("different authors");
  });

  it("says on the page and in the download who added what", () => {
    const { article } = check(
      verified({
        policy: [
          people(wrote, added("anthropic/claude-opus-5-6"))[0] + recheck[0],
          people(wrote, "")[1] + recheck[1],
        ],
        measure: effects("mixed"),
      }),
    );
    expect(policyNotice(article, "it")).toContain("controllate da un altro modello");
    const text = articleMarkdown(article, "it", buildReadModel(published), (p) => `https://x/${p}`);
    expect(text).toContain("Controllato da Anthropic (claude-opus-5-6)");
    expect(text).toContain("Conti: Effetto misto. Motivo [R1] [R2]");
    expect(text).toContain("30 giugno 2027");
  });

  it("looks for hidden persons in the whole policy block", () => {
    const { article } = check(policyFiles({ policy: recheck }));
    const person = { ...(data.entities[0] as Dataset["entities"][number]) };
    person.name = { it: "Nuovo Rapporto", en: "Nuovo Rapporto" };
    expect(withheldReasons(article, published, [person])).toContain(
      "names a person who is not public",
    );
  });
});

describe("reading levels", () => {
  const body = [
    "## In breve\n\nRisposta [R1].",
    "## Dati\n\nTesto.",
    "#### Il metodo\n\nNascosto.",
    "### Aperto\n\nVisibile.",
    "#### Un <b>caso</b>\n\nNascosto.",
  ].join("\n\n");

  it("shows the first section apart and folds the details", () => {
    const { lead, html, sections, detailMinutes } = renderDossier(body, "it", () => "");
    expect(sections.map((s) => s.title)).toEqual(["In breve", "Dati"]);
    expect(lead).toContain('href="#ref-1"');
    expect(html).not.toContain("Risposta");
    expect(html).toContain('id="detail-1"><summary><h3>Il metodo</h3></summary>');
    // The next heading closes the detail; under a ### it is one step lower.
    expect(html).toMatch(/Nascosto\.<\/p>\s*<\/div><\/details>\s*<h3>Aperto/);
    expect(html).toContain("<summary><h4>Un &lt;b&gt;caso");
    expect(detailMinutes).toBe(1);
  });

  it("warns only about a draft whose open text is too long", () => {
    const long = "parola ".repeat(4000);
    expect(readingProblem(`## A\n\n${long}`)).toContain("####");
    expect(readingProblem(`## A\n\n#### B\n\n${long}`)).toBeNull();
  });

  it("turns a table of prose into cards and lets the others scroll", () => {
    const prose = "Una frase abbastanza lunga da non stare in una colonna stretta.";
    const table = (cell: string) =>
      renderDossier(`| A | B & C | D |\n| --- | ---: | --- |\n| x | 1 | ${cell} |`, "it", () => "")
        .html;
    expect(table(prose)).toContain('<table class="stack">');
    expect(table(prose)).toContain('data-label="B &amp; C">1</td>');
    expect(table("2")).not.toContain("stack");
    // A long name with short values stays a table.
    const named = `| A | B | C |\n| --- | --- | --- |\n| ${prose} | 1 | 2 |`;
    expect(renderDossier(named, "it", () => "").html).not.toContain("stack");
  });

  it("keeps the first code of a group on the line of the word it supports", () => {
    const link = (n: number) => `<a class="cite" href="#ref-${n}">R${n}</a>`;
    expect(linkCitations("nel 2050 [R4] [R59].")).toBe(`nel 2050\u00a0${link(4)} ${link(59)}.`);
    expect(linkCitations("[R4] testo")).toBe(`${link(4)} testo`);
  });

  it("stops the zero line around the names of a chart with negative bars", () => {
    const bars = (value: number) =>
      figureHtml(
        {
          kind: "chart",
          type: "bar",
          title: "T",
          note: null,
          unit: "%",
          x: ["Un nome"],
          series: [{ name: "S", values: [value] }],
          sources: ["R1"],
        },
        0,
        "it",
        "",
      );
    expect(bars(-2)).toContain("fig-over");
    expect(bars(2)).not.toContain("fig-over");
  });
});

describe("preview of drafts", () => {
  const routes = async (command: string, environment: NodeJS.ProcessEnv = {}) => {
    const injectRoute = vi.fn();
    const setup = draftPreview(environment).hooks["astro:config:setup"] as unknown as (
      options: object,
    ) => void;
    setup({ command, injectRoute });
    return injectRoute.mock.calls.length;
  };

  it("exists only in the local development server", async () => {
    expect(await routes("dev")).toBe(1);
    for (const command of ["build", "preview", "sync"]) expect(await routes(command)).toBe(0);
    expect(await routes("dev", { CI: "true" })).toBe(0);
  });

  it("is not a page of the site and nothing else reads drafts", () => {
    const files = globSync("{src,web/src,web/astro.config.ts}/**/*.{ts,tsx,astro}").concat(
      "web/astro.config.ts",
    );
    const readers = files.filter(
      (file) =>
        !file.startsWith("web/src/preview/") && /preview\/|drafts\.ts/.test(importsOf(file)),
    );
    expect(readers).toEqual(["web/astro.config.ts"]);
    expect(globSync("web/src/pages/**/*preview*")).toEqual([]);
  });
});

describe("policy dossiers stay out of the automation", () => {
  const path = "content/articles/POL-0001.it.md";
  const change = (file: string) => [{ path: file, status: "A" as const, mode: "100644" }];

  it("changes only on policy/* branches, which change nothing else", () => {
    expect(checkPolicy("policy/POL-0001", change(path))).toEqual([]);
    for (const branch of ["research/article-x", "agent/publish-ART-0001", "agent/anything"])
      expect(checkPolicy(branch, change(path)).length, branch).toBeGreaterThan(0);
    expect(checkPolicy("policy/POL-0001", change("src/site/articles.ts"))).toHaveLength(1);
  });

  it("is never merged automatically", () => {
    const file = { path, status: "modified", blob: "" };
    for (const branch of ["research/article-x", "agent/publish-ART-0001", "policy/POL-0001"])
      expect(pathViolation(branch, [file]), branch).not.toBeNull();
  });

  it("can be updated after its release, with a new date", () => {
    const before = verified();
    const text = { body: "Un testo aggiornato." };
    const flags = (after: ArticleFile[]) => [
      ...diffArticles(before, after),
      ...articleReleaseFlags(
        "policy/POL-0001",
        before,
        after,
        () => null,
        () => [],
      ),
    ];
    expect(flags(verified(text)).map((f) => f.message)).toContain(
      "a published dossier that changes needs a new updated date",
    );
    const updated = flags(verified({ ...text, updated: "2026-12-02" }));
    expect(updated.filter((f) => f.severity === "error")).toEqual([]);
  });
});

describe("figures", () => {
  const block = (yaml: string, kind = "chart") => `\`\`\`${kind}\n${yaml}\n\`\`\``;
  const chart = (rest: string) => block(`title: T\nunit: u\nsources: [R1]\n${rest}`);
  const problems = (body: string) => figureProblems(body, (code) => code === "R1").join();

  it("refuses what would mislead or cannot be drawn", () => {
    expect(problems(chart("type: bar\nx: [a, b]\nseries: [{ name: s, values: [1] }]"))).toContain(
      "one value for each x",
    );
    expect(
      problems(chart("type: line\nx: [2020, 2019]\nseries: [{ name: s, values: [1, 2] }]")),
    ).toContain("increasing numbers");
    expect(
      problems(chart("type: area\nx: [1, 2]\nseries: [{ name: s, values: [1, null] }]")),
    ).toContain("no unknown");
    const flow = "title: T\nsources: [R2]\nlinks: [{ from: a, to: b }, { from: b, to: a }]";
    expect(problems(block(flow, "flow"))).toContain("loop");
    expect(problems(block(flow, "flow"))).toContain("unknown reference R2");
    expect(problems("```chart\ntitle: T")).toContain("not closed");
  });

  it("escapes every text of a figure and of the page", () => {
    const body = `## A & B\n\n${chart('type: line\nx: [1, 2]\nseries: [{ name: "<img src=x>", values: [1, 2] }]')}\n\nTesto [R1].`;
    const { html, sections } = renderDossier(body, "it", () => "/x.csv");
    expect(html).not.toContain("<img");
    expect(html).toContain('href="#ref-1"');
    expect(sections).toEqual([{ id: "section-1", title: "A & B" }]);
  });

  it("draws every kind without a broken coordinate", () => {
    const body = [
      chart("type: bar\nx: [a, b, c]\nseries: [{ name: s, values: [-5, 0, null] }]"),
      chart("type: line\nx: [1, 2, 3]\nseries: [{ name: s, values: [4, null, 4] }]"),
      chart(
        "type: area\nx: [1, 2]\nseries: [{ name: s, values: [0, 0] }, { name: z, values: [1, 2] }]",
      ),
      block(
        "title: T\nunit: u\nsources: [R1]\nlinks: [{ from: a, to: b, value: 1 }, { from: b, to: c, value: 1 }, { from: a, to: c, value: 3 }]",
        "flow",
      ),
    ].join("\n\n");
    expect(problems(body)).toBe("");
    const figures = dossierFigures(body);
    expect(figures).toHaveLength(4);
    for (const [i, figure] of figures.entries())
      expect(figureHtml(figure, i, "it", "/x.csv")).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("shows numbers to remember, the same in both languages", () => {
    const numbers = (value: number, label: string) =>
      block(
        `title: T\nsources: [R1]\nitems: [{ value: ${value}, after: "%", label: "${label}" }, { value: 2, label: b }]`,
        "numbers",
      );
    expect(problems(numbers(16.2, "a"))).toBe("");
    const [figure] = dossierFigures(numbers(16.2, "<b>"));
    if (!figure) throw new Error("no figure");
    expect(figureHtml(figure, 0, "it", "/x.csv")).toContain("16,2<small>%</small>");
    expect(figureHtml(figure, 0, "en", "/x.csv")).toContain("&lt;b&gt;");
    expect(sameFigures([figure], dossierFigures(numbers(16.2, "z")))).toBe(true);
    expect(sameFigures([figure], dossierFigures(numbers(16.3, "a")))).toBe(false);
  });

  it("shows the last value of every line, also when two are close", () => {
    const body = chart(
      "type: line\nx: [1, 2]\nseries: [{ name: s, values: [16.1, 13.7] }, { name: z, values: [14.2, 13.5] }]",
    );
    const [figure] = dossierFigures(body);
    if (!figure) throw new Error("no figure");
    const html = figureHtml(figure, 0, "it", "/x.csv");
    const plot = html.slice(0, html.indexOf("<details"));
    for (const value of ["13,7", "13,5"])
      expect(plot.split(`class="fig-value" text-anchor="start">${value}<`)).toHaveLength(4);
  });

  it("moves crowded labels apart, in order and inside the plot", () => {
    expect(spreadLabels([50, 10], 16, 0, 100)).toEqual([50, 10]);
    expect(spreadLabels([51, 49], 16, 0, 100)).toEqual([58, 42]);
    expect(spreadLabels([99, 100, 98], 16, 0, 100)).toEqual([84, 100, 68]);
    // Pushed into its neighbour, a group takes it along.
    const placed = spreadLabels([0, 1, 20], 16, 0, 100).sort((a, b) => a - b);
    expect((placed[1] ?? 0) - (placed[0] ?? 0)).toBeGreaterThanOrEqual(16);
    expect((placed[2] ?? 0) - (placed[1] ?? 0)).toBeGreaterThanOrEqual(16);
  });

  it("chooses round ticks that cover the data", () => {
    expect(niceTicks(0, 97, 5)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(0.1, 0.32, 4).at(-1)).toBeGreaterThanOrEqual(0.32);
  });

  it("turns figures into tables in the Markdown download", () => {
    const { article } = check(verified());
    const text = articleMarkdown(article, "it", buildReadModel(published), (p) => `https://x/${p}`);
    expect(text).not.toContain("```chart");
    expect(text).toContain("| Francia | 10 |");
    expect(text).toContain("seconda istanza dello stesso modello");
  });
});
