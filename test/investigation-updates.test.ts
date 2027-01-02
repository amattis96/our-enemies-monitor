import { describe, expect, it } from "vitest";
import {
  INVESTIGATION_UPDATES_OPEN,
  type InvestigationUpdate,
  readInvestigationUpdates,
  updateHash,
  validateInvestigationUpdates,
} from "../src/editorial/investigation-updates.ts";
import { hypothesisMarkdown } from "../src/site/markdown.ts";
import { publicationReport } from "../src/site/publication.ts";
import { buildReadModel, loadReadModel } from "../src/site/read-model.ts";

const canonical = loadReadModel().dataset;
const report = publicationReport(canonical);
const shown = {
  events: new Set(report.dataset.events.map((e) => e.id)),
  sources: new Set(report.dataset.sources.map((s) => s.id)),
};
const first = <T>(list: readonly T[], what: string): T => {
  const [item] = list;
  if (item === undefined) throw new Error(`no ${what}`);
  return item;
};
const hypothesis = first(report.dataset.hypotheses, "public hypothesis").id;
const event = first(report.dataset.events, "public event").id;
const source = first(report.dataset.sources, "public source").id;
const hiddenEvent = first(
  canonical.events.filter((e) => !shown.events.has(e.id)),
  "withheld event",
).id;
/** On file, valid, and public only if something public cites it. */
const uncited = first(
  canonical.sources.filter((s) => s.review.status === "needs_review" && !shown.sources.has(s.id)),
  "uncited source",
).id;

type Change = (u: InvestigationUpdate) => void;
const text = (it: string, en: string) => ({ it, en });
function candidate(change: Change = () => {}): InvestigationUpdate {
  const u: InvestigationUpdate = {
    id: "RI-9001",
    hypothesis,
    date: "2026-12-30",
    summary: text("Sintesi di prova.", "Test summary."),
    new_evidence: [
      { text: text("Evidenza di prova.", "Test evidence."), events: [event], sources: [source] },
    ],
    counterevidence: [
      { text: text("Elemento contrario.", "Contrary element."), events: [], sources: [uncited] },
    ],
    limits: [text("Resta un limite.", "One limit remains.")],
    translation_status: "machine",
    proposed_by: "anthropic/claude-opus-5-6",
    state: "candidate",
    verification: null,
  };
  change(u);
  return u;
}
function verified(before: Change = () => {}, after: Change = () => {}): InvestigationUpdate {
  const u = candidate(before);
  u.state = "verified";
  u.verification = { by: "openai/gpt-5.6-sol", on: "2026-12-31", content_hash: updateHash(u) };
  after(u);
  return u;
}
const project = (records: InvestigationUpdate[], open = true, suspended: string[] = []) =>
  publicationReport(canonical, undefined, new Set(suspended), "2027-01-02", { open, records });
const published = (u: InvestigationUpdate) => project([u]).investigation_updates.length === 1;
const problems = (u: InvestigationUpdate) =>
  validateInvestigationUpdates([u], canonical).map((i) => i.message);

describe("investigation updates on file", () => {
  it("are valid, and the release route is closed until the maintainer opens it", () => {
    expect(validateInvestigationUpdates(readInvestigationUpdates(), canonical)).toEqual([]);
    expect(INVESTIGATION_UPDATES_OPEN).toBe(false);
    expect(report.investigation_updates).toEqual([]);
  });

  it("reject unknown references, record IDs in texts and a single provider", () => {
    expect(problems(candidate())).toEqual([]);
    expect(problems(verified())).toEqual([]);
    expect(problems(candidate((u) => (u.hypothesis = "H999")))).toEqual([
      "unknown hypothesis H999",
    ]);
    expect(problems(candidate((u) => u.new_evidence[0]?.events.push("EXT-999")))).toEqual([
      "unknown event EXT-999",
    ]);
    expect(problems(candidate((u) => (u.limits = [text("Vedi H10.", "See it.")])))).toHaveLength(1);
    const same = verified(undefined, (u) => {
      if (u.verification) u.verification.by = "anthropic/claude-opus-5-6";
    });
    expect(problems(same)).toEqual(["proposer and verifier must be different providers"]);
  });
});

describe("publication gate of the investigation updates", () => {
  it("publishes a verified review and the sources it cites", () => {
    const open = project([verified()]);
    expect(open.investigation_updates.map((u) => u.id)).toEqual(["RI-9001"]);
    expect(open.dataset.sources.map((s) => s.id)).toContain(uncited);
    expect(open.dataset.hypotheses).toEqual(report.dataset.hypotheses);
  });

  it("publishes nothing while the route is closed", () => {
    const closed = project([verified()], false);
    expect(closed.investigation_updates).toEqual([]);
    expect(closed.dataset).toEqual(report.dataset);
  });

  it("withholds the whole review when any part is not publishable", () => {
    const person = first(
      canonical.entities.filter((e) => e.kind === "person"),
      "person",
    ).name.it;
    expect(published(candidate())).toBe(false);
    expect(published(verified((u) => u.counterevidence[0]?.events.push(hiddenEvent)))).toBe(false);
    expect(published(verified((u) => (u.summary = text(person, person))))).toBe(false);
    expect(published(verified((u) => (u.date = "2027-06-01")))).toBe(false);
    expect(published(verified(undefined, (u) => (u.summary.it = "Testo cambiato.")))).toBe(false);
    for (const id of ["RI-9001", uncited])
      expect(project([verified()], true, [id]).investigation_updates, id).toEqual([]);
  });

  it("goes with its hypothesis", () => {
    const withheld = structuredClone(canonical);
    const h = withheld.hypotheses.find((r) => r.id === hypothesis);
    if (h) h.question.it = "Domanda cambiata senza revisione";
    const input = { open: true, records: [verified()] };
    const after = publicationReport(withheld, undefined, new Set(), "2027-01-02", input);
    expect(after.investigation_updates).toEqual([]);
  });

  it("writes the section in the text version only when there is a review", () => {
    const model = buildReadModel(report.dataset);
    const record = first(report.dataset.hypotheses, "hypothesis");
    expect(hypothesisMarkdown(record, model)).not.toContain("Investigation Updates");
    const page = hypothesisMarkdown(record, model, [verified()]);
    expect(page).toContain("Contrary element.");
    expect(page).toContain("not a human approval");
  });
});
