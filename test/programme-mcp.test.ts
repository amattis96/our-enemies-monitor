import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHttpServer, HTTP_LIMITS } from "../packages/mcp/src/http.ts";
import { handleJsonRpcMessage } from "../packages/mcp/src/server.ts";
import { callMcpTool, MCP_TOOLS } from "../packages/mcp/src/tools.ts";
import { type CasePilot, readCasePilot } from "../src/editorial/cases.ts";
import { isNegativeCaveat } from "../src/editorial/inferences.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { createQueryEngine } from "../src/query/index.ts";
import { exportCommit, exportFiles, exportHistory } from "../src/site/exports.ts";
import { projectLaboratory } from "../src/site/laboratory.ts";
import { recordMarkdown } from "../src/site/markdown.ts";
import { eventPersonTexts, personTexts } from "../src/site/person-notices.ts";
import { publicationReport } from "../src/site/publication.ts";
import {
  buildReadModel,
  evidenceGraph,
  isParticipation,
  timelineItems,
} from "../src/site/read-model.ts";
import { leakedIds, withheldIdSet } from "../src/site/surface.ts";
import { orderTimeline, matches as siteMatches } from "../src/site/timeline.ts";

/**
 * N6: the same question, asked to the site (read model and projections used by
 * the pages), to the export files and to MCP, gives the same IDs. Questions run
 * on the real data, so a new record is covered on the day it arrives.
 */
const { dataset: canonical } = validateDataFiles(readDataFiles());
const report = publicationReport(canonical);
const site = buildReadModel(report.dataset, undefined, report.evaluated_on);
const files = new Map(exportFiles(report).map((f) => [f.path, f.text]));
const engine = createQueryEngine({ report });

// biome-ignore lint/suspicious/noExplicitAny: answers are read as untyped JSON, as a client does
type Json = any;
const exported = (path: string): Json => JSON.parse(files.get(path) ?? "null");
const pack = (id: string): Json => exported(`records/${id}.json`);
const call = (name: string, args: Record<string, unknown> = {}): Json => {
  const answer = callMcpTool(engine, name, args);
  return { isError: answer.isError, ...JSON.parse(answer.content[0]?.text ?? "{}") };
};
/** Every page of an answer. */
const all = (name: string, args: Record<string, unknown> = {}): Json[] => {
  const out: Json[] = [];
  for (let offset: number | null = 0; offset !== null; ) {
    const page = call(name, { ...args, offset, limit: 100 });
    out.push(...(Array.isArray(page.data) ? page.data : page.data.changes));
    expect(page.pagination.total).toBeGreaterThanOrEqual(out.length);
    offset = page.pagination.next_offset;
    if (offset === null) expect(out).toHaveLength(page.pagination.total);
  }
  return out;
};
const ids = (records: readonly { id: string }[]) => records.map((r) => r.id);
const sorted = (list: readonly string[]) => [...list].sort();
const first = <T>(list: readonly T[], what: string): T => {
  if (list[0] === undefined) throw new Error(`no ${what} in the public data`);
  return list[0];
};
const degree = (id: string) => site.relationshipsOf(id).length;
const byDegree = [...report.dataset.entities].sort(
  (a, b) => degree(b.id) - degree(a.id) || a.id.localeCompare(b.id),
);
const persons = byDegree.filter((e) => e.kind === "person");
const person = first(persons, "person");
const organization = first(
  byDegree.filter((e) => e.kind !== "person" && e.kind !== "state"),
  "organization",
);
const cited = first(
  site.events.filter((e) => site.relationshipsCiting(e.id).length > 0),
  "cited event",
);
const hypothesis = first(report.dataset.hypotheses, "hypothesis");
const search = (args: Record<string, unknown>) => ids(all("search_records", args));

type Question = { site: string[]; export: string[]; mcp: string[]; ordered?: boolean };
const collection = (name: keyof typeof report.dataset): Question => ({
  site: ids(site.dataset[name]),
  export: ids(exported(`${name}.json`)),
  mcp: search({ collections: [name] }),
});
const relationships = (test: (r: Json) => boolean, args: Record<string, unknown>): Question => ({
  site: ids(site.dataset.relationships.filter((r) => !site.isRestricted(r) && test(r))),
  export: ids(exported("relationships.json").filter(test)),
  mcp: ids(all("get_relations", args)),
});
const touches = (id: string) => (r: Json) => r.subject === id || r.object === id;
const timeline = (filters: { theme: string; from: number | null; to: number | null }) =>
  orderTimeline(
    timelineItems(site).filter((item) =>
      siteMatches(item, {
        ...filters,
        query: "",
        pending: true,
        metadata: false,
        order: "oldest",
      }),
    ),
    "oldest",
  );

const QUESTIONS: Record<string, () => Question> = {
  "which events are public": () => collection("events"),
  "which entities are public": () => collection("entities"),
  "which relationships are public": () => collection("relationships"),
  "which hypotheses are public": () => collection("hypotheses"),
  "which sources are public": () => collection("sources"),
  "which exposures are public": () => collection("exposures"),
  "events of a theme": () => ({
    site: ids(site.events.filter((e) => e.themes.includes("hybrid_sabotage"))),
    export: ids(exported("events.json").filter((e: Json) => e.themes.includes("hybrid_sabotage"))),
    mcp: search({ collections: ["events"], theme: "hybrid_sabotage" }),
  }),
  "events in a country": () => ({
    site: ids(site.events.filter((e) => e.places.includes("IT"))),
    export: ids(exported("events.json").filter((e: Json) => e.places.includes("IT"))),
    mcp: search({ collections: ["events"], place: "IT" }),
  }),
  "entities of a domain": () => ({
    site: ids(site.dataset.entities.filter((e) => e.domain === organization.domain)),
    export: ids(exported("entities.json").filter((e: Json) => e.domain === organization.domain)),
    mcp: search({ collections: ["entities"], domain: organization.domain }),
  }),
  "relationships at one evidence level": () =>
    relationships((r) => r.evidence_level === "E2", { evidence_level: "E2" }),
  "relationships of a class": () =>
    relationships((r) => r.relation_class === "event_participation", {
      relation_class: "event_participation",
    }),
  "relationships of a group, as in the network": () => ({
    site: ids(evidenceGraph(site).edges.filter((e) => e.group === "financial")),
    export: ids(exported("graph.json").edges.filter((e: Json) => e.group === "financial")),
    mcp: ids(all("get_relations", { relation_group: "financial" })),
  }),
  "relationships that are not mere participation": () => ({
    site: ids(site.dataset.relationships.filter((r) => !isParticipation(r))),
    export: ids(exported("graph.json").edges.filter((e: Json) => e.group !== "participation")),
    mcp: ids(all("get_relations", { include_participation: false })),
  }),
  "relationships of an organization": () =>
    relationships(touches(organization.id), { node_id: organization.id }),
  "relationships of a person": () => relationships(touches(person.id), { node_id: person.id }),
  "a person's profile": () => ({
    site: [
      person.id,
      ...ids(site.relationshipsOf(person.id)),
      ...ids(site.hypothesesOf(person.id)),
    ],
    export: [
      pack(person.id).record.id,
      ...pack(person.id).related.relationships,
      ...pack(person.id).related.hypotheses,
    ],
    mcp: call("get_entity", { id: person.id }).canonical_ids,
  }),
  "an event and the relationships that cite it": () => ({
    site: [cited.id, ...ids(site.relationshipsCiting(cited.id))],
    export: [
      cited.id,
      ...exported("relationships.json")
        .filter((r: Json) => r.relation_class !== "event_participation")
        .filter((r: Json) => r.events.includes(cited.id))
        .map((r: Json) => r.id),
    ],
    mcp: call("get_event", { id: cited.id }).canonical_ids,
  }),
  "sources of an event": () => ({
    site: cited.sources,
    export: exported("events.json").find((e: Json) => e.id === cited.id).sources,
    mcp: call("get_evidence", { id: cited.id }).data.source_ids,
  }),
  "timeline of a theme between two years": () => ({
    site: ids(timeline({ theme: "information_manipulation", from: 2022, to: 2025 })),
    export: sorted(
      exported("events.json")
        .filter(
          (e: Json) => e.record_type === "event" && e.themes.includes("information_manipulation"),
        )
        // The timeline reads the year in which an event starts.
        .filter((e: Json) => e.date.start >= "2022" && e.date.start < "2026")
        .map((e: Json) => e.id),
    ),
    mcp: ids(
      all("get_timeline", {
        theme: "information_manipulation",
        from: 2022,
        to: 2025,
        order: "oldest",
      }),
    ),
  }),
  "open questions, in the order of the Laboratory": () => {
    const isPerson = (id: string) => persons.some((p) => p.id === id);
    return {
      site: ids(projectLaboratory(site).open_questions),
      export: ids(
        exported("hypotheses.json").filter(
          (h: Json) => !isPerson(h.subject) && !isPerson(h.object),
        ),
      ),
      mcp: ids(all("get_open_questions")),
      ordered: true,
    };
  },
  "limits of a hypothesis": () => ({
    site: [hypothesis.id],
    export: [pack(hypothesis.id).record.id],
    mcp: call("get_counterevidence", { id: hypothesis.id })
      .data.filter((i: Json) => i.kind === "open_limit")
      .map((i: Json) => i.record_id),
  }),
  "caveats that limit an entity's relationships": () => {
    const read = exported("inferences.json").caveat_classifications.map(
      (c: Json) => c.relationship,
    );
    const denied = (r: Json) => r.person_claims?.some((c: Json) => c.denial === "recorded");
    const limits = (r: Json) => read.includes(r.id) || isNegativeCaveat(r) || denied(r);
    const entity = first(
      byDegree.filter((e) => site.relationshipsOf(e.id).filter(limits).length > 1),
      "entity with limiting caveats",
    );
    return {
      site: ids(site.relationshipsOf(entity.id).filter(limits)),
      export: ids(exported("relationships.json").filter(touches(entity.id)).filter(limits)),
      mcp: all("get_counterevidence", { id: entity.id })
        .filter((i) => i.kind === "limiting_caveat" || i.kind === "denial_on_record")
        .map((i) => i.record_id)
        // One relationship may carry both a denial and a limit.
        .filter((id, i, list) => list.indexOf(id) === i),
    };
  },
  "records changed in the archive": () => {
    const [from, to] = ["2026-11-30", "2026-12-20"];
    const open = new Set(Object.values(report.dataset).flatMap((list) => ids(list)));
    const touched = exportHistory()
      .filter((c) => c.date.slice(0, 10) > from && c.date.slice(0, 10) <= to)
      .flatMap((c) => c.records.filter((r) => r.status !== "removed"))
      .map((r) => r.id)
      .filter((id) => open.has(id));
    return {
      site: [...new Set(touched)],
      // The feed keeps the latest commits only: here it can confirm, not enumerate.
      export: [...new Set(touched)].filter((id) => files.has(`records/${id}.json`)),
      mcp: ids(all("compare_dates", { from, to })),
    };
  },
  "events that began between two days": () => {
    const inside = (e: Json) => e.record_type === "event" && e.date.start.startsWith("2025");
    return {
      site: ids(site.events.filter(inside)),
      export: ids(exported("events.json").filter(inside)),
      mcp: ids(
        all("compare_dates", { from: "2024-12-31", to: "2025-12-31", basis: "event_dates" }),
      ),
    };
  },
};

describe("the same question gives the same IDs on site, exports and MCP", () => {
  it("covers at least 20 questions", () => {
    expect(Object.keys(QUESTIONS).length).toBeGreaterThanOrEqual(20);
  });
  it.each(Object.entries(QUESTIONS))("%s", (_, ask) => {
    const answer = ask();
    expect(answer.site.length).toBeGreaterThan(0);
    expect(sorted(answer.mcp)).toEqual(sorted(answer.site));
    expect(sorted(answer.export)).toEqual(sorted(answer.site));
    if (answer.ordered) expect(answer.mcp).toEqual(answer.site);
  });
  it("gives the counts of index.json, withheld included", () => {
    const { projection } = exported("index.json");
    const { data } = call("get_coverage");
    expect(data.published_counts).toEqual(projection.published);
    expect(data.withheld_summary.by_collection).toEqual(projection.withheld);
  });
});

describe("withheld records", () => {
  const hidden = withheldIdSet(report.withheld, report.dataset);
  const UNKNOWN = "NO-SUCH-RECORD";
  const byId: [string, (id: string) => Record<string, unknown>][] = [
    ["get_entity", (id) => ({ id })],
    ["get_event", (id) => ({ id })],
    ["get_evidence", (id) => ({ id, depth: "full" })],
    ["get_counterevidence", (id) => ({ id })],
    ["get_relations", (id) => ({ node_id: id })],
    ["find_paths", (id) => ({ from: id, to: "RU" })],
    ["find_paths", (id) => ({ from: "RU", to: id })],
  ];
  // Every hidden person, and enough of each collection.
  const sample = [
    ...ids(report.hidden_persons),
    ...(["events", "entities", "relationships", "hypotheses", "sources"] as const).flatMap((name) =>
      ids(report.withheld.filter((w) => w.collection === name)).slice(0, 15),
    ),
  ];

  it("answer exactly like an ID that does not exist", () => {
    expect(sample.length).toBeGreaterThan(50);
    // The age of the data depends on the clock, not on the record.
    const answer = (tool: string, args: Record<string, unknown>, id: string) => {
      const { staleness: _staleness, ...rest } = call(tool, args);
      const text = JSON.stringify({
        ...rest,
        caveats: rest.caveats.filter((c: Json) => c.code !== "stale_projection"),
      });
      return text.replaceAll(id, "ID");
    };
    for (const [tool, args] of byId) {
      const unknown = answer(tool, args(UNKNOWN), UNKNOWN);
      for (const id of sample) expect(answer(tool, args(id), id), `${tool} ${id}`).toBe(unknown);
    }
  });
  it("are not suggested by a search, listed by a tool or counted in a total", () => {
    for (const id of sample) expect(search({ query: id }), id).not.toContain(id);
    for (const [tool, args] of [
      ["get_changes", {}],
      ["compare_dates", { from: "2026-01-01", to: "2026-12-31" }],
      ["get_open_questions", {}],
    ] as const)
      expect(leakedIds(all(tool, args), hidden), tool).toEqual([]);
  });
  it("include the editorial cases still to be reviewed, which the site does not show", () => {
    const pilot = readCasePilot();
    for (const c of pilot.cases.filter((x) => x.review.status === "needs_review"))
      expect(call("get_case", { id: c.id }).data).toEqual({ found: false });

    // Once a case is reviewed, only its reviewed claims come with it.
    const open = structuredClone(pilot) as CasePilot;
    const target = first(open.cases, "case");
    target.review.status = "reviewed";
    const [kept, ...rest] = open.claims.filter((c) => c.case === target.id);
    if (!kept) throw new Error("no claim");
    kept.review.status = "reviewed";
    expect(rest.length).toBeGreaterThan(0);
    const answer = createQueryEngine({ report, casePilot: open }).getCase(target.id);
    expect(answer?.data.claims.map((c) => c.id)).toEqual([kept.id]);
  });
});

describe("persons", () => {
  it("carry on MCP the notices of the site, on every public profile", () => {
    expect(persons.length).toBeGreaterThan(5);
    for (const p of persons) {
      const answer = call("get_entity", { id: p.id });
      const notices = answer.caveats
        .filter((c: Json) => c.code === "person_status")
        .map((c: Json) => c.text);
      for (const r of site.relationshipsOf(p.id))
        for (const text of personTexts(r, site))
          expect(notices).toContain(`${text.it} / ${text.en}`);
      expect(notices.length).toBeGreaterThan(0);
      // Nothing beyond the Markdown copy of the page and the public record.
      const page = recordMarkdown("entities", p.id, site) ?? "";
      for (const r of answer.data.relationships) expect(page, p.id).toContain(r.id);
      expect(answer.data.entity).toEqual(
        JSON.parse(JSON.stringify({ ...pack(p.id).record, provenance: undefined })),
      );
    }
  });
  it("are not described by a counterevidence answer without their status", () => {
    for (const p of persons) {
      const { data, caveats } = call("get_counterevidence", { id: p.id, limit: 100 });
      for (const item of data) {
        const r = site.dataset.relationships.find((x) => x.id === item.record_id);
        if (!r) continue;
        expect([r.caveat?.it, ...personTexts(r, site).map((t) => t.it)]).toContain(item.text.it);
        const told = caveats.filter((c: Json) => c.record_id === r.id);
        expect(told.length).toBeGreaterThanOrEqual(personTexts(r, site).length);
      }
    }
  });
  it("tied to an event keep their notice there too", () => {
    const event = first(
      site.events.filter((e) => eventPersonTexts(e.id, site).length > 0),
      "event with a person",
    );
    const told = call("get_event", { id: event.id }).caveats.map((c: Json) => c.text);
    for (const t of eventPersonTexts(event.id, site)) expect(told).toContain(`${t.it} / ${t.en}`);
  });
});

describe("every answer", () => {
  const ARGS: Record<string, Record<string, unknown>> = {
    get_entity: { id: organization.id },
    get_event: { id: cited.id },
    get_case: { id: "CASE-0001" },
    get_evidence: { id: hypothesis.id },
    find_paths: { from: "RU", to: organization.id },
    get_counterevidence: { id: hypothesis.id },
    compare_dates: { from: "2026-12-01", to: "2026-12-20" },
  };
  const { commit, commit_date } = exportCommit();
  it.each(MCP_TOOLS.map((t) => t.name))("%s carries revision, sources, limits, status", (name) => {
    const answer = call(name, ARGS[name]);
    expect(answer.isError).toBe(false);
    expect(answer.snapshot).toMatchObject({ commit, generated_at: commit_date });
    expect(answer.snapshot.commit).toBe(exported("index.json").commit);
    expect(answer.evaluated_on).toBe(report.evaluated_on);
    expect(Array.isArray(answer.sources)).toBe(true);
    expect(answer.caveats.length).toBeGreaterThan(0);
    expect(answer.verification.note.en).toBeTruthy();
    for (const id of answer.canonical_ids) {
      const status = answer.verification.records[id];
      // Only sources are published before review, as on the site.
      if (status === "needs_review") expect(site.source(id)?.id).toBe(id);
      if (files.has(`records/${id}.json`)) expect(status).toBe(pack(id).record.review.status);
      if (status) expect(answer.verification.labels[status].it).toBeTruthy();
    }
  });
  it("cites a registered snapshot only when it is the commit being read", () => {
    expect(engine.snapshot.snapshot_id === null || engine.snapshot.commit === commit).toBe(true);
  });
});

describe("compare_dates", () => {
  const history = [
    { sha: "c3", date: "2026-12-03T00:00:00Z", subject: "c", records: [touch("modified")] },
    { sha: "c2", date: "2026-12-02T23:59:59Z", subject: "b", records: [touch("modified")] },
    { sha: "c1", date: "2026-12-01T12:00:00Z", subject: "a", records: [touch("added")] },
  ];
  function touch(status: "added" | "modified") {
    return { collection: "events" as const, id: cited.id, status };
  }
  const compare = (from: string, to: string) =>
    createQueryEngine({ report, history }).compareDates({ from, to }).data;
  it("counts the last day and not the first", () => {
    expect(compare("2026-11-30", "2026-12-02").changes).toEqual([
      expect.objectContaining({ change: "added", commits: ["c1", "c2"] }),
    ]);
    expect(compare("2026-12-01", "2026-12-02")).toMatchObject({
      totals: { added: 0, modified: 1 },
      changes: [{ commits: ["c2"] }],
    });
    expect(compare("2026-12-03", "2026-12-04").changes).toEqual([]);
  });
  it("refuses an empty or reversed interval and a partial date", () => {
    for (const args of [
      { from: "2026-12-02", to: "2026-12-02" },
      { from: "2026-12-03", to: "2026-12-02" },
      { from: "2026-12", to: "2026-12-20" },
      { from: "2026-02-30", to: "2026-12-20" },
    ])
      expect(call("compare_dates", args).isError).toBe(true);
  });
});

describe("HTTP transport", () => {
  const server = createHttpServer({ engine, allowedOrigins: ["https://client.example"] });
  let url = "";
  beforeAll(async () => {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
  });
  afterAll(() => server.close());
  const post = (body: string, headers: Record<string, string> = {}) =>
    fetch(url, { method: "POST", body, headers });
  const rpc = (method: string, params = {}, id: number | undefined = 1) =>
    JSON.stringify({ jsonrpc: "2.0", id, method, params });

  it("gives the same answer as stdio", async () => {
    const message = JSON.parse(rpc("tools/call", { name: "get_methodology", arguments: {} }));
    const response = await post(JSON.stringify(message));
    expect(response.status).toBe(200);
    const [http, stdio] = [await response.json(), handleJsonRpcMessage(engine, message)] as Json[];
    const data = (answer: Json) => JSON.parse(answer.result.content[0].text).data;
    expect(data(http)).toEqual(data(stdio));
  });
  it("negotiates the version and accepts notifications", async () => {
    for (const [asked, given] of [
      ["2024-11-05", "2024-11-05"],
      ["2025-06-18", "2025-06-18"],
      ["1999-01-01", "2025-06-18"],
    ]) {
      const answer = (await (
        await post(rpc("initialize", { protocolVersion: asked }))
      ).json()) as Json;
      expect(answer.result.protocolVersion).toBe(given);
    }
    const note = JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect((await post(note)).status).toBe(202);
  });
  it("refuses other origins, methods, paths, versions, sizes and invalid JSON", async () => {
    const ping = rpc("ping");
    expect((await post(ping, { origin: "https://evil.example" })).status).toBe(403);
    expect((await post(ping, { origin: "https://client.example" })).status).toBe(200);
    expect((await fetch(url)).status).toBe(405);
    expect((await fetch(url.replace("/mcp", "/"), { method: "POST" })).status).toBe(404);
    expect((await post(ping, { "mcp-protocol-version": "1999-01-01" })).status).toBe(400);
    expect((await post("{")).status).toBe(400);
    expect((await post(" ".repeat(HTTP_LIMITS.bodyBytes + 1))).status).toBe(413);
  });
});
