import { beforeAll, describe, expect, it } from "vitest";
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
import { dossierFingerprint, verificationMethod } from "../src/pipeline/policy-dossier.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { articleMarkdown, renderDossier, withheldReasons } from "../src/site/articles.ts";
import { figureHtml, niceTicks } from "../src/site/figures.ts";
import { publishedDataset } from "../src/site/publication.ts";
import { buildReadModel } from "../src/site/read-model.ts";
import { policyFiles } from "./helpers/policy-dossier.ts";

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
