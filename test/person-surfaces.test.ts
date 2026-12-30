import { describe, expect, it, vi } from "vitest";
import { MCP_TOOLS } from "../packages/mcp/src/tools.ts";
import type { PersonClaim } from "../src/model/index.ts";
import { checkPersons, namesAny } from "../src/persons/gate.ts";
import { readDataFiles } from "../src/pipeline/load.ts";
import { validateDataFiles } from "../src/pipeline/validate.ts";
import { createQueryEngine } from "../src/query/index.ts";
import { withheldReasons } from "../src/site/articles.ts";
import { exportFiles, neutralHistory } from "../src/site/exports.ts";
import { recordMarkdown } from "../src/site/markdown.ts";
import { isSearchExcluded, searchExcludedPages } from "../src/site/page-metadata.ts";
import {
  PERSON_NOTICE,
  personCheckQueue,
  personNotices,
  profileChecks,
} from "../src/site/person-notices.ts";
import { publicationReport, publicRegistry } from "../src/site/publication.ts";
import { buildReadModel, evidenceGraph } from "../src/site/read-model.ts";
import { roleMatrix } from "../src/site/roles.ts";
import { buildCyberStixBundle } from "../src/site/stix.ts";

const TODAY = "2026-12-29";
const { dataset: canonical } = validateDataFiles(readDataFiles());
/** Baseline relationships before their fields were recorded, so that each case sets its own. */
const raw = {
  ...canonical,
  relationships: canonical.relationships.map((r) =>
    r.review.status === "imported_unreviewed" ? { ...r, person_claims: undefined } : r,
  ),
};
const kinds = new Map(raw.entities.map((e) => [e.id, e.kind]));
const isPerson = (id: string) => kinds.get(id) === "person";
const baseline = publicationReport(raw, undefined, undefined, TODAY);

/** The public person with fewest relationships whose name a linked public event tells. */
const subject = (() => {
  const found = baseline.dataset.entities
    .filter((e) => e.kind === "person")
    .flatMap((person) => {
      const own = baseline.dataset.relationships.filter((r) =>
        [r.subject, r.object].includes(person.id),
      );
      const linked = own.flatMap((r) => [r.subject, r.object, ...r.events]);
      const names = namesAny([person]);
      const event = baseline.dataset.events.find(
        (e) => linked.includes(e.id) && names(`${e.title.it} ${e.description.it}`),
      );
      return event ? [{ person, own: own.map((r) => r.id), event: event.id }] : [];
    })
    .sort((a, b) => a.own.length - b.own.length)[0];
  if (!found) throw new Error("no suitable person in the public data");
  return found;
})();
const { person, own: OWN } = subject;
const ID = OWN[0] as string;

const claim = (extra: Partial<PersonClaim> = {}): PersonClaim => ({
  id: person.id,
  role: "judicial_subject",
  legal_status: "convicted_final",
  asserted_by: "Example Court",
  link_origin: "source_stated",
  basis: "official_act",
  independent_origins: 1,
  act_date: "2025-01-10",
  act_wording: "offence as worded in the act",
  jurisdiction: "FI",
  identity: "confirmed",
  name_as_published: true,
  denial: "none_found",
  minor_or_relative: false,
  checked_at: "2026-12-20",
  proposer: "google/gemini-3-pro",
  verifier: "anthropic/claude-opus-5-6",
  objection: "none",
  ...extra,
});

/** The public data with the same statement recorded on every relationship of the person. */
function simulate(extra: Partial<PersonClaim>, only: readonly string[] = OWN) {
  const dataset = structuredClone(raw);
  for (const r of dataset.relationships) {
    if (!OWN.includes(r.id)) continue;
    const fields = only.includes(r.id) ? extra : {};
    r.person_claims = [r.subject, r.object].filter(isPerson).map((id) => claim({ ...fields, id }));
  }
  const report = publicationReport(dataset, undefined, undefined, TODAY);
  const model = buildReadModel(report.dataset, undefined, TODAY);
  return { dataset, report, model, files: exportFiles(report) };
}
/** The person's statements are not cyber: the STIX bundle needs their class changed. */
const cyber = (report: ReturnType<typeof publicationReport>) => ({
  ...report,
  dataset: {
    ...report.dataset,
    relationships: report.dataset.relationships.map((r) =>
      OWN.includes(r.id) ? { ...r, relation_class: "technical" as const } : r,
    ),
  },
});
const engineOf = (s: ReturnType<typeof simulate>) =>
  createQueryEngine({ report: s.report, history: [] });
const publicRelationship = (s: ReturnType<typeof simulate>) => {
  const r = s.model.dataset.relationships.find((x) => x.id === ID);
  if (!r) throw new Error("not public");
  return r;
};

describe("pending records", () => {
  it("keeps original records visible with a notice and out of search engines", () => {
    const model = buildReadModel(baseline.dataset, undefined, TODAY);
    const r = model.dataset.relationships.find((x) => x.id === ID);
    expect(r && personNotices(r, model)).toEqual([{ kind: "pending", ...PERSON_NOTICE.pending }]);
    expect(isSearchExcluded(person, model)).toBe(true);
    expect(personCheckQueue(model, TODAY).items).toEqual([]);
    expect(personCheckQueue(model, TODAY).pending).toBeGreaterThan(0);
  });
  it("holds a record that is not original and has no claim, or misses one person", () => {
    const r = structuredClone(baseline.dataset.relationships.find((x) => x.id === ID));
    if (!r) throw new Error("missing");
    r.review.status = "reviewed";
    expect(checkPersons(r, isPerson, TODAY)).toMatchObject({
      outcome: "hold",
      reasons: ["person_claim_missing"],
    });
    r.review.status = "imported_unreviewed";
    r.person_claims = [claim({ id: "SOMEONE_ELSE" })];
    expect(checkPersons(r, isPerson, TODAY)?.outcome).toBe("hold");
  });
});

describe("a simulated acquittal changes every surface", () => {
  const charged = simulate({ legal_status: "charged" });
  const acquitted = simulate({ legal_status: "acquitted" });
  const surfaces = (s: ReturnType<typeof simulate>): Record<string, string> => {
    const r = publicRelationship(s);
    const file = (name: string) => s.files.find((f) => f.path.endsWith(name))?.text ?? "";
    const engine = engineOf(s);
    const calls = [
      ["get_entity", { id: person.id }],
      ["get_relations", { node_id: person.id }],
    ] as const;
    return {
      notice: JSON.stringify(personNotices(r, s.model)),
      board: JSON.stringify(evidenceGraph(s.model).edges),
      markdown: recordMarkdown("entities", person.id, s.model) ?? "",
      csv: file("relationships.csv"),
      json: file("relationships.json"),
      stix: JSON.stringify(buildCyberStixBundle(cyber(s.report))),
      mcp: calls
        .flatMap(([name, args]) => {
          const tool = MCP_TOOLS.find((t) => t.name === name);
          return tool ? [JSON.stringify(tool.execute(engine, args))] : [];
        })
        .join(""),
    };
  };
  const before = surfaces(charged);
  const after = surfaces(acquitted);
  it.each(Object.keys(before))("%s", (name) => {
    expect(before[name]).toMatch(/imputat|charged/i);
    expect(after[name]).not.toBe(before[name]);
    expect(after[name]).toMatch(/assol|acquitted/i);
  });
  it("stays visible, out of the index and out of the sitemap", () => {
    expect(isSearchExcluded(person, acquitted.model)).toBe(true);
    expect(searchExcludedPages(acquitted.model)(`/en/entities/${person.id}/`)).toBe(true);
  });
});

describe("indexing", () => {
  it("indexes a profile only when every public statement on it is indexable", () => {
    const s = simulate({});
    const all = s.model
      .relationshipsOf(person.id)
      .every((r) => s.model.personCheck(r)?.indexable === true);
    expect(all).toBe(true);
    expect(isSearchExcluded(person, s.model)).toBe(false);
    for (const legal_status of ["charged", "acquitted", "designation_lifted"] as const)
      expect(
        isSearchExcluded(person, simulate({ legal_status, role: "judicial_subject" }).model),
      ).toBe(true);
  });
  it("is not enough that one of the statements is indexable", () => {
    expect(OWN.length).toBeGreaterThan(1);
    expect(simulate({ legal_status: "charged" }, [ID]).model.personIndexable(person.id)).toBe(
      false,
    );
  });
});

describe("withheld persons", () => {
  const cases = {
    "same provider twice": { verifier: "google/gemini-3-flash" },
    "ambiguous identity": { identity: "ambiguous" },
    "documented objection": { objection: "documented" },
    "open status never checked again": { legal_status: "charged", checked_at: "2026-01-01" },
  } as const;
  it.each(Object.entries(cases))("%s: no surface names the person", (_, extra) => {
    const s = simulate(extra);
    expect(s.report.dataset.relationships.some((r) => r.id === ID)).toBe(false);
    expect(s.report.dataset.events.some((e) => e.id === subject.event)).toBe(false);
    expect(s.report.hidden_persons.map((p) => p.id)).toContain(person.id);
    expect(publicRegistry(s.report).some((w) => w.id === person.id)).toBe(false);
    const names = namesAny([person]);
    const leaks = s.files.filter((f) => names(f.text) || f.text.includes(`"${person.id}"`));
    expect(leaks.map((f) => f.path)).toEqual([]);
    expect(names(JSON.stringify(evidenceGraph(s.model)))).toBe(false);

    const engine = engineOf(s);
    const search = MCP_TOOLS.find((t) => t.name === "search_records");
    const found = JSON.stringify(search?.execute(engine, { query: person.name.it }));
    expect(found).not.toContain(`"${person.id}"`);
    expect(found).not.toContain(subject.event);
  });
  it("withholds a linked event that gives only the surname", () => {
    const { dataset } = simulate({ identity: "ambiguous" });
    const event = dataset.events.find((e) => e.id === subject.event);
    if (!event) throw new Error("missing event");
    const surname = person.name.it.split(" ").at(-1);
    event.title = { it: `Il caso ${surname}` };
    event.description = { it: "Descrizione senza nomi." };
    event.evidence_note = null;
    const report = publicationReport(dataset, undefined, undefined, TODAY);
    expect(report.withheld.find((w) => w.id === event.id)?.reasons).toContain(
      "names_withheld_person",
    );
  });
  it("replaces commit subjects and withholds articles that name the person", () => {
    const { report } = simulate({ identity: "ambiguous" });
    const commit = { sha: "a", date: "2026-12-29", subject: `fix: ${person.name.it}`, records: [] };
    expect(neutralHistory([commit], report)[0]?.subject).toBe("Data change");
    const article = {
      id: "ART-9999",
      fixture: true,
      review: { status: "needs_review", notes: [] },
      title: { it: "Titolo" },
      summary: { it: "Sintesi" },
      body: { it: `Testo su ${person.name.it}.` },
      links: { events: [], entities: [], relationships: [], hypotheses: [] },
      references: [],
    } as unknown as Parameters<typeof withheldReasons>[0];
    expect(withheldReasons(article, report.dataset, report.hidden_persons)).toEqual([
      "names a person who is not public",
    ]);
    expect(withheldReasons(article, report.dataset)).toEqual([]);
  });
});

describe("two persons in one relationship", () => {
  const two = (extra: Partial<PersonClaim>) => {
    const r = structuredClone(baseline.dataset.relationships.find((x) => x.id === ID));
    if (!r) throw new Error("missing");
    r.object = "P-2";
    r.subject = person.id;
    r.person_claims = [claim(), claim({ id: "P-2", ...extra })];
    return checkPersons(r, (id) => id === "P-2" || id === person.id, TODAY);
  };
  it("the worst statement decides", () => {
    expect(two({})).toMatchObject({ outcome: "publish", indexable: true });
    expect(two({ identity: "ambiguous" })?.outcome).toBe("hold");
    expect(two({ objection: "documented" })?.outcome).toBe("suspend");
    expect(two({ legal_status: "charged" })).toMatchObject({
      outcome: "publish",
      indexable: false,
      next_check: "2027-01-03",
    });
    expect(two({ checked_at: "2026-12-01" })?.checked_at).toBe("2026-12-01");
  });
});

describe("limits of a suspension", () => {
  it("keeps a final conviction with a late check, with a notice", () => {
    const s = simulate({ checked_at: "2020-01-01" });
    expect(personNotices(publicRelationship(s), s.model).map((n) => n.kind)).toContain("overdue");
  });
  it("keeps a statement contested without documents, and says so", () => {
    const s = simulate({ objection: "received" });
    expect(personNotices(publicRelationship(s), s.model).map((n) => n.kind)).toContain("objection");
  });
});

describe("links deduced from the graph", () => {
  it("are neither published nor counted, and fail validation", () => {
    const s = simulate({ link_origin: "graph_derived" });
    expect(s.report.withheld.some((w) => w.id === ID)).toBe(false);
    for (const file of s.files) expect(file.text).not.toContain(`"${ID}"`);
    const total = s.report.counts.relationships + s.report.dataset.relationships.length;
    expect(total).toBe(raw.relationships.length - OWN.length);

    const files = readDataFiles().map((f) => {
      if (!f.path.endsWith(`/${ID}.json`)) return f;
      const record = {
        ...JSON.parse(f.text),
        person_claims: [claim({ link_origin: "graph_derived" })],
      };
      return { ...f, text: JSON.stringify(record) };
    });
    const errors = validateDataFiles(files).issues.filter((i) => i.severity === "error");
    expect(errors.map((i) => i.message).join()).toContain("deduced from the graph");
  });
});

describe("victims and targets", () => {
  it("are never counted among the roles", () => {
    const s = simulate({ role: "victim_or_target", legal_status: "not_applicable" });
    const matrix = roleMatrix(s.model, person.id);
    expect(matrix?.targeted).toBe(OWN.length);
    expect(matrix?.rows).toEqual([]);
    expect(matrix?.total).toBe(0);
    expect(Object.values(matrix?.byLevel ?? {}).every((n) => n === 0)).toBe(true);
    expect(personNotices(publicRelationship(s), s.model)[0]?.kind).toBe("victim");
    expect(profileChecks(s.model, person.id).victim).toBe(true);
    const mixed = simulate({ role: "victim_or_target", legal_status: "not_applicable" }, [ID]);
    expect(profileChecks(mixed.model, person.id).victim).toBe(false);
    expect(recordMarkdown("entities", person.id, s.model)).toContain(PERSON_NOTICE.victim.it);
  });
});

describe("check queue", () => {
  it("orders by due date without names", () => {
    const s = simulate({ legal_status: "charged", checked_at: "2026-12-10" });
    const queue = personCheckQueue(s.model, TODAY);
    expect(queue.items).toEqual(
      [...OWN].sort().map((id) => ({
        id,
        next_check: "2026-12-24",
        overdue: true,
        legal_statuses: ["charged"],
      })),
    );
    expect(namesAny([person])(JSON.stringify(queue))).toBe(false);
  });
  it("evaluates the day at each call", () => {
    vi.stubEnv("OEM_PUBLICATION_DAY", "2030-01-01");
    const s = simulate({ legal_status: "charged" });
    expect(s.report.evaluated_on).toBe(TODAY);
    expect(publicationReport(s.dataset).evaluated_on).toBe("2030-01-01");
    expect(publicationReport(s.dataset).dataset.relationships.some((r) => r.id === ID)).toBe(false);
    vi.unstubAllEnvs();
  });
});
