import { isDeepStrictEqual } from "node:util";
import { type Dataset, Relationship, type Source } from "../model/index.ts";
import { type PersonIndex, personIndex } from "../persons/signals.ts";
import type { Flag } from "./diff.ts";
import { onlyAddsMachineEnglish } from "./event-release.ts";
import { consistentEvidence } from "./evidence-policy.ts";
import type { DataFile } from "./load.ts";

// Release of a relationship as `ai_verified`: lane A, no natural person involved.
// Protocol: docs/automation/RELATIONSHIP_RELEASE.md. Every rule fails closed.

/**
 * Providers that may propose or verify, one canonical code each, with the form
 * of their model names. A closed list, so the same provider under another
 * spelling, or a model credited to someone else, is refused.
 */
const PROVIDERS: Readonly<Record<string, RegExp>> = {
  anthropic: /^claude-(?=.*\d)[a-z0-9.-]+$/,
  google: /^gemini-(?=.*\d)[a-z0-9.-]+$/,
  openai: /^(?:(?:gpt|codex)-(?=.*\d)|o\d)[a-z0-9.-]*$/,
};

const MARKER =
  /^AI-Relationship: lane=([AB]); record=(G-\d{4}); proposer=([a-z]+)\/([^;/\s]+); verifier=([a-z]+)\/([^;/\s]+); reviewed_head=([a-f0-9]{40}); date=(\d{4}-\d{2}-\d{2}); primary=([A-Z0-9-]+); crosscheck=([A-Z0-9-]+); (?:authority=([^;\n]{2,}); )?risk=ordinary; basis=([^;\n]+); limits=([^;\n]+)$/;
/** Any attempt at the note, so that a second or malformed one is never ignored. */
const ATTEMPT = /AI[\s_-]*Relationship/i;

export type RelationshipReceipt = {
  lane: "A" | "B";
  proposer: { provider: string; model: string };
  verifier: { provider: string; model: string };
  head: string;
  date: string;
  primary: string;
  crosscheck: string;
  /** Authority that attributes the fact, for E2 only. */
  authority: string | null;
};

const isActor = (provider: string, model: string) =>
  Object.hasOwn(PROVIDERS, provider) && PROVIDERS[provider]?.test(model) === true;

/** The single, complete and well-formed release note of this record, or null. */
export function relationshipReceipt(r: Relationship): RelationshipReceipt | null {
  const notes = r.review.notes.filter((note) => ATTEMPT.test(note));
  const m = notes.length === 1 ? MARKER.exec(notes[0] ?? "") : null;
  if (!m) return null;
  const [, lane, record, p = "", pModel = "", v = "", vModel = "", head = "", date = ""] = m;
  const [primary = "", crosscheck = "", authority, basis = "", limits = ""] = m.slice(9);
  const time = Date.parse(date);
  if (
    record !== r.id ||
    !isActor(p, pModel) ||
    !isActor(v, vModel) ||
    p === v ||
    primary === crosscheck ||
    basis.trim().length < 30 ||
    limits.trim().length < 20 ||
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== date ||
    time > Date.now()
  )
    return null;
  return {
    lane: lane as "A" | "B",
    proposer: { provider: p, model: pModel },
    verifier: { provider: v, model: vModel },
    head,
    date,
    primary,
    crosscheck,
    authority: authority?.trim() ?? null,
  };
}

export const RELEASE_PROBLEMS = {
  status: "review.status is not ai_verified",
  person: "it may concern a natural person: lane B is closed",
  note: "the AI-Relationship note is missing, repeated or malformed, names another record, or has the same provider twice",
  evidence: "only E1 or E2 with its matching evidence_status",
  valid_from: "valid_from is required and cannot follow the verification",
  caveat: "the caveat is missing",
  authority: "an E2 note names the attributing authority as written in the caveat, an E1 note none",
  provenance: "only a candidate added after the baseline can be released",
  primary: "primary_url must be an HTTPS address of the cited primary source",
  crosscheck: "a second cited source from another publisher, group and site is required",
  known_issues: "a linked event has known issues",
  hypothesis: "the same pair is an open hypothesis",
} as const;
export type ReleaseProblem = keyof typeof RELEASE_PROBLEMS;

/**
 * Problems another record can cause after the release. The gate withdraws the
 * relationship at once; validation only warns, or a later ingest that links a
 * person to the same event could never enter.
 */
export const CONTEXT_PROBLEMS: ReadonlySet<ReleaseProblem> = new Set([
  "person",
  "known_issues",
  "hypothesis",
]);

/** Words that never tell two publishers apart. */
const PUBLISHER_NOISE = new Set(
  "the of and for via by di del della dell e il la le de du des et".split(" "),
);
const publisherWords = (name: string) =>
  new Set(
    (
      name
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu) ?? []
    ).filter((word) => !PUBLISHER_NOISE.has(word)),
  );
/** Also true for "Reuters" and "Reuters via X": the second text is a copy of the first. */
function samePublisher(a: string, b: string): boolean {
  const [x, y] = [publisherWords(a), publisherWords(b)];
  return x.isSubsetOf(y) || y.isSubsetOf(x);
}
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");
const sameSite = (a: string, b: string) => a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);

/** The source and everything it is a copy or rewrite of. */
function copiesOf(source: Source, byId: ReadonlyMap<string, Source>): Set<string> {
  const seen = new Set<string>();
  const queue = [source.id];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue;
    seen.add(id);
    queue.push(...(byId.get(id)?.derived_from ?? []));
  }
  return seen;
}

function independentSources(
  primary: Source,
  other: Source,
  url: string,
  byId: ReadonlyMap<string, Source>,
): boolean {
  return (
    primary.type === "external_reference" &&
    other.type === "external_reference" &&
    !!primary.publisher &&
    !!other.publisher &&
    !samePublisher(primary.publisher, other.publisher) &&
    (!primary.editorial_group || primary.editorial_group !== other.editorial_group) &&
    copiesOf(primary, byId).isDisjointFrom(copiesOf(other, byId)) &&
    other.urls.some((u) => u.startsWith("https://") && !sameSite(hostOf(u), hostOf(url)))
  );
}

const pair = (r: { subject: string; object: string }) => [r.subject, r.object].sort().join("|");

/** Whatever may tie the relationship to a person: endpoints, linked events, names in its texts. */
function reachesPerson(r: Relationship, persons: PersonIndex, titles: readonly string[]): boolean {
  const nodes = [r.subject, r.object, ...r.events];
  const texts = [r.caveat?.it, r.caveat?.en, ...r.review.notes, ...titles];
  return (
    r.person_claims !== undefined ||
    nodes.some((id) => persons.isPerson(id) || persons.touchesPerson(id)) ||
    texts.some((text) => text !== undefined && persons.names(text))
  );
}

/**
 * Reasons why a relationship cannot be public as `ai_verified`; empty when it can.
 * Whether its endpoints, events and sources are public is decided by the
 * publication gate, which also knows suspensions.
 */
export function relationshipReleaseCheck(dataset: Dataset): (r: Relationship) => ReleaseProblem[] {
  const persons = personIndex(dataset);
  const sources = new Map(dataset.sources.map((s) => [s.id, s]));
  const events = new Map(dataset.events.map((e) => [e.id, e]));
  const hypotheses = new Set(dataset.hypotheses.map(pair));

  return (r) => {
    const problems = new Set<ReleaseProblem>();
    const require = (ok: boolean, problem: ReleaseProblem) => {
      if (!ok) problems.add(problem);
    };
    const linked = [...new Set([r.subject, r.object, ...r.events])].flatMap(
      (id) => events.get(id) ?? [],
    );
    const receipt = relationshipReceipt(r);
    const titles = linked.flatMap((e) => [e.title.it, e.title.en ?? ""]);

    require(r.review.status === "ai_verified", "status");
    require(receipt !== null, "note");
    require(receipt?.lane !== "B" && !reachesPerson(r, persons, titles), "person");
    require(["E1", "E2"].includes(r.evidence_level) && consistentEvidence(r), "evidence");
    require(r.valid_from !== null && (!receipt || r.valid_from <= receipt.date), "valid_from");
    require(!!r.caveat?.it.trim(), "caveat");
    require(r.provenance.length === 0, "provenance");
    require(linked.every((e) => e.known_issues.length === 0), "known_issues");
    require(!hypotheses.has(pair(r)), "hypothesis");
    if (!receipt) return [...problems];

    require(r.evidence_level === "E2"
      ? receipt.authority !== null && (r.caveat?.it.includes(receipt.authority) ?? false)
      : receipt.authority === null, "authority");
    const cited = (id: string) => (r.sources.includes(id) ? sources.get(id) : undefined);
    const primary = cited(receipt.primary);
    const other = cited(receipt.crosscheck);
    const url = r.primary_url;
    if (!primary || !url?.startsWith("https://") || !primary.urls.includes(url))
      return [...problems.add("primary")];
    require(!!other && independentSources(primary, other, url, sources), "crosscheck");
    return [...problems];
  };
}

const PATH = /^relationships\/(G-\d{4})\.json$/;
const statusOf = (file: DataFile): unknown => JSON.parse(file.text).review?.status;

/**
 * Transition rules, checked on the diff. None can be waived.
 * `withheld` returns the reasons why the released record is still not public.
 */
export function relationshipReleaseFlags(
  branch: string,
  touched: readonly string[],
  before: readonly DataFile[],
  after: readonly DataFile[],
  at: (sha: string, path: string) => string | null,
  withheld: (id: string) => readonly string[],
): Flag[] {
  const flags: Flag[] = [];
  const block = (id: string, message: string) =>
    flags.push({ id, message, severity: "error", waivable: false });
  const settled = new Set<string>();

  for (const file of before) {
    if (file.collection !== "relationships" || statusOf(file) !== "ai_verified") continue;
    settled.add(file.path);
    const now = after.find((f) => f.path === file.path);
    if (
      now &&
      (now.text === file.text || onlyAddsMachineEnglish(file.text, now.text, Relationship))
    )
      continue;
    block(
      file.path,
      "AI-verified relationship is frozen, except for a first machine English translation. Use the retraction register for suspension.",
    );
  }

  let released = false;
  for (const file of after) {
    if (settled.has(file.path) || statusOf(file) !== "ai_verified") continue;
    if (file.collection === "entities") {
      block(file.path, "An entity cannot become ai_verified: no release protocol exists for it");
      continue;
    }
    if (file.collection !== "relationships") continue;
    released = true;
    const next = Relationship.parse(JSON.parse(file.text));
    const path = `data/${file.path}`;
    const prior = before.find((f) => f.path === file.path);
    const receipt = relationshipReceipt(next);
    if (
      !prior ||
      !receipt ||
      PATH.exec(file.path)?.[1] !== next.id ||
      branch !== `agent/publish-${next.id}` ||
      touched.length !== 1 ||
      touched[0] !== path ||
      at(receipt.head, path) !== prior.text
    ) {
      block(
        next.id,
        "Relationship release requires a valid note, a dedicated branch with one file and the reviewed base blob",
      );
      continue;
    }
    const old = Relationship.parse(JSON.parse(prior.text));
    if (old.review.status !== "needs_review") {
      block(next.id, "Only pending candidates may be released: a public record would be withdrawn");
      continue;
    }
    const review = {
      ...old.review,
      status: "ai_verified",
      notes: [...old.review.notes, next.review.notes.at(-1)],
    };
    if (!isDeepStrictEqual(next, { ...old, review })) {
      block(next.id, "Substantive change during relationship release");
      continue;
    }
    const reasons = withheld(next.id);
    if (reasons.length > 0)
      block(next.id, `The released relationship would stay withheld: ${reasons.join(", ")}`);
  }
  if (branch.startsWith("agent/publish-G-") && !released && flags.length === 0)
    block(branch, "Missing AI relationship release");
  return flags;
}
