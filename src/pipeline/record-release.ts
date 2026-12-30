import { isDeepStrictEqual } from "node:util";
import { type Dataset, Entity, Hypothesis, releaseNote, type Source } from "../model/index.ts";
import { personIndex } from "../persons/signals.ts";
import { releaseBatch } from "./batch-release.ts";
import type { Flag } from "./diff.ts";
import { onlyAddsMachineEnglish } from "./event-release.ts";
import type { DataFile } from "./load.ts";
import { editorialRelation } from "./source-independence.ts";
import { localizedTexts } from "./translations.ts";

// Release of entities and hypotheses as `ai_verified` by two providers.
// Protocol: docs/automation/BATCH_RELEASE.md. Every rule fails closed.

type Releasable = Entity | Hypothesis;
const isHypothesis = (r: Releasable): r is Hypothesis => "hypothesis_type" in r;
const SETTLED: ReadonlySet<Hypothesis["status"]> = new Set(["promoted", "refuted"]);

/** Reasons why an entity or a hypothesis cannot be public as `ai_verified`; empty when it can. */
export function recordReleaseCheck(dataset: Dataset): (r: Releasable) => string[] {
  const persons = personIndex(dataset);
  const sources = new Map(dataset.sources.map((s) => [s.id, s]));
  return (r) => {
    const problems: string[] = [];
    const note = releaseNote(r);
    if (r.review.status !== "ai_verified") problems.push("review.status is not ai_verified");
    if (!note) return [...problems, "the AI-Release note is missing, repeated or malformed"];
    const [primary, other] = [note.primary, note.crosscheck].map((id) => sources.get(id));
    if (!primary || !other) problems.push("a source of the note is not in the register");
    const named = localizedTexts(r).some(
      (t) => persons.names(t.it) || (t.en !== undefined && persons.names(t.en)),
    );

    if (!isHypothesis(r)) {
      if (r.provenance.length > 0) problems.push("a baseline entity needs no release");
      if (persons.isPerson(r.id) || named) problems.push("it may be a natural person");
      if (primary && other && editorialRelation(primary, other) !== "distinct")
        problems.push("the two sources are not of two known, distinct editorial groups");
      return problems;
    }
    if ([r.subject, r.object].some((id) => persons.isPerson(id)) || named)
      problems.push("a public question names no natural person");
    if (![note.primary, note.crosscheck].every((id) => r.sources.includes(id)))
      problems.push("the hypothesis does not cite the sources of the note");
    if (
      SETTLED.has(r.status) &&
      primary &&
      other &&
      editorialRelation(primary, other) !== "distinct"
    )
      problems.push("a settled question needs two sources of known, distinct editorial groups");
    if (
      r.status === "promoted" &&
      !dataset.relationships.some((g) =>
        isDeepStrictEqual([g.subject, g.object].sort(), [r.subject, r.object].sort()),
      )
    )
      problems.push("a promoted hypothesis needs the relationship that states the fact");
    return problems;
  };
}

const SCHEMAS = { entities: Entity, hypotheses: Hypothesis } as const;
const statusOf = (file: DataFile): unknown => JSON.parse(file.text).review?.status;

/** Transition rules, checked on the diff. None can be waived. */
export function recordReleaseFlags(
  branch: string,
  before: readonly DataFile[],
  after: readonly DataFile[],
  allSources: readonly Source[],
  at: (sha: string, path: string) => string | null,
  withheld: (id: string) => readonly string[],
): Flag[] {
  const flags: Flag[] = [];
  const block = (id: string, message: string) =>
    flags.push({ id, message, severity: "error", waivable: false });
  const known = new Set(allSources.map((s) => s.id));

  for (const file of after) {
    if (file.collection !== "entities" && file.collection !== "hypotheses") continue;
    const schema = SCHEMAS[file.collection];
    const prior = before.find((f) => f.path === file.path);
    if (prior && statusOf(prior) === "ai_verified") {
      // To correct a released record, first withdraw it to needs_review.
      if (
        prior.text !== file.text &&
        statusOf(file) !== "needs_review" &&
        !onlyAddsMachineEnglish(prior.text, file.text, schema)
      )
        block(file.path, "AI-verified record edited without returning to needs_review");
      continue;
    }
    if (statusOf(file) !== "ai_verified") continue;
    const next = schema.parse(JSON.parse(file.text)) as Releasable;
    const note = releaseNote(next);
    if (
      !prior ||
      !note ||
      !known.has(note.primary) ||
      !known.has(note.crosscheck) ||
      !releaseBatch(branch)?.accepts(next.id) ||
      at(note.head, `data/${file.path}`) !== prior.text
    ) {
      block(
        next.id,
        "Release requires a two-provider note, a batch branch that lists the record and the reviewed base blob",
      );
      continue;
    }
    const old = schema.parse(JSON.parse(prior.text)) as Releasable;
    if (old.review.status !== "needs_review") {
      block(next.id, "Only pending candidates may be released");
      continue;
    }
    const review = {
      ...old.review,
      status: "ai_verified",
      notes: [...old.review.notes, next.review.notes.at(-1)],
    };
    const status = isHypothesis(next) ? { status: next.status } : {};
    if (!isDeepStrictEqual(next, { ...old, ...status, review })) {
      block(next.id, "Substantive change during release");
      continue;
    }
    const reasons = withheld(next.id);
    if (reasons.length > 0)
      block(next.id, `The released record would stay withheld: ${reasons.join(", ")}`);
  }
  return flags;
}
