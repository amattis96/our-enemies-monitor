import type { Dataset, Entity } from "../model/index.ts";
import { hasOriginalKind } from "../pipeline/evidence-policy.ts";

/**
 * Signs that a statement reaches a natural person although no endpoint is
 * classified as one. They only stop a release, so a doubt counts as a person:
 * a false alarm costs a delay, a missed one publishes a claim on somebody.
 *
 * Limits: a mononym, a nickname or a person the graph does not know cannot be
 * recognised from the data. The verifier who reads the source must do it.
 */

/** Words that make a capitalised name an organization, in Italian and English. */
const ORGANIZATION_WORDS = new Set(
  (
    "act agency agenzia alleanza alliance association associazione authority autorità bank banca " +
    "brigade brigata bureau capital center centre centro comitato commission commissione committee " +
    "company consiglio corporation council court department dipartimento federation federazione fondazione " +
    "foundation fund fondo group gruppo gmbh holding holdings inc initiative iniziativa institute " +
    "institution istituto limited llc ltd ministero ministry movement movimento network nave office " +
    "organisation organization organizzazione partito partners party plc police polizia press project " +
    "progetto rete robotics service services servizio servizi società solutions spa srl systems " +
    "technologies technology tribunale unione unità unit università university vessel"
  ).split(" "),
);
/** Words inside a personal name that carry no capital or are not names. */
const PARTICLES = new Set(
  "al el bin ben ibn abu abd von van der den de del della dei di da dos du la le lo y zu af av mr mrs ms dr prof sig ing avv gen col".split(
    " ",
  ),
);

const NAME_WORD =
  /^(?:\p{Lu}[\p{Ll}\p{M}]+|\p{Lu}{3,}|\p{Lu}\.)(?:['’-](?:\p{Lu}?[\p{Ll}\p{M}]+|\p{Lu}{2,}))*$/u;
const PARTICLE_PREFIX = /^(?:al|el|d|l|o)['’-](?=\p{Lu})/iu;

/** True when a text reads as a first name and a surname, in any order. */
export function readsAsPersonName(name: string): boolean {
  // A parenthesis never clears a name: "Mario Rossi (bank director)" is a person.
  const words = (/\p{Lu}/u.test(name) ? name : name.toUpperCase())
    .normalize("NFC")
    .replace(/\([^)]*\)/gu, " ")
    .replace(/[,;"«»“”]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.some((word) => ORGANIZATION_WORDS.has(word.toLowerCase()))) return false;
  const names = words.filter((word) => !PARTICLES.has(word.toLowerCase().replace(/\.$/, "")));
  return (
    names.length >= 2 &&
    names.length <= 5 &&
    names.every((word) => NAME_WORD.test(word.replace(PARTICLE_PREFIX, "")))
  );
}

/**
 * Runs of capitalised words that may be personal names, for a reviewer to read.
 * Many are places or bodies: a prompt, never a reason to refuse or to accept.
 */
export function possibleNames(text: string): string[] {
  const runs = text.match(/\p{Lu}[\p{L}\p{M}'’-]+(?:\s+\p{Lu}[\p{L}\p{M}'’-]+)+/gu) ?? [];
  return [...new Set(runs)].filter(readsAsPersonName);
}

const fold = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "");

/** Full names and surnames of the persons already in the graph. */
function personTerms(entities: readonly Entity[]): string[] {
  const terms = new Set<string>();
  for (const person of entities.filter((e) => e.kind === "person")) {
    const names = [person.name.it, person.name.en, ...(person.aliases ?? []).map((a) => a.name)];
    for (const name of names.flatMap((n) => (n ? [fold(n).trim()] : []))) {
      terms.add(name);
      const surname = name.split(/\s+/).at(-1) ?? "";
      if (/^\p{Lu}?[\p{L}'’-]{4,}$/u.test(surname)) terms.add(surname);
    }
  }
  return [...terms].filter((term) => term.length >= 4);
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type PersonIndex = {
  /** The entity is a person, or may be one under another kind. */
  isPerson: (id: string) => boolean;
  /** The event is linked to a person by any relationship, published or not. */
  touchesPerson: (eventId: string) => boolean;
  /** The text names a person of the graph. */
  names: (text: string) => boolean;
};

export function personIndex(
  dataset: Pick<Dataset, "entities" | "events" | "relationships">,
): PersonIndex {
  const terms = personTerms(dataset.entities);
  const pattern = terms.length
    ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${terms.map(escaped).join("|")})(?![\\p{L}\\p{N}])`, "u")
    : null;
  const names = (text: string) => pattern?.test(fold(text)) ?? false;

  const persons = new Set(
    dataset.entities
      .filter((entity) => {
        if (entity.kind === "person" || entity.domain === "persons") return true;
        // The baseline row, checked byte by byte, settles kind and name together.
        if (hasOriginalKind(entity)) return false;
        if (entity.provenance.some((p) => "row" in p && p.original.kind === "person")) return true;
        return [entity.name.it, entity.name.en, ...(entity.aliases ?? []).map((a) => a.name)].some(
          (name) => name !== undefined && (readsAsPersonName(name) || names(name)),
        );
      })
      .map((entity) => entity.id),
  );
  const events = new Set(dataset.events.map((e) => e.id));
  const linked = new Set(
    dataset.relationships
      .filter((r) => persons.has(r.subject) || persons.has(r.object) || r.person_claims?.length)
      .flatMap((r) => [r.subject, r.object, ...r.events])
      .filter((id) => events.has(id)),
  );
  return {
    isPerson: (id) => persons.has(id),
    touchesPerson: (id) => linked.has(id),
    names,
  };
}
