import { describe, expect, it } from "vitest";
import {
  type EpisodeRegistry,
  readEpisodeRegistry,
  validateEpisodeRegistry,
} from "../src/editorial/episodes.ts";
import type { Dataset, Event, Source } from "../src/model/index.ts";
import { hiddenPersons, namesAny } from "../src/persons/gate.ts";
import {
  acquisitionDay,
  buildDossiers,
  dossierJsonLd,
  dossierMarkdown,
  dossierOf,
  knowledgeSteps,
} from "../src/site/episodes.ts";
import { exportFiles } from "../src/site/exports.ts";
import { publicationReport } from "../src/site/publication.ts";
import { buildReadModel, loadReadModel } from "../src/site/read-model.ts";
import { leakedIds, withheldIdSet } from "../src/site/surface.ts";

/** An ID that no real record has. */
const THIRD = "EXT-9001";
const canonical = loadReadModel().dataset;
const report = publicationReport(canonical);
const model = buildReadModel(report.dataset);
const registry = readEpisodeRegistry();
const dossiers = buildDossiers(registry, model);

const without = (dataset: Dataset, ids: string[]) =>
  buildReadModel({
    ...dataset,
    events: dataset.events.filter((e) => !ids.includes(e.id)),
    sources: dataset.sources.filter((s) => !ids.includes(s.id)),
  });
const edited = (change: (episode: EpisodeRegistry["episodes"][number]) => void) => {
  const copy = structuredClone(registry);
  const episode = copy.episodes[0];
  if (!episode) throw new Error("empty registry");
  change(episode);
  return validateEpisodeRegistry(copy, canonical).map((issue) => issue.message);
};

describe("episode registry", () => {
  it("is valid, proposed and backed by the words of a record", () => {
    expect(validateEpisodeRegistry(registry, canonical)).toEqual([]);
    for (const episode of registry.episodes) expect(episode.state).toBe("proposta");
  });

  it("rejects a link no record declares, unknown IDs and uncited sources", () => {
    expect(edited((e) => (e.declared_by.text = "Seguito naturale di EXT-042"))).toContain(
      'EP-0001: EXT-061 does not say "Seguito naturale di EXT-042"',
    );
    expect(edited((e) => (e.shared_act = "22º pacchetto"))).toHaveLength(3);
    expect(edited((e) => (e.declared_by.text = "Single-topic search"))).toContain(
      "EP-0001: declared_by.text must name another phase",
    );
    expect(edited((e) => e.phases.push({ event: "EXT-999", phase: "outcome" }))).toContain(
      "EP-0001: unknown event EXT-999",
    );
    expect(edited((e) => e.roles[0]?.sources.push("S01"))).toContain(
      "EP-0001: source S01 is not cited by EXT-042",
    );
  });

  it("rejects record IDs and persons in the texts, and a self-assigned review", () => {
    const person = canonical.entities.find((e) => e.kind === "person");
    expect(edited((e) => (e.title.it = "Seguito di EXT-041"))).toHaveLength(1);
    expect(edited((e) => (e.title.it = `Il ruolo di ${person?.name.it}`))).toContain(
      "EP-0001: a text names a person",
    );
    expect(edited((e) => (e.state = "revisionata"))).toHaveLength(1);
    expect(edited((e) => (e.summary.text.it = "parola ".repeat(41).trim()))).toHaveLength(1);
  });

  it("requires the event field, when present, to match the registry", () => {
    const events = canonical.events.map((e) =>
      e.id === "EXT-061" ? { ...e, episode: { id: "EP-0001", phase: "outcome" as const } } : e,
    );
    expect(validateEpisodeRegistry(registry, { ...canonical, events })).toHaveLength(1);
  });
});

describe("public dossiers", () => {
  it("links announcement and implementation in both directions and stays open", () => {
    const dossier = dossierOf(dossiers, "EXT-042");
    expect(dossier?.phases.map((p) => [p.event.id, p.phase])).toEqual([
      ["EXT-042", "announcement"],
      ["EXT-061", "implementation"],
    ]);
    expect(dossierOf(dossiers, "EXT-061")).toBe(dossier);
    expect(dossier?.open).toBe(true);
    expect(dossier?.contrary.length).toBeGreaterThan(0);
  });

  it("uses acquisition days, never publication or event days", () => {
    const dossier = dossierOf(dossiers, "EXT-042");
    if (!dossier) throw new Error("missing dossier");
    expect(dossier.phases.map((p) => [p.acquired_on, p.lag_days])).toEqual([
      ["2026-11-16", 1],
      ["2026-12-25", 25],
    ]);
    expect(knowledgeSteps(dossier).map((s) => [s.on, s.known.length, s.missing.length])).toEqual([
      ["2026-11-16", 1, 1],
      ["2026-12-25", 2, 0],
    ]);
    const event = dossier.phases[0]?.event;
    if (!event) throw new Error("missing phase");
    // The answer comes from the receipt only: a source without one has no day.
    const day = (receipts: Source["receipts"]) => {
      const source = model.source("WEB-EXT-075");
      if (!source) throw new Error("missing source");
      const only = { ...model, source: () => ({ ...source, receipts }) };
      return acquisitionDay({ ...event, sources: [source.id] }, only);
    };
    expect(day(undefined)).toBeNull();
    const receipt = { url: "https://example.org/a", acquired_on: "2026-12-30" };
    expect(day([receipt] as Source["receipts"])).toBe("2026-12-30");
  });

  it("has no page with fewer than two public phases and drops what rests on a withheld source", () => {
    expect(buildDossiers(registry, without(report.dataset, ["EXT-061"])).map((d) => d.id)).toEqual([
      "EP-0002",
    ]);
    const partial = buildDossiers(registry, without(report.dataset, ["WEB-EXT-181"]))[0];
    expect(partial?.sources).not.toContain("WEB-EXT-181");
    const full = dossierOf(dossiers, "EXT-042");
    expect(partial?.contrary.length).toBe((full?.contrary.length ?? 0) - 1);
    expect(partial?.open_questions.length).toBe((full?.open_questions.length ?? 0) - 1);
  });

  it("exposes no withheld ID and no hidden person in data, Markdown or JSON-LD", () => {
    const withheld = withheldIdSet(report.withheld, report.dataset);
    // Every candidate, never one named record: any of them may be released one day.
    const candidates = [...withheld].filter((id) => /^EXT-/.test(id));
    const namesHidden = namesAny(hiddenPersons(canonical, report.dataset));
    for (const dossier of dossiers) {
      const markdown = dossierMarkdown(dossier, model);
      const jsonLd = dossierJsonLd({
        lang: "it",
        pageUrl: `https://example.org/fascicoli/${dossier.id}/`,
        dossier,
        eventUrl: (id) => `https://example.org/events/${id}/`,
        model,
      });
      expect(leakedIds(jsonLd, withheld)).toEqual([]);
      const cited = [...markdown.matchAll(/`([A-Z0-9-]+)`/g)].map((m) => m[1] ?? "");
      expect(cited.filter((id) => withheld.has(id))).toEqual([]);
      expect(
        candidates.filter((id) => new RegExp(`(?<![\\w-])${id}(?!\\d)`).test(markdown)),
      ).toEqual([]);
      expect(namesHidden(markdown) || namesHidden(JSON.stringify(jsonLd))).toBe(false);
      expect(markdown).toContain("not reviewed by a person");
    }
  });

  /** A third phase of EP-0001 that exists only here, as a candidate or as a released record. */
  const withThirdPhase = (released: boolean) => {
    const base = canonical.events.find((e) => e.id === "EXT-061");
    const copy = structuredClone(registry);
    if (!base || !copy.episodes[0]) throw new Error("missing fixture base");
    copy.episodes[0].phases.push({ event: THIRD, phase: "outcome" });
    const third: Event = {
      ...base,
      id: THIRD,
      title: { it: "Fase di prova", en: "Test phase" },
      timeline_status: released ? "integrated" : "pending_integration",
      review: { status: released ? "reviewed" : "needs_review", notes: [] },
    };
    const result = publicationReport({ ...canonical, events: [...canonical.events, third] });
    const view = buildReadModel(result.dataset);
    const dossier = buildDossiers(copy, view).find((d) => d.id === "EP-0001");
    if (!dossier) throw new Error("missing dossier");
    const jsonLd = dossierJsonLd({
      lang: "it",
      pageUrl: "https://example.org/fascicoli/EP-0001/",
      dossier,
      eventUrl: (id) => `https://example.org/events/${id}/`,
      model: view,
    });
    const files = exportFiles(result, { commit: null, commit_date: null }, [], undefined, [], []);
    const exported = files.filter(
      (f) => f.path !== "withheld.json" && !f.path.startsWith("schemas/") && f.text.includes(THIRD),
    );
    return {
      withheld: withheldIdSet(result.withheld, result.dataset).has(THIRD),
      phases: dossier.phases.map((p) => p.event.id),
      page: dossierMarkdown(dossier, view) + JSON.stringify(jsonLd),
      exported: exported.map((f) => f.path),
    };
  };

  it("hides a candidate phase everywhere and shows it once released", () => {
    const held = withThirdPhase(false);
    expect(held.withheld).toBe(true);
    expect(held.phases).toEqual(["EXT-042", "EXT-061"]);
    expect(held.page).not.toContain(THIRD);
    expect(held.exported).toEqual([]);

    // The same checks must see the record when it is public, or they would prove nothing.
    const shown = withThirdPhase(true);
    expect(shown.withheld).toBe(false);
    expect(shown.phases).toEqual(["EXT-042", "EXT-061", THIRD]);
    expect(shown.page).toContain(THIRD);
    expect(shown.exported).toEqual(
      expect.arrayContaining(["all.json", "events.json", `records/${THIRD}.json`]),
    );
  }, 30_000);
});
