import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  PerspectiveCamera,
  SphereGeometry,
  Vector3,
} from "three";
import { type CoverShape, HAIR, LINE, line, type Point, polygon, range } from "./cover-shapes.ts";
import {
  above,
  curves,
  type Face,
  facesOf,
  hide,
  hideLine,
  joints,
  type Loop,
  region,
  type Segment,
  type Slope,
  sight,
  slope,
  type Vec,
} from "./cover-sight.ts";

/**
 * Solids for the covers: three.js gives the geometry and the camera, the result
 * is plain vector paths: a mask, a few layers of shade and the visible edges,
 * like a plate engraved in several passes. Nothing of this reaches the reader's
 * browser.
 *
 * All the things of a scene go in one call of `solids`, in one space. What hides
 * what is computed from their position (`cover-sight.ts`), never from the order
 * in which they are written. Parts that meet must touch or enter one another:
 * the line of the joint is drawn by itself.
 */
export type Piece = {
  geometry: BufferGeometry;
  matrix: Matrix4;
  accent?: boolean;
  /** 0 light material, 1 dark. */
  tone?: number;
  /** Draw the edges with a heavier line. */
  bold?: boolean;
  /** A curved surface: the shade changes across its faces instead of from one to the next. */
  smooth?: boolean;
  /** Glass: what is behind or inside stays visible. */
  clear?: boolean;
  /** Pieces with the same body are one surface, with no line where they meet. Set by `weld`. */
  body?: object;
};
/** A drawing in space: lines, or flat convex areas, on a solid or on their own. Solids hide it. */
export type Mark = {
  lines?: Vec[][];
  areas?: Vec[][];
  opacity: number;
  stroke?: number;
  accent?: boolean;
  ground?: boolean;
  /** Painted last, as a film over what it covers. */
  clear?: boolean;
};

/** Where a piece stands: `turn` in radians around x, y, z. */
export const place = (at: Vec, turn: Vec = [0, 0, 0], size: Vec = [1, 1, 1]) => {
  const m = new Matrix4().makeTranslation(...at);
  m.multiply(new Matrix4().makeRotationY(turn[1]));
  m.multiply(new Matrix4().makeRotationX(turn[0]));
  m.multiply(new Matrix4().makeRotationZ(turn[2]));
  return m.multiply(new Matrix4().makeScale(...size));
};
type Look = Omit<Piece, "geometry" | "matrix">;
export const block = (at: Vec, size: Vec, look: Look = {}, turn?: Vec): Piece => ({
  geometry: new BoxGeometry(...size),
  matrix: place(at, turn),
  ...look,
});
/** A cylinder, or a cone frustum when the two radii differ. */
export const drum = (
  at: Vec,
  [top, bottom, height]: Vec,
  look: Look = {},
  turn?: Vec,
  sides = 26,
): Piece => ({
  geometry: new CylinderGeometry(top, bottom, height, sides),
  matrix: place(at, turn),
  ...look,
});
export const cone = (
  at: Vec,
  [r, height]: [number, number],
  look: Look = {},
  turn?: Vec,
): Piece => ({
  geometry: new ConeGeometry(r, height, 32),
  matrix: place(at, turn),
  ...look,
});
export const ball = (at: Vec, r: number, look: Look = {}): Piece => ({
  geometry: new SphereGeometry(r, 28, 18),
  matrix: place(at),
  smooth: true,
  ...look,
});
/** A rod between two points; with two radii, the first one is at the start. */
export const rod = (
  from: Vec,
  to: Vec,
  r: number | [number, number],
  look: Look = {},
  sides = 14,
): Piece => {
  const [start, end] = typeof r === "number" ? [r, r] : r;
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const matrix = new Matrix4().lookAt(a, b, new Vector3(0.01, 1, 0.02));
  matrix.multiply(new Matrix4().makeRotationX(Math.PI / 2));
  matrix.setPosition(a.clone().add(b).multiplyScalar(0.5));
  return { geometry: new CylinderGeometry(start, end, a.distanceTo(b), sides), matrix, ...look };
};
/** Joins pieces into one body, without a line where they meet. */
export const weld = (pieces: Piece[]): Piece[] => {
  const body = {};
  return pieces.map((piece) => ({ ...piece, body }));
};

/** A closed convex piece between two rings with the same number of corners. */
const between = (from: Vec[], to: Vec[], look: Look): Piece => {
  const middle = (ring: Vec[]) =>
    [0, 1, 2].map((k) => ring.reduce((sum, p) => sum + (p[k] ?? 0), 0) / ring.length) as Vec;
  const [a, b] = [middle(from), middle(to)];
  const corners = from.flatMap((p, i): Vec[] => {
    const next = (i + 1) % from.length;
    const [q, r, s] = [from[next] ?? p, to[i] ?? p, to[next] ?? p];
    return [p, r, q, q, r, s, a, p, q, b, s, r];
  });
  // The corners must turn the same way seen from outside, whatever way the rings go.
  const [p, q, r] = [from[0] ?? a, from[1] ?? a, to[0] ?? b].map((v) => new Vector3(...v));
  const out = r && q && p ? r.clone().sub(p).cross(q.clone().sub(p)) : new Vector3();
  const centre = new Vector3(...a).add(new Vector3(...b)).multiplyScalar(0.5);
  const flip = p ? out.dot(p.clone().sub(centre)) < 0 : false;
  if (flip)
    for (let i = 0; i < corners.length; i += 3)
      [corners[i], corners[i + 1]] = [corners[i + 1] ?? a, corners[i] ?? a];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(corners.flat(), 3));
  return { geometry, matrix: new Matrix4(), smooth: true, ...look };
};

/** A bent rod: each bend is a mitre, so that the surface goes on without a gap. */
export const pipe = (points: Vec[], r: number, look: Look = {}, sides = 14): Piece[] => {
  const at = points.map((p) => new Vector3(...p));
  const way = at.slice(1).map((p, i) =>
    p
      .clone()
      .sub(at[i] ?? p)
      .normalize(),
  );
  const [start, along] = [at[0], way[0]];
  if (!start || !along) return [];
  const side = new Vector3(0.013, 1, 0.021).cross(along);
  if (side.length() < 0.1) side.set(1, 0, 0).cross(along);
  side.normalize();
  const up = along.clone().cross(side);
  let ring = range(sides).map((i) => {
    const t = (i * 2 * Math.PI) / sides;
    return start
      .clone()
      .addScaledVector(side, r * Math.cos(t))
      .addScaledVector(up, r * Math.sin(t));
  });
  return weld(
    way.map((go, i) => {
      const end = at[i + 1] ?? start;
      const mitre = go.clone().add(way[i + 1] ?? go);
      const next = ring.map((p) =>
        p.clone().addScaledVector(go, end.clone().sub(p).dot(mitre) / go.dot(mitre)),
      );
      const piece = between(
        ring.map((p) => p.toArray()),
        next.map((p) => p.toArray()),
        look,
      );
      ring = next;
      return piece;
    }),
  );
};

/** A turned solid on a vertical axis, from its outline: pairs of radius and height, going up. */
export const lathe = (
  [x, z]: Point,
  outline: readonly Point[],
  look: Look = {},
  sides = 28,
): Piece[] => {
  const ring = ([r, y]: Point) =>
    range(sides).map((i): Vec => {
      const t = (i * 2 * Math.PI) / sides;
      // A point of the axis would make faces without an area.
      return [x + Math.max(r, 1e-3) * Math.cos(t), y, z + Math.max(r, 1e-3) * Math.sin(t)];
    });
  return weld(outline.slice(1).map((to, i) => between(ring(outline[i] ?? to), ring(to), look)));
};
/** The outline of a dome: a quarter of a circle from its rim up to the top. */
export const dome = (r: number, y: number, height = r, steps = 9): Point[] =>
  range(steps + 1).map((i) => {
    const t = (i * Math.PI) / 2 / steps;
    return [r * Math.cos(t), y + height * Math.sin(t)];
  });
/** A thin plate with the given corners, in order; `thick` is its depth. */
export const sheet = (corners: Vec[], thick: number, look: Look = {}): Piece => {
  const [a, b, c] = corners.map((p) => new Vector3(...p));
  if (!a || !b || !c) throw new Error("a sheet needs three corners");
  const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  const moved = (by: number) =>
    corners.map((p) => new Vector3(...p).addScaledVector(normal, by).toArray());
  return between(moved(-thick / 2), moved(thick / 2), { smooth: false, ...look });
};

/** Lines in space. */
export const drawn = (lines: Vec[][], opacity: number, look: Partial<Mark> = {}): Mark => ({
  lines,
  opacity,
  stroke: HAIR,
  ...look,
});
/** Flat convex areas in space; neighbours that share an edge become one. */
export const laid = (areas: Vec[][], opacity: number, look: Partial<Mark> = {}): Mark => ({
  areas,
  opacity,
  ...look,
});
/** The areas between two lines with the same number of points, for what follows a curve. */
export const strip = (a: Vec[], b: Vec[]): Vec[][] =>
  a.slice(1).map((p, i) => [a[i] ?? p, p, b[i + 1] ?? p, b[i] ?? p]);

export type Camera = { project: (p: Vec) => Point; at: Vector3; way: Vector3 };
/** The eye, what it looks at, the opening in degrees; `shift` moves the picture. */
export function camera(eye: Vec, target: Vec, opening = 30, shift: Point = [0, 0]): Camera {
  const c = new PerspectiveCamera(opening, 16 / 9, 0.1, 200);
  c.position.set(...eye);
  c.lookAt(...target);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return {
    at: c.position,
    way: c.getWorldDirection(new Vector3()),
    project: (p) => {
      const v = new Vector3(...p).project(c);
      return [320 + v.x * 320 + shift[0], 180 - v.y * 180 + shift[1]];
    },
  };
}

const LAYERS = [0.2, 0.36, 0.52, 0.68, 0.84];
/** Small pieces take fewer passes: the eye does not see them and the page weighs less. */
const FEW_LAYERS = [0.34, 0.64];
const LIGHT = new Vector3(-0.45, 0.85, 0.55).normalize();

/** How far a drawing may lie under a surface and still be on it, in units of the scene. */
const ON = 0.03;

const shadeOf = (normal: Vec, tone: number) =>
  Math.min(
    1,
    Math.max(0, 0.86 - 0.8 * (normal[0] * LIGHT.x + normal[1] * LIGHT.y + normal[2] * LIGHT.z)) *
      (0.45 + tone),
  );
const isMark = (item: Piece | Mark): item is Mark => "opacity" in item;

type Solid = { piece: Piece; body: object; seen: ReturnType<typeof sight> };

/** What the eye sees of each piece. The tests compare it with rays. */
export function visible(pieces: readonly Piece[], view: Camera) {
  const eye: Vec = [view.at.x, view.at.y, view.at.z];
  const shapes = pieces.map((piece) => ({
    piece,
    body: piece.body ?? piece,
    faces: facesOf(piece.geometry, piece.matrix),
  }));
  // Faces of one body that touch each other are inside it.
  const twins = new Map<object, Set<string>>();
  for (const { body, faces } of shapes) {
    const own = twins.get(body) ?? new Set();
    for (const { twin } of faces) own.add(twin);
    twins.set(body, own);
  }
  const all = shapes.map(({ piece, body, faces }): Solid => {
    const inner = piece.body ? twins.get(body) : undefined;
    return { piece, body, seen: sight(faces, eye, view.project, inner) };
  });
  const bodies = new Map<object, Solid[]>();
  for (const solid of all) bodies.set(solid.body, [...(bodies.get(solid.body) ?? []), solid]);
  const inside = ({ seen: { box } }: Solid) =>
    box[2] >= 0 && box[0] <= 640 && box[3] >= 0 && box[1] <= 360;
  /** What can hide a piece: every solid one, and for glass its own body too. */
  const hiders = (body: object) =>
    all.filter((b) => (!b.piece.clear || b.body === body) && inside(b));
  return [...bodies.values()].flatMap((solids) => {
    const [first] = solids;
    if (!first || !solids.some(inside)) return [];
    const others = hiders(first.body);
    const touching = (solids.length > 1 && twins.get(first.body)) || new Set<string>();
    const shaded = shades(solids, touching);
    const parts = solids.filter(inside).map((solid) => {
      const whole = solid.seen.front
        .filter((f) => !touching.has(f.key))
        .map((face) => shaded(face, solid.piece));
      const number = all.indexOf(solid);
      const faces = whole.flatMap((face) =>
        hide(
          face,
          others.flatMap((o) =>
            o === solid
              ? []
              : [{ volume: o.seen, over: !solid.piece.body && all.indexOf(o) > number ? -1 : 1 }],
          ),
        ),
      );
      return { solid, whole, faces };
    });
    return [{ body: first.body, parts, others }];
  });
}

/** Draws the things of a scene, each where the others leave it visible. */
export function solids(items: readonly (Piece | Mark)[], view: Camera): CoverShape[] {
  const pieces = items.filter((item): item is Piece => !isMark(item));
  const bodies = visible(pieces, view);
  // Equal looks share one path: the visible parts never overlap.
  const looks = new Map<string, { rank: number; shape: CoverShape; d: string[] }>();
  const add = (rank: number, shape: Omit<CoverShape, "d">, d: string) => {
    if (!d) return;
    const key = `${rank} ${JSON.stringify(shape)}`;
    const look = looks.get(key) ?? { rank, shape: { ...shape, d: "" }, d: [] };
    look.d.push(d);
    looks.set(key, look);
  };
  const flat = (loops: Loop[]) => loops.map(polygon).join("");
  const lines = (segments: Segment[]) => curves(segments, view.project).map(line).join("");

  for (const { parts, others } of bodies) {
    const clear = parts.some(({ solid }) => solid.piece.clear);
    const hidden = (segments: Segment[], own?: Solid) =>
      segments.flatMap((s) =>
        hideLine(
          s,
          others.filter((o) => o !== own).map((o) => o.seen),
          0.004,
        ),
      );
    const groups = new Map<string, typeof parts>();
    const boxes = parts.map(({ solid }) => solid.seen.box);
    const span = (k: 0 | 1) =>
      Math.max(...boxes.map((b) => b[k + 2] ?? 0)) - Math.min(...boxes.map((b) => b[k]));
    const small = Math.max(span(0), span(1)) < 78;
    for (const part of parts) {
      const { accent = false } = part.solid.piece;
      const key = `${small} ${accent}`;
      groups.set(key, [...(groups.get(key) ?? []), part]);
    }
    for (const [key, group] of groups) {
      const [small, accent] = key.split(" ").map((word) => word === "true") as [boolean, boolean];
      const faces = group.flatMap(({ solid: { piece }, faces: seen }) =>
        seen.map(({ points, normal, shade }) => ({
          points,
          shade: shade ?? ([0, 0, 0, shadeOf(normal, piece.tone ?? 0.4)] as Slope),
        })),
      );
      const area = (level?: number) =>
        flat(
          region(
            faces.map(({ points, shade }) =>
              level === undefined ? points : above(points, shade, level),
            ),
            view.project,
          ),
        );
      const whole = area();
      if (clear) {
        add(7, { opacity: 0.1, accent }, whole);
        add(7, { opacity: 0.1, accent }, area(0.36));
        continue;
      }
      add(0, { opacity: 1, ground: true }, whole);
      add(1, { opacity: accent ? 0.72 : 0.1, accent }, whole);
      for (const level of small ? FEW_LAYERS : LAYERS)
        add(2 + level, { opacity: small ? 0.4 : 0.24, accent }, area(level));
    }
    // The edges belong to the body: where its pieces meet there is none.
    const { outline, sharp } = edgesOf(parts);
    for (const [accent, bold] of [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ] as const) {
      const mine = (edge: Edge) =>
        (edge.part.piece.accent ?? false) === accent && (edge.part.piece.bold ?? false) === bold;
      const cut = (edges: Edge[]) =>
        lines(edges.filter(mine).flatMap(({ line: s, part }) => hidden([s], part)));
      add(clear ? 8 : 4, { opacity: clear ? 0.5 : 0.75, stroke: HAIR, accent }, cut(sharp));
      add(clear ? 8 : 5, { opacity: 0.95, stroke: bold ? LINE : HAIR + 0.2, accent }, cut(outline));
    }
  }
  // Where a solid enters another one.
  for (const [i, a] of bodies.entries())
    for (const b of bodies.slice(0, i))
      for (const p of a.parts)
        for (const q of b.parts) {
          if (p.solid.piece.clear || q.solid.piece.clear) continue;
          const meet = joints(p.solid.seen, q.solid.seen);
          if (!meet.length) continue;
          const accent = Boolean(p.solid.piece.accent || q.solid.piece.accent);
          const open = meet.flatMap((s) =>
            hideLine(
              s,
              a.others.map((o) => o.seen),
              0.004,
            ),
          );
          add(5, { opacity: 0.95, stroke: HAIR + 0.2, accent }, lines(open));
        }
  const opaque = bodies[0]
    ? bodies.flatMap(({ parts }) => parts.map(({ solid }) => solid)).filter((s) => !s.piece.clear)
    : [];
  for (const [i, { lines: drawing, areas, clear, ...look }] of items.filter(isMark).entries()) {
    const volumes = opaque.map((s) => s.seen);
    const rank = (clear ? 9 : areas ? 3 : 6) + i / 1000;
    const seen = (areas ?? []).flatMap((points) =>
      hide(
        { points, normal: [0, 0, 0], key: "", twin: "" },
        volumes.map((volume) => ({ volume, over: ON })),
      ),
    );
    const d = areas
      ? flat(
          region(
            seen.map((face) => face.points),
            view.project,
          ),
        )
      : lines(
          (drawing ?? []).flatMap((points) =>
            points.slice(1).flatMap((to, k) => hideLine([points[k] ?? to, to], volumes, ON)),
          ),
        );
    add(rank, look, d);
  }
  return [...looks.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ shape, d }) => ({ ...shape, d: d.join("") }));
}

/** Gives the faces of a curved body a shade that goes on from each to the next. */
function shades(solids: readonly Solid[], touching: ReadonlySet<string>) {
  const around = new Map<string, Vec[]>();
  for (const { piece, seen } of solids)
    if (piece.smooth)
      for (const { corners = [], normal, key } of [...seen.front, ...seen.back])
        if (!touching.has(key))
          for (const corner of corners) around.set(corner, [...(around.get(corner) ?? []), normal]);
  return (face: Face, { smooth, tone = 0.4 }: Piece): Face => {
    if (!smooth) return face;
    const own = new Vector3(...face.normal);
    const values = (face.corners ?? []).map((corner) => {
      const sum = new Vector3();
      // Beyond a sharp edge another surface begins.
      for (const normal of around.get(corner) ?? [])
        if (own.dot(new Vector3(...normal)) > 0.7) sum.add(new Vector3(...normal));
      return shadeOf(sum.normalize().toArray(), tone);
    });
    return { ...face, shade: slope(face.points, values) };
  };
}

type Edge = { line: Segment; part: Solid };
/** The outline of a body towards the eye, and the sharp edges inside it. */
function edgesOf(parts: readonly { solid: Solid; whole: Face[] }[]) {
  const open = new Map<string, { edge: Edge; normal: Vec }>();
  const sharp: Edge[] = [];
  for (const { solid, whole } of parts)
    for (const { points, corners = [], normal } of whole)
      for (const [i, a] of points.entries()) {
        const next = (i + 1) % points.length;
        const edge: Edge = { line: [a, points[next] ?? a], part: solid };
        const twin = `${corners[next]}|${corners[i]}`;
        const other = open.get(twin);
        if (!other) {
          open.set(`${corners[i]}|${corners[next]}`, { edge, normal });
          continue;
        }
        open.delete(twin);
        const [p, q] = [other.normal, normal];
        if (p[0] * q[0] + p[1] * q[1] + p[2] * q[2] < 0.86) sharp.push(edge);
      }
  return { outline: [...open.values()].map(({ edge }) => edge), sharp };
}

/** The part of a line, or of a closed outline, in front of the eye: what lies behind it has no picture. */
function ahead(points: Vec[], { at, way }: Camera, closed: boolean): Vec[][] {
  const depth = (p: Vec) => way.dot(new Vector3(...p).sub(at)) - 0.2;
  if (points.every((p) => depth(p) > 0)) return [points];
  const out: Vec[][] = [[]];
  for (const [i, p] of points.entries()) {
    const d = depth(p);
    if (d > 0) out.at(-1)?.push(p);
    const next = points[closed ? (i + 1) % points.length : i + 1];
    if (!next || d > 0 === depth(next) > 0) continue;
    if (d <= 0 && !closed) out.push([]);
    const t = d / (d - depth(next));
    out.at(-1)?.push(new Vector3(...p).lerp(new Vector3(...next), t).toArray());
  }
  return out.filter((part) => part.length > 1);
}
/** A line or an area in space for what is drawn outside `solids`: floors, shadows, landscapes. */
export const trace = (points: Vec[], view: Camera) =>
  ahead(points, view, false)
    .map((part) => line(part.map(view.project)))
    .join("");
export const patch = (points: Vec[], view: Camera) =>
  ahead(points, view, true)
    .map((part) => polygon(part.map(view.project)))
    .join("");
export type { Vec };
