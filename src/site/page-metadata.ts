import type { Entity, Event, Hypothesis, Language, Source } from "../model/index.ts";
import { ENTITY_KIND_LABELS, formatPartialDate, SOURCE_TYPE_LABELS } from "./format.ts";
import { choose, textOf } from "./i18n.ts";
import type { ReadModel } from "./read-model.ts";
import { EVIDENCE_SHORT } from "./visual.ts";

/**
 * Page titles and meta descriptions built from the fields of a public record.
 * A description never states more than the record: the evidence level (and the
 * open-question status of a hypothesis) comes first, so shortening the text for
 * search results can never cut it off.
 */

export const TITLE_MAX = 65;
export const DESCRIPTION_MAX = 160;
export const SITE_NAME = "Our Enemies Monitor";
/** Site name on person profiles, so that a title never puts a name next to "enemies". */
export const SITE_NAME_SHORT = "OEM";

/** Shorten at a word boundary, marking the cut with an ellipsis. */
export function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const head = space > max * 0.6 ? cut.slice(0, space) : cut;
  return `${head.replace(/[\s,;:.·(–-]+$/u, "")}…`;
}

/** `<title>`: the site name is kept when it fits, the record's own name always comes first. */
export function documentTitle(title: string, siteName: string = SITE_NAME): string {
  if (title === SITE_NAME) return title;
  const full = `${title} · ${siteName}`;
  return full.length <= TITLE_MAX ? full : clampText(title, TITLE_MAX);
}

/**
 * A person profile stays out of search engines (`noindex`, no sitemap entry)
 * until every public statement on the person has passed the person guard and
 * is indexable: one open, favourable or unchecked status is enough to exclude
 * the page. `pnpm check:seo` verifies the result on the built site.
 */
export function isSearchExcluded(
  entity: Pick<Entity, "id" | "kind">,
  model: Pick<ReadModel, "personIndexable">,
): boolean {
  return entity.kind === "person" && !model.personIndexable(entity.id);
}

/** Whether a page path inside the site (language prefix allowed) is an excluded profile. */
export function searchExcludedPages(
  model: Pick<ReadModel, "dataset" | "personIndexable">,
): (sitePath: string) => boolean {
  const ids = new Set(
    model.dataset.entities.filter((e) => isSearchExcluded(e, model)).map((entity) => entity.id),
  );
  return (sitePath) => {
    const segments = sitePath.split("/").filter(Boolean);
    if (segments[0] === "en") segments.shift();
    const [section, id] = segments;
    return segments.length === 2 && section === "entities" && id !== undefined && ids.has(id);
  };
}

export function eventDescription(event: Event, lang: Language): string {
  const level = event.evidence_level;
  const lead = [
    event.id,
    formatPartialDate(event.date.start, lang),
    level ? `${level} ${(EVIDENCE_SHORT[level][lang] ?? "").toLowerCase()}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return clampText(`${lead}. ${textOf(event.description, lang)}`, DESCRIPTION_MAX);
}

export function entityDescription(
  entity: Entity,
  counts: { direct: number; events: number; hypotheses: number },
  lang: Language,
): string {
  const name = clampText(textOf(entity.name, lang), 50);
  const kind = ENTITY_KIND_LABELS[entity.kind][lang].toLowerCase();
  return clampText(
    choose(
      lang,
      `${name} (${entity.id}), ${kind}: relazioni dirette ${counts.direct}, eventi ${counts.events}, ipotesi aperte ${counts.hypotheses}, con fonti e livello di evidenza.`,
      `${name} (${entity.id}), ${kind}: direct relationships ${counts.direct}, events ${counts.events}, open hypotheses ${counts.hypotheses}, with sources and evidence level.`,
    ),
    DESCRIPTION_MAX,
  );
}

export function hypothesisDescription(hypothesis: Hypothesis, lang: Language): string {
  return clampText(
    `${choose(lang, `${hypothesis.id}, ipotesi aperta (E5), non un fatto accertato`, `${hypothesis.id}, open hypothesis (E5), not an established fact`)}: ${textOf(hypothesis.question, lang)}`,
    DESCRIPTION_MAX,
  );
}

export function sourceDescription(source: Source, citing: number, lang: Language): string {
  const type = SOURCE_TYPE_LABELS[source.type][lang].toLowerCase();
  const publisher = source.publisher ? `, ${clampText(source.publisher, 40)}` : "";
  return clampText(
    choose(
      lang,
      `Fonte ${source.id}${publisher} (${type}), citata da ${citing} record. ${textOf(source.title, lang)}`,
      `Source ${source.id}${publisher} (${type}), cited by ${citing} records. ${textOf(source.title, lang)}`,
    ),
    DESCRIPTION_MAX,
  );
}
