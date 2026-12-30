import { isDeepStrictEqual } from "node:util";
import { Event, type Relationship, type Source } from "../model/index.ts";
import type { Flag } from "./diff.ts";
import type { DataFile } from "./load.ts";
import { localizedTexts, translationProblem } from "./translations.ts";

const marker =
  /^AI-Event: Task C; reviewed_head=([a-f0-9]{40}); date=(\d{4}-\d{2}-\d{2}); primary=(WEB-EXT-\d{3}); crosscheck=(WEB-EXT-\d{3}); risk=ordinary; basis=(.{30,}); limits=(.{20,})$/;

export function eventReceipt(e: Event) {
  const notes = e.review.notes.filter((n) => n.startsWith("AI-Event:"));
  const m = notes.length === 1 ? marker.exec(notes[0] ?? "") : null;
  if (!m?.[1] || !m[2] || !m[3] || !m[4] || m[3] === m[4]) return null;
  const date = Date.parse(m[2]);
  if (
    !Number.isFinite(date) ||
    new Date(date).toISOString().slice(0, 10) !== m[2] ||
    date > Date.now() ||
    m[2] < e.date.start
  )
    return null;
  return { head: m[1], primary: m[3], other: m[4] };
}

export function aiEventEligible(e: Event, sources: readonly Source[]): boolean {
  const receipt = eventReceipt(e);
  if (
    !receipt ||
    e.review.status !== "ai_verified" ||
    !/^EXT-\d{3}$/.test(e.id) ||
    Number(e.id.slice(4)) <= 34 ||
    e.timeline_status !== "integrated" ||
    e.record_type !== "event" ||
    e.provenance.length ||
    e.known_issues.length ||
    !e.evidence_note?.it.trim() ||
    !e.url?.startsWith("https://") ||
    e.date.precision !== "day" ||
    !["E1", "E2"].includes(e.evidence_level ?? "")
  )
    return false;
  const cited = sources.filter((s) => e.sources.includes(s.id));
  if (new Set(e.sources).size !== cited.length) return false;
  const primary = cited.find((s) => s.id === receipt.primary);
  const other = cited.find((s) => s.id === receipt.other);
  if (
    !primary ||
    !other ||
    primary.type !== "external_reference" ||
    other.type !== "external_reference" ||
    !primary.publisher ||
    !other.publisher ||
    primary.publisher === other.publisher ||
    !primary.urls.includes(e.url)
  )
    return false;
  const url = new URL(e.url);
  return (
    other.urls.some((u) => u.startsWith("https://") && new URL(u).hostname !== url.hostname) &&
    cited.some(
      (s) =>
        s.type === "corpus_document" &&
        s.files.some((f) => f.startsWith("sources/incremental/")) &&
        primary.cited_in.includes(s.id) &&
        other.cited_in.includes(s.id),
    )
  );
}

/**
 * The only edit allowed on a published AI-verified record: a first, complete
 * machine English translation. Everything else must stay identical.
 */
export function onlyAddsMachineEnglish(
  before: string,
  after: string,
  schema: typeof Event | typeof Relationship = Event,
): boolean {
  const old = schema.parse(JSON.parse(before));
  const next = schema.parse(JSON.parse(after));
  if (old.review.translations || localizedTexts(old).some((text) => text.en !== undefined)) {
    return false;
  }
  if (next.review.translations?.en?.status !== "machine" || translationProblem(next) !== null) {
    return false;
  }
  const stripped = structuredClone(next);
  for (const text of localizedTexts(stripped)) delete text.en;
  delete stripped.review.translations;
  return isDeepStrictEqual(stripped, old);
}

export function releaseFlags(
  branch: string,
  touched: string[],
  before: DataFile[],
  after: DataFile[],
  at: (sha: string, path: string) => string | null,
): Flag[] {
  const blocked = (id: string, message: string): Flag[] => [
    { id, message, severity: "error", waivable: false },
  ];
  const release = branch.startsWith("agent/publish-EXT-");
  const translated = new Set<string>();
  for (const file of before) {
    if (file.collection === "events" && JSON.parse(file.text).review?.status === "ai_verified") {
      const now = after.find((f) => f.path === file.path);
      if (now && onlyAddsMachineEnglish(file.text, now.text)) {
        translated.add(file.path);
        continue;
      }
      return blocked(
        file.path,
        "AI-verified event is frozen, except for a first machine English translation. Use the retraction register for suspension.",
      );
    }
  }
  for (const file of after) {
    if (file.collection !== "events" || translated.has(file.path)) continue;
    const raw = JSON.parse(file.text);
    if (raw.review?.status !== "ai_verified") continue;
    const next = Event.parse(raw);
    const path = "data/events/" + next.id + ".json";
    const prior = before.find((f) => f.path === file.path);
    const receipt = eventReceipt(next);
    if (
      !prior ||
      !receipt ||
      branch !== "agent/publish-" + next.id ||
      touched.length !== 1 ||
      touched[0] !== path ||
      at(receipt.head, path) !== prior.text
    )
      return blocked(next.id, "Event release requires a dedicated branch and reviewed base blob");
    const old = Event.parse(JSON.parse(prior.text));
    if (old.review.status !== "needs_review" || old.timeline_status !== "pending_integration")
      return blocked(next.id, "Only pending candidates may be released");
    const note = next.review.notes.at(-1);
    if (!note?.startsWith("AI-Event:")) return blocked(next.id, "Missing appended receipt");
    const expected = {
      ...old,
      timeline_status: "integrated",
      review: { ...old.review, status: "ai_verified", notes: [...old.review.notes, note] },
    };
    if (!isDeepStrictEqual(next, expected))
      return blocked(next.id, "Substantive change during event release");
    return [];
  }
  return release ? blocked(branch, "Missing AI event release") : [];
}
