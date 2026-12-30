import { geoGraticule, geoOrthographic, geoPath } from "d3-geo";
import type { FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import fine from "world-atlas/countries-50m.json" with { type: "json" };
import coarse from "world-atlas/countries-110m.json" with { type: "json" };

/**
 * The lens of the logo at cover size, with Europe under the glass. Drawn at
 * build time for the home page. It is an emblem, not a data map: no pin, no
 * thread and no red over the map, because a mark on a country would read as a
 * claim about it.
 */

export const LENS = { size: 640, centre: 320, glass: 236 } as const;

/** Numeric ids (world-atlas) of the 27 EU countries: the subject of the monitor. */
const EU = new Set(
  (
    "040 056 100 191 196 203 208 233 246 250 276 300 348 372 380 428 440 442 470 528 616 620 642 " +
    "703 705 724 752"
  ).split(" "),
);

const SCALE = 500;
type Countries = Topology<{ countries: GeometryCollection }>;

/** Islets smaller than a few pixels add bytes and no shape. */
const withoutSpecks = (d: string) =>
  d
    .split(/(?=M)/)
    .filter((ring) => ring.length > 44)
    .join("");

/** Coast and border lines without points closer than `step` degrees. Neighbours
 * share their arcs, so borders still match after thinning. */
function thinned(topology: Countries, step: number): Countries {
  const [sx, sy] = topology.transform?.scale ?? [1, 1];
  const arcs = topology.arcs.map((arc) => {
    const kept: number[][] = [];
    let [dx, dy] = [0, 0];
    arc.forEach(([x = 0, y = 0], i) => {
      dx += x;
      dy += y;
      const edge = i === 0 || i === arc.length - 1;
      if (edge || Math.hypot(dx * sx, dy * sy) >= step) {
        kept.push([dx, dy]);
        [dx, dy] = [0, 0];
      }
    });
    return kept;
  });
  return { ...topology, arcs };
}

export function lensGlobe(): { union: string; others: string; graticule: string } {
  const { centre, glass } = LENS;
  const projection = geoOrthographic()
    .rotate([-13, -51])
    .scale(SCALE)
    .translate([centre, centre])
    .clipAngle((Math.asin(glass / SCALE) * 180) / Math.PI);
  const path = geoPath(projection).digits(0);
  const land = (topology: Countries, inUnion: boolean) => {
    const world = feature(topology, topology.objects.countries) as FeatureCollection<Geometry>;
    return withoutSpecks(
      world.features
        .filter((f) => EU.has(String(f.id)) === inUnion)
        .map((f) => path(f) ?? "")
        .join(""),
    );
  };
  return {
    union: land(thinned(fine as unknown as Countries, 0.3), true),
    others: land(coarse as unknown as Countries, false),
    graticule: path(geoGraticule().step([10, 10])()) ?? "",
  };
}
