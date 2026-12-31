import { beforeAll, describe, expect, it } from "vitest";
import { Article, ArticleFrontMatterIt, type Dataset } from "../src/model/index.ts";
import { articleMentionWarnings } from "../src/pipeline/article-links.ts";
import {
  type ArticleFile,
  articleSourceHash,
  articleTargetHash,
  bodyProblems,
  readArticleFiles,
  splitFrontMatter,
  summaryProblem,
  validateArticleFiles,
} from "../src/pipeline/articles.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import {
  articleBacklinks,
  articleLanguages,
  articleMarkdown,
  loadPublishedArticles,
  plainSummary,
  publicationIssues,
  publishedArticles,
  renderArticleHtml,
  withheldReasons,
} from "../src/site/articles.ts";
import { publishedDataset } from "../src/site/publication.ts";
import { buildReadModel } from "../src/site/read-model.ts";

let raw: Dataset;
let published: Dataset;
beforeAll(() => {
  raw = validateDataFiles(readDataFiles()).dataset;
  published = publishedDataset(raw);
});

type ItOptions = {
  id?: string;
  fixture?: boolean;
  title?: string;
  status?: "needs_review" | "ai_verified" | "reviewed";
  notes?: string[];
  kind?: "human" | "ai" | "fixture";
  events?: string[];
  entities?: string[];
  hypotheses?: string[];
  sources?: string[];
  body?: string;
};

/** A minimal valid real (non-fixture) Italian article file, with overrides. */
function italianFile(options: ItOptions = {}): ArticleFile {
  const {
    id = "ART-0001",
    fixture = false,
    title = "Titolo di prova",
    status = "reviewed",
    notes = [],
    kind = "ai",
    events = ["TL-0001"],
    entities = ["RU"],
    hypotheses = [],
    sources = ["S06"],
    body = "## Sezione\n\nTesto.",
  } = options;
  const list = (ids: string[]) => `[${ids.join(", ")}]`;
  const text = `---
id: ${id}
lang: it
fixture: ${fixture}
title: ${JSON.stringify(title)}
summary: "Sommario."
date: "2026-11-12"
updated: null
generated_by: { kind: ${kind}, tool: "test", run_date: null }
links:
  events: ${list(events)}
  entities: ${list(entities)}
  relationships: []
  hypotheses: ${list(hypotheses)}
references:
${sources.map((s) => `  - source: ${s}`).join("\n")}
review: { status: ${status}, notes: ${JSON.stringify(notes)} }
---
${body}
`;
  return { path: `content/articles/${id}.it.md`, text };
}

function englishFile(id: string, hash: string, title = "Test title"): ArticleFile {
  return {
    path: `content/articles/${id}.en.md`,
    text: `---
id: ${id}
lang: en
title: ${JSON.stringify(title)}
summary: "Summary."
translation: { status: machine, source_hash: "${hash}", target_hash: "${articleTargetHash({ title, summary: "Summary.", body: "## Section\n\nText." })}" }
---
## Section

Text.
`,
  };
}

const errorsOf = (files: ArticleFile[]) =>
  validateArticleFiles(files, raw).issues.filter((issue) => issue.severity === "error");

describe("article schema", () => {
  it("parses the canonical Italian front matter", () => {
    const split = splitFrontMatter(italianFile().text);
    expect(split?.body).toBe("## Sezione\n\nTesto.");
    const parsed = ArticleFrontMatterIt.safeParse(split?.data);
    expect(parsed.success).toBe(true);
  });

  it("requires at least one reference and a full publication date", () => {
    const split = splitFrontMatter(italianFile().text);
    const data = split?.data as Record<string, unknown>;
    expect(ArticleFrontMatterIt.safeParse({ ...data, references: [] }).success).toBe(false);
    expect(ArticleFrontMatterIt.safeParse({ ...data, date: "2026-11" }).success).toBe(false);
    expect(ArticleFrontMatterIt.safeParse({ ...data, fixture: undefined }).success).toBe(false);
  });

  it("never accepts imported_unreviewed articles", () => {
    const { articles } = validateArticleFiles([italianFile()], raw);
    const article = articles[0];
    expect(article).toBeDefined();
    const bad = { ...article, review: { status: "imported_unreviewed", notes: [] } };
    expect(Article.safeParse(bad).success).toBe(false);
  });

  it("validates every article in content/articles", () => {
    const { articles, issues } = validateArticleFiles(readArticleFiles(), raw);
    expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
    expect(publicationIssues(articles, published)).toEqual([]);
    expect(articles.length).toBeGreaterThan(0);
  });

  it("keeps fixtures unmistakable: flag, ID, title prefix and status agree", () => {
    expect(errorsOf([italianFile({ id: "ART-DEMO-009" })]).map((e) => e.message)).toContain(
      "fixture: true is required exactly for ART-DEMO-NNN IDs",
    );
    expect(errorsOf([italianFile({ fixture: true })]).map((e) => e.message)).toContain(
      "fixture: true is required exactly for ART-DEMO-NNN IDs",
    );
    const fixture = { id: "ART-DEMO-009", fixture: true, kind: "fixture" as const };
    const messages = errorsOf([italianFile({ ...fixture, title: "Prova" })]).map((e) => e.message);
    expect(messages).toContain('fixture title (it) must start with "DEMO / TEST"');
    expect(messages).toContain("a fixture can never be reviewed");
    expect(
      errorsOf([italianFile({ ...fixture, title: "DEMO / TEST — x", status: "needs_review" })]),
    ).toEqual([]);
    expect(errorsOf([italianFile({ kind: "fixture" })]).map((e) => e.message)).toContain(
      "generated_by.kind: fixture is reserved for fixtures",
    );
    for (const article of validateArticleFiles(readArticleFiles(), raw).articles) {
      expect(article.fixture).toBe(article.id.startsWith("ART-DEMO-"));
      if (article.fixture) {
        expect(article.title.it.startsWith("DEMO / TEST")).toBe(true);
        if (article.title.en) expect(article.title.en.startsWith("DEMO / TEST")).toBe(true);
      }
    }
  });

  it("rejects raw HTML and level-1 headings in the body", () => {
    expect(bodyProblems('<script>alert("x")</script>')).toContain("raw HTML is not allowed");
    expect(bodyProblems("# Title")).toContain("level-1 heading in body (start sections at ##)");
    expect(bodyProblems("Se a < b allora")).toEqual([]);
    expect(errorsOf([italianFile({ body: "<div>x</div>" })]).map((e) => e.message)).toContain(
      "raw HTML is not allowed",
    );
  });
});

describe("article reference resolution", () => {
  it("reports unknown events, entities, hypotheses and sources", () => {
    const messages = errorsOf([
      italianFile({
        events: ["TL-9999"],
        entities: ["NOPE"],
        hypotheses: ["H99"],
        sources: ["S99"],
      }),
    ]).map((e) => e.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        "links.events: unknown ID TL-9999",
        "links.entities: unknown ID NOPE",
        "links.hypotheses: unknown ID H99",
        "references: unknown source S99",
      ]),
    );
  });

  it("matches file names, ids and the Italian original", () => {
    const renamed = { ...italianFile(), path: "content/articles/ART-0002.it.md" };
    expect(errorsOf([renamed]).map((e) => e.message)).toContain(
      "front matter id ART-0001 does not match file name",
    );
    expect(errorsOf([englishFile("ART-0001", "0000000000000000")]).map((e) => e.message)).toContain(
      "English translation without the canonical Italian file",
    );
  });

  it("rejects an English-only body edit", () => {
    const itFile = italianFile();
    const itSplit = splitFrontMatter(itFile.text);
    const front = ArticleFrontMatterIt.parse(itSplit?.data);
    const hash = articleSourceHash({ ...front, body: itSplit?.body ?? "" });
    const en = englishFile("ART-0001", hash);
    en.text += "\nChanged.\n";
    expect(errorsOf([itFile, en]).map((issue) => issue.message)).toContainEqual(
      expect.stringContaining("target hash"),
    );
  });

  it("checks the English source hash against the Italian text", () => {
    const it = italianFile();
    const split = splitFrontMatter(it.text);
    const front = ArticleFrontMatterIt.parse(split?.data);
    const hash = articleSourceHash({ ...front, body: split?.body ?? "" });
    expect(errorsOf([it, englishFile("ART-0001", hash)])).toEqual([]);
    expect(
      errorsOf([it, englishFile("ART-0001", "0000000000000000")]).map((e) => e.message),
    ).toEqual([
      "English translation is stale: the Italian text changed (re-translate or remove it)",
    ]);
  });
});

describe("article publication gate", () => {
  const parse = (options: ItOptions) => {
    const { articles } = validateArticleFiles([italianFile(options)], raw);
    const article = articles[0];
    if (!article) throw new Error("article did not parse");
    return article;
  };

  it("publishes reviewed articles that link only public records", () => {
    const article = parse({});
    expect(withheldReasons(article, published)).toEqual([]);
    expect(publishedArticles([article], published)).toEqual([article]);
  });

  it("withholds needs_review articles that are not fixtures", () => {
    const article = parse({ status: "needs_review" });
    expect(withheldReasons(article, published)).toEqual(["review status needs_review"]);
    expect(publishedArticles([article], published)).toEqual([]);
  });

  it("publishes AI-verified articles with traceable C review, without claiming human approval", () => {
    const article = parse({
      status: "ai_verified",
      notes: [
        "AI-Verification: Task C; reviewed_head=0123456789abcdef0123456789abcdef01234567; date=2026-11-15; basis=Primary source and contrary evidence verified",
      ],
    });
    expect(withheldReasons(article, published)).toEqual([]);
    expect(publishedArticles([article], published)).toEqual([article]);
    const exportText = articleMarkdown(
      article,
      "it",
      buildReadModel(published),
      () => "https://example.org/",
    );
    expect(exportText).toContain("review_status: ai_verified");
    expect(exportText).toContain("non approvazione umana");
  });

  it("blocks an AI publication with no structured C provenance or withheld linked records", () => {
    expect(
      errorsOf([italianFile({ status: "ai_verified" })]).map((issue) => issue.message),
    ).toContain("ai_verified requires a structured AI-Verification: Task C note");
    const article = parse({
      status: "ai_verified",
      notes: [
        "AI-Verification: Task C; reviewed_head=0123456789abcdef0123456789abcdef01234567; date=2026-11-15; basis=Primary source and contrary evidence verified",
      ],
      events: ["TL-0001", "EXT-005"],
    });
    expect(withheldReasons(article, published)).toContain(
      "links.events: EXT-005 is withheld from the public site",
    );
    expect(publishedArticles([article], published)).toEqual([]);
  });

  it("shows needs_review fixtures, which must carry the test banner", () => {
    const fixture = parse({
      id: "ART-DEMO-009",
      fixture: true,
      kind: "fixture",
      title: "DEMO / TEST — x",
      status: "needs_review",
    });
    expect(publishedArticles([fixture], published)).toEqual([fixture]);
  });

  it("never leaks a withheld record through an article", () => {
    // EXT-005 is a Fonte_09 candidate: in Git, withheld from the site.
    expect(raw.events.some((event) => event.id === "EXT-005")).toBe(true);
    expect(published.events.some((event) => event.id === "EXT-005")).toBe(false);
    const article = parse({ events: ["TL-0001", "EXT-005"] });
    expect(withheldReasons(article, published)).toEqual([
      "links.events: EXT-005 is withheld from the public site",
    ]);
    expect(publishedArticles([article], published)).toEqual([]);
    expect(articleBacklinks(publishedArticles([article], published)).has("TL-0001")).toBe(false);

    const fixture = parse({
      id: "ART-DEMO-009",
      fixture: true,
      kind: "fixture",
      title: "DEMO / TEST — x",
      status: "needs_review",
      events: ["EXT-005"],
    });
    expect(publicationIssues([fixture], published).map((issue) => issue.message)).toEqual([
      "fixture links a withheld record (links.events: EXT-005 is withheld from the public site)",
    ]);
    expect(() => loadPublishedArticles(raw, [italianFile({ events: ["TL-9999"] })])).toThrow(
      /unknown ID TL-9999/,
    );
  });

  it("builds back-links only from public articles", () => {
    const visible = parse({});
    const hidden = parse({ id: "ART-0002", status: "needs_review", entities: ["GRU"] });
    const links = articleBacklinks(publishedArticles([visible, hidden], published));
    expect(links.get("TL-0001")).toEqual([visible]);
    expect(links.get("RU")).toEqual([visible]);
    expect(links.has("GRU")).toBe(false);
  });
});

describe("article introductions", () => {
  it("shows plain text: no codes in brackets, no Markdown marks", () => {
    expect(plainSummary("La firma (`EXT-105`) e i casi (`EXT-049`, `TL-0070`), poi.")).toBe(
      "La firma e i casi, poi.",
    );
    expect(plainSummary("Il testo *enrolled* di `S. 6088` (`H.R. 8170`).")).toBe(
      "Il testo enrolled di S. 6088 (H.R. 8170).",
    );
  });

  it("warns about codes and length", () => {
    expect(summaryProblem("Una sintesi chiara.")).toBeNull();
    expect(summaryProblem("La firma (`EXT-105`).")).toContain("codes");
    expect(summaryProblem("parola ".repeat(41))).toContain("41 words");
  });
});

describe("article rendering and Markdown export", () => {
  const url = (path: string, lang: string) =>
    `https://example.org/oem/${lang === "it" ? "" : `${lang}/`}${path}`;

  it("renders Markdown safely", () => {
    const html = renderArticleHtml(
      "## A\n\n| x | y |\n| --- | --- |\n| 1 | 2 |\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1))",
    );
    expect(html).toContain("<h2>A</h2>");
    expect(html).toContain("<table>");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("javascript:");
  });

  it("exports a standalone Markdown file for each approved article language", () => {
    const model = buildReadModel(published);
    // The export format, not the publication decision: ART-0001 may be withheld.
    const { articles } = validateArticleFiles(readArticleFiles(), raw);
    const article = articles.find((item) => item.id === "ART-0001");
    if (!article) throw new Error("ART-0001 missing");
    expect(articleLanguages(article)).toEqual(["it", "en"]);

    const it = articleMarkdown(article, "it", model, url);
    expect(it.startsWith("---\nid: ART-0001\nlang: it\n")).toBe(true);
    expect(it).toContain("fixture: false");
    expect(it).toContain("review_status: reviewed");
    expect(it).toContain("canonical_url: https://example.org/oem/articles/ART-0001/");
    expect(it).toContain(`# ${article.title.it}`);
    expect(it).toContain(article.body.it);
    expect(it).toContain("## Riferimenti\n\n");
    expect(it).toContain("https://example.org/oem/sources/S01/");
    expect(it).toContain("- Evento TL-0015: ");
    expect(it).toContain("https://example.org/oem/events/TL-0015/");
    expect(it.endsWith("\n")).toBe(true);

    const en = articleMarkdown(article, "en", model, url);
    expect(en).toContain("lang: en");
    expect(en).toContain("translation_status: machine");
    expect(en).toContain("Machine translation from Italian, not yet reviewed.");
    expect(en).toContain("## References");
    expect(en).toContain("https://example.org/oem/en/events/TL-0015/");

    const { articles: synthetic } = validateArticleFiles([italianFile({ id: "ART-9998" })], raw);
    const italianOnly = synthetic[0];
    if (!italianOnly) throw new Error("synthetic Italian-only article missing");
    expect(articleLanguages(italianOnly)).toEqual(["it"]);
    expect(() => articleMarkdown(italianOnly, "en", model, url)).toThrow(/no en text/);
  });

  it("formats external URL references with access dates", () => {
    const model = buildReadModel(published);
    const article = loadPublishedArticles(raw).find((item) => item.id === "ART-0002");
    if (!article) throw new Error("approved ART-0002 missing");
    const output = articleMarkdown(article, "en", model, url);
    expect(output).toContain("Joint investigation team disrupts group using self-igniting parcels");
    expect(output).toContain(
      "https://www.eurojust.europa.eu/news/joint-investigation-team-disrupts-group-using-self-igniting-parcels-terrorist-attacks",
    );
    expect(output).toContain("accessed 2026-11-13");
    expect(output).toContain("https://example.org/oem/en/entities/GRU/");
  });
});

describe("editorial missing-link diagnostics", () => {
  it("matches full Unicode token boundaries and ignores short IDs", () => {
    const article = validateArticleFiles(readArticleFiles(), raw).articles.find(
      (a) => a.id === "ART-0002",
    );
    const entity = published.entities[0];
    const relation = published.relationships.find((r) => r.events.length > 0);
    if (!article || !entity || !relation) throw new Error("fixture unavailable");
    const dataset = {
      ...published,
      entities: [
        { ...entity, id: "GRU", name: { it: "Nome Inusuale", en: "Unusual Name" } },
        { ...entity, id: "RU", name: { it: "Nome Differente", en: "Different Name" } },
      ],
      relationships: [{ ...relation, subject: "GRU", object: "RU" }],
    };
    const text = (body: string) => ({
      ...article,
      title: { it: "Titolo" },
      summary: { it: "Sommario" },
      body: { it: body },
      links: { events: [], relationships: [], hypotheses: [], entities: [] },
    });
    expect(articleMentionWarnings(text("GRUppo RU"), dataset)).toEqual([]);
    expect(articleMentionWarnings(text("(GRU)"), dataset)).toEqual(["GRU"]);
    expect(articleMentionWarnings(text("nome inusuale"), dataset)).toEqual(["GRU"]);
  });
  it("warns on the original ART-0002 despite entity links, and preserves public backlinks after correction", () => {
    const files = readArticleFiles();
    const original = files.map((f) =>
      f.path.endsWith("ART-0002.it.md")
        ? {
            ...f,
            text: f.text
              .replace("events: [TL-0064]", "events: []")
              .replace("hypotheses: [H02]", "hypotheses: []"),
          }
        : f,
    );
    const result = validateArticleFiles(original, raw);
    expect(
      result.issues.some(
        (issue) =>
          issue.severity === "warning" &&
          issue.file.includes("ART-0002") &&
          issue.message.includes("GRU"),
      ),
    ).toBe(true);
    const corrected = validateArticleFiles(files, raw);
    expect(corrected.issues.filter((issue) => issue.file.includes("ART-0002"))).toEqual([]);
    const articles = publishedArticles(corrected.articles, published);
    expect(articles.map((a) => a.id)).toEqual(expect.arrayContaining(["ART-0002", "ART-0003"]));
    const backlinks = articleBacklinks(articles);
    expect(backlinks.get("TL-0064")?.map((a) => a.id)).toContain("ART-0002");
    expect(backlinks.get("H02")?.map((a) => a.id) ?? []).not.toContain("ART-0002");
  });
});
