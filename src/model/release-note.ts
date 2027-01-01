/**
 * The note that records who proposed and who verified an AI release, the same
 * for every type of record. Protocol: docs/automation/BATCH_RELEASE.md.
 * It proves the form only: a reviewer reads the sources, no code can.
 */

/**
 * Providers that may propose or verify, one canonical code each, with the form
 * of their model names. A closed list, so the same provider under another
 * spelling, or a model credited to someone else, is refused.
 */
const PROVIDERS: Readonly<Record<string, { label: string; model: RegExp }>> = {
  anthropic: { label: "Anthropic", model: /^claude-(?=.*\d)[a-z0-9.-]+$/ },
  google: { label: "Google", model: /^gemini-(?=.*\d)[a-z0-9.-]+$/ },
  openai: { label: "OpenAI", model: /^(?:(?:gpt|codex)-(?=.*\d)|o\d)[a-z0-9.-]*$/ },
};

const MARKER =
  /^AI-Release: (?:lane=([AB]); )?record=(EXT-\d{3}|G-\d{4}|ART-\d{4}|[A-Z][A-Z0-9_]*); proposer=([a-z]+)\/([^;/\s]+); verifier=([a-z]+)\/([^;/\s]+); reviewed_head=([a-f0-9]{40}); date=(\d{4}-\d{2}-\d{2}); primary=([A-Z0-9-]+); crosscheck=([A-Z0-9-]+); (?:authority=([^;\n]{2,}); )?risk=ordinary; basis=([^;\n]+); limits=([^;\n]+)$/;
/** Any attempt at an AI note, so that a second or malformed one is never ignored. */
const ATTEMPT = /AI[\s_-]*(?:Release|Relationship|Event|Verification)\s*:/i;

export type ReleaseActor = { provider: string; model: string };
export type ReleaseNote = {
  /** Relationships only. */
  lane: "A" | "B" | null;
  proposer: ReleaseActor;
  verifier: ReleaseActor;
  /** Commit whose text the proposer examined. */
  head: string;
  date: string;
  /** Source ID; in an article `R<n>`, the position of the reference. */
  primary: string;
  crosscheck: string;
  /** Authority that attributes the fact: relationships at E2 only. */
  authority: string | null;
};

/** Provider code of `provider` or `provider/model`; null when it is not on the list. */
export function providerOf(actor: string): string | null {
  const [provider = "", ...model] = actor.split("/");
  if (!Object.hasOwn(PROVIDERS, provider)) return null;
  return model.length === 0 || PROVIDERS[provider]?.model.test(model.join("/")) ? provider : null;
}

/** `provider/model` with both names on the list, or null. */
export function parseActor(text: string): ReleaseActor | null {
  const [provider = "", ...model] = text.split("/");
  return actor(provider, model.join("/"));
}

function actor(provider: string, model: string): ReleaseActor | null {
  const known = Object.hasOwn(PROVIDERS, provider) ? PROVIDERS[provider] : undefined;
  return known?.model.test(model) ? { provider, model } : null;
}

/** "Provider (model)", as shown on the site. */
export const actorLabel = ({ provider, model }: ReleaseActor): string =>
  `${PROVIDERS[provider]?.label ?? provider} (${model})`;

/** The single, complete and well-formed release note of this record, or null. */
export function releaseNote(record: {
  id: string;
  review: { notes: readonly string[] };
}): ReleaseNote | null {
  const attempts = record.review.notes.filter((note) => ATTEMPT.test(note));
  const m = attempts.length === 1 ? MARKER.exec(attempts[0] ?? "") : null;
  if (!m) return null;
  const [, lane, id, p = "", pModel = "", v = "", vModel = "", head = "", date = ""] = m;
  const [primary = "", crosscheck = "", authority, basis = "", limits = ""] = m.slice(9);
  const proposer = actor(p, pModel);
  const verifier = actor(v, vModel);
  const relationship = record.id.startsWith("G-");
  const time = Date.parse(date);
  if (
    id !== record.id ||
    !proposer ||
    !verifier ||
    proposer.provider === verifier.provider ||
    primary === crosscheck ||
    (lane !== undefined) !== relationship ||
    (authority !== undefined && !relationship) ||
    basis.trim().length < 30 ||
    limits.trim().length < 20 ||
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== date ||
    time > Date.now()
  )
    return null;
  return {
    lane: (lane as "A" | "B" | undefined) ?? null,
    proposer,
    verifier,
    head,
    date,
    primary,
    crosscheck,
    authority: authority?.trim() ?? null,
  };
}
