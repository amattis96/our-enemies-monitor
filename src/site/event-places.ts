import type { Event } from "../model/index.ts";
import { GEOGRAPHY_TOKEN_PLACES } from "../pipeline/baseline/places.ts";

/** Countries, and places that lie in one, named by incremental events but not by the baseline. */
const MORE_PLACES: Record<string, string[]> = {
  Austria: ["AT"],
  Bulgaria: ["BG"],
  Ciad: ["TD"],
  Cipro: ["CY"],
  Croazia: ["HR"],
  Danimarca: ["DK"],
  Grecia: ["GR"],
  Lettonia: ["LV"],
  Libano: ["LB"],
  "Libano meridionale": ["LB"],
  Lussemburgo: ["LU"],
  Malta: ["MT"],
  Mauritania: ["MR"],
  Moldova: ["MD"],
  Norvegia: ["NO"],
  "Repubblica di Moldavia": ["MD"],
  Serbia: ["RS"],
  Slovacchia: ["SK"],
  Slovenia: ["SI"],
  Svizzera: ["CH"],
  Ungheria: ["HU"],
};
export const PLACES = new Map(Object.entries({ ...GEOGRAPHY_TOKEN_PLACES, ...MORE_PLACES }));

/** Countries a geography names in full words. Anything else, a sea or a city alone, adds none. */
export const namedCountries = (geography: string): string[] => [
  ...new Set(geography.split(/[/;,]|\s+ed?\s+/).flatMap((token) => PLACES.get(token.trim()) ?? [])),
];

/**
 * Collected events reach `data/` without country codes, and a released one is
 * frozen. The public copy reads the codes from the event's own geography, by the
 * rule of the baseline. Codes already set and baseline records never change.
 */
export function withCountries(event: Event): Event {
  if (event.places.length > 0 || event.provenance.length > 0 || !event.geography) return event;
  const places = namedCountries(event.geography.it);
  return places.length > 0 ? { ...event, places } : event;
}
