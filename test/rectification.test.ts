import { expect, it } from "vitest";
import { MCP_TOOLS } from "../packages/mcp/src/tools.ts";
import { readArticleFiles, validateArticleFiles } from "../src/pipeline/articles.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { createQueryEngine } from "../src/query/index.ts";
import { readRetractionRegister } from "../src/retractions/register.ts";
import { publishedArticles } from "../src/site/articles.ts";
import { exportFiles } from "../src/site/exports.ts";
import { recordMarkdown } from "../src/site/markdown.ts";
import { type PublicationReport, publicationReport } from "../src/site/publication.ts";
import { buildReadModel, evidenceGraph } from "../src/site/read-model.ts";

/**
 * One correction, every surface (programme A7). The acquittal of a person is
 * followed in test/person-surfaces.test.ts; here the decisive source of an
 * event is withdrawn. If a surface still tells the old state, this fails.
 */
const { dataset } = validateDataFiles(readDataFiles());
const { articles } = validateArticleFiles(readArticleFiles(), dataset);
const before = publicationReport(dataset);
const shown = publishedArticles(articles, before.dataset, before.hidden_persons);

/** A public event with an external source, told by a relationship and an article. */
const subject = (() => {
  // The graph omits some relationships: an event told only by those proves nothing here.
  const graph = JSON.stringify(
    evidenceGraph(buildReadModel(before.dataset, undefined, before.evaluated_on)),
  );
  for (const event of before.dataset.events) {
    const source = event.sources.find((id) => id.startsWith("WEB-EXT-"));
    const linked = new RegExp(`\\b${event.id}\\b`).test(graph);
    const article = shown.find((a) => a.links.events.includes(event.id));
    if (source && linked && article && event.title.en) return { event, source, article };
  }
  throw new Error("no public event told by a relationship and an article");
})();

function surfaces(report: PublicationReport): Record<string, string> {
  const model = buildReadModel(report.dataset, undefined, report.evaluated_on);
  const visible = publishedArticles(articles, report.dataset, report.hidden_persons);
  const history = [
    {
      sha: "a".repeat(40),
      date: "2026-12-30",
      subject: "fix(data): correct a record",
      records: [
        { collection: "events" as const, id: subject.event.id, status: "modified" as const },
      ],
    },
  ];
  const files = exportFiles(report, undefined, undefined, undefined, history, visible).filter(
    (f) => f.path !== "withheld.json" && !f.path.startsWith("schemas/"),
  );
  const pick = (test: (path: string) => boolean) =>
    files
      .filter((f) => test(f.path))
      .map((f) => `${f.path}\n${f.text}`)
      .join("\n");
  const engine = createQueryEngine({ report, history });
  const ask = (name: string, args: Record<string, unknown>) => {
    const tool = MCP_TOOLS.find((t) => t.name === name);
    if (!tool) throw new Error(`missing tool ${name}`);
    return JSON.stringify(tool.execute(engine, args));
  };
  const { it: italian, en: english } = subject.event.title;
  return {
    page: recordMarkdown("events", subject.event.id, model) ?? "",
    events: JSON.stringify(model.dataset.events.map((e) => [e.id, e.title.it])),
    translations: JSON.stringify(model.dataset.events.map((e) => [e.id, e.title.en])),
    articles: visible.map((a) => `${a.id} ${a.links.events.join(" ")}`).join("\n"),
    graph: JSON.stringify(evidenceGraph(model)),
    feed: pick((p) => p.endsWith(".feed.json")),
    "json export": pick((p) => p === "events.json"),
    "csv export": pick((p) => p === "events.csv"),
    // `provenance` quotes the immutable original rows: it is history, not the current state.
    "record packages": files
      .filter((f) => f.path.startsWith("records/"))
      .map((f) =>
        JSON.stringify(JSON.parse(f.text), (key, value) =>
          key === "provenance" ? undefined : value,
        ),
      )
      .join("\n"),
    mcp: ask("get_event", { id: subject.event.id }),
    search: `${ask("search_records", { query: italian })}${ask("search_records", { query: english ?? italian })}`,
  };
}

const old = surfaces(before);
const now = surfaces(publicationReport(dataset, undefined, new Set([subject.source])));

it.each(Object.keys(old))("%s stops telling an event whose source was withdrawn", (name) => {
  expect(old[name], "the event was told before").toContain(subject.event.id);
  const { it: italian, en: english } = subject.event.title;
  if (name === "mcp") expect(now[name]).not.toContain(JSON.stringify(italian).slice(1, -1));
  else expect(now[name]).not.toMatch(new RegExp(`\\b${subject.event.id}\\b`));
  if (english) expect(now[name]).not.toContain(JSON.stringify(english).slice(1, -1));
});

it("keeps the canonical record: a correction never deletes history", () => {
  expect(dataset.events.some((e) => e.id === subject.event.id)).toBe(true);
});

it("tells corrections without the names of withheld persons", () => {
  const names = before.hidden_persons.flatMap((p) => p.name.it.split(" ").at(-1) ?? []);
  for (const entry of readRetractionRegister().entries) {
    const text = JSON.stringify([entry.reason, entry.public_notice]);
    expect(names.filter((name) => text.includes(name))).toEqual([]);
  }
});
