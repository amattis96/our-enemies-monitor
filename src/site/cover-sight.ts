import { type BufferGeometry, type Matrix4, Vector3 } from "three";
import type { Point } from "./cover-shapes.ts";

/**
 * What the eye sees of convex solids in space, computed exactly.
 *
 * From the eye, a convex solid hides a convex volume: the cone through its
 * outline, behind its front faces. A face or a line is visible where it is
 * outside all those volumes. Cutting a flat convex face with a convex volume
 * leaves flat convex pieces, so nothing is approximated, and it does not matter
 * whether two solids are far apart, touch, enter one another or overlap in a
 * circle: no order of painting is needed.
 */
export type Vec = [number, number, number];
export type Segment = [Vec, Vec];
export type Loop = Point[];
/** A point is behind the plane when `a x + b y + c z < d`. */
type Plane = [a: number, b: number, c: number, d: number];
type Box = [left: number, top: number, right: number, bottom: number];
export type Face = {
  points: Vec[];
  normal: Vec;
  /** The corners, rounded, to recognise shared edges. */
  corners?: string[];
  /** The shade over the face, when it is not even. */
  shade?: Slope;
  /** The corners in a fixed order, and those of a face that lies on it. */
  key: string;
  twin: string;
};
type Project = (p: Vec) => Point;
/** A value that changes evenly over a face: `a x + b y + c z + d`. */
export type Slope = [a: number, b: number, c: number, d: number];
export type Sight = {
  front: Face[];
  back: Face[];
  /** The front faces, then the sides of the cone. */
  near: Plane[];
  cone: Plane[];
  box: Box;
  project: Project;
};

const SAME = 1e-7;
// The shift keeps round coordinates away from the border between two values.
const spot = (p: Vec) => p.map((q) => Math.round(q * 1e4 + 0.137)).join();
const side = ([a, b, c, d]: Plane, [x, y, z]: Vec) => a * x + b * y + c * z - d;
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const unit = (v: Vec): Vec => {
  const size = Math.hypot(...v) || 1;
  return [v[0] / size, v[1] / size, v[2] / size];
};
const boxOf = (points: readonly Point[]): Box => {
  const box: Box = [1e9, 1e9, -1e9, -1e9];
  for (const [x, y] of points) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  return box;
};
const apart = (a: Box, b: Box) => a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1];

/** The triangles of a geometry in the space of the scene. */
export function facesOf(geometry: BufferGeometry, matrix: Matrix4): Face[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const out: Face[] = [];
  for (let i = 0; i < position.count; i += 3) {
    const points = [0, 1, 2].map((k) =>
      new Vector3()
        .fromBufferAttribute(position, i + k)
        .applyMatrix4(matrix)
        .toArray(),
    ) as [Vec, Vec, Vec];
    const normal = cross(minus(points[1], points[0]), minus(points[2], points[0]));
    if (Math.hypot(...normal) < 1e-9) continue;
    const corners = points.map(spot);
    const turned = (list: string[]) => {
      const first = list.indexOf([...list].sort()[0] ?? "");
      return [...list.slice(first), ...list.slice(0, first)].join("|");
    };
    out.push({
      points,
      normal: unit(normal),
      corners,
      key: turned(corners),
      twin: turned([...corners].reverse()),
    });
  }
  return out;
}

/** What a convex solid shows to the eye, and the volume it hides. */
export function sight(
  faces: readonly Face[],
  eye: Vec,
  project: Project,
  /** Faces that touch the next piece of the same body: no surface, so nothing lies on them. */
  inner: ReadonlySet<string> = new Set(),
): Sight {
  const [front, back]: [Face[], Face[]] = [[], []];
  for (const face of faces) {
    const [a] = face.points;
    (a && dot(face.normal, minus(eye, a)) > 1e-6 ? front : back).push(face);
  }
  const near = new Map<string, Plane>();
  const between = new Map<string, Plane>();
  const open = new Map<string, Segment>();
  for (const { points, corners = [], normal, key } of front) {
    const plane: Plane = [...normal, dot(normal, points[0] ?? [0, 0, 0])];
    (inner.has(key) ? between : near).set(plane.map((v) => Math.round(v * 1e4)).join(), plane);
    for (const [i, a] of points.entries()) {
      const next = (i + 1) % points.length;
      if (!open.delete(`${corners[next]}|${corners[i]}`))
        open.set(`${corners[i]}|${corners[next]}`, [a, points[next] ?? a]);
    }
  }
  const middle = [0, 1, 2].map(
    (k) => faces.reduce((sum, f) => sum + (f.points[0]?.[k] ?? 0), 0) / (faces.length || 1),
  ) as Vec;
  const cone = [...open.values()].map(([a, b]): Plane => {
    const normal = unit(cross(minus(a, eye), minus(b, eye)));
    const plane: Plane = [...normal, dot(normal, eye)];
    return side(plane, middle) < 0 ? plane : (plane.map((v) => -v) as Plane);
  });
  return {
    front,
    back,
    near: [...near.values()],
    cone: [...cone, ...between.values()],
    box: boxOf(front.flatMap((f) => f.points.map(project))),
    project,
  };
}

/** `over`: how deep a point must lie under the front of the solid to be hidden. */
type Hider = { volume: Sight; over: number };
/** Two surfaces in the same plane: the one written later is above. */
const THIN = 0.002;

/** The parts of a flat convex face that no volume hides. */
export function hide(face: Face, hiders: readonly Hider[]): Face[] {
  let left = [face.points];
  let boxes: Box[] = [];
  const measure = (volume: Sight) => left.map((points) => boxOf(points.map(volume.project)));
  for (const { volume, over } of hiders) {
    if (!left.length) break;
    if (boxes.length !== left.length) boxes = measure(volume);
    if (boxes.every((box) => apart(box, volume.box))) continue;
    const deep = Math.abs(over) === 1 ? over * THIN : over;
    const before = left;
    left = left.flatMap((points, i) => {
      const box = boxes[i];
      return box && apart(box, volume.box) ? [points] : outside(points, volume, deep);
    });
    if (left.length !== before.length || left.some((points, i) => points !== before[i])) boxes = [];
  }
  return left.map((points) => (points === face.points ? face : { ...face, points }));
}

/** The value over a triangle that has these values at its corners. */
export function slope(points: readonly Vec[], values: readonly number[]): Slope {
  const [p = [0, 0, 0], q = p, r = p] = points;
  const [u = 0, v = 0, w = 0] = values;
  const [e, f] = [minus(q, p), minus(r, p)];
  const [ee, ef, ff] = [dot(e, e), dot(e, f), dot(f, f)];
  const size = ee * ff - ef * ef || 1;
  const [s, t] = [((v - u) * ff - (w - u) * ef) / size, ((w - u) * ee - (v - u) * ef) / size];
  const way: Vec = [s * e[0] + t * f[0], s * e[1] + t * f[1], s * e[2] + t * f[2]];
  return [...way, u - dot(way, p)];
}
/** The part of a flat convex face where the value is above a level. */
export function above(points: Vec[], [a, b, c, d]: Slope, level: number): Vec[] {
  const value = ([x, y, z]: Vec) => a * x + b * y + c * z + d - level;
  const values = points.map(value);
  if (values.every((v) => v > 0)) return points;
  return points.flatMap((p, i) => {
    const next = (i + 1) % points.length;
    const [v, w] = [values[i] ?? 0, values[next] ?? 0];
    const own = v > 0 ? [p] : [];
    return v > 0 === w > 0 ? own : [...own, along(p, points[next] ?? p, v / (v - w))];
  });
}

function outside(points: Vec[], { near, cone, project }: Sight, deep: number): Vec[][] {
  const cuts: [Plane, number][] = [];
  for (const [planes, depth] of [
    [cone, 0],
    [near, deep],
  ] as const)
    for (const plane of planes) {
      let [inside, out] = [0, 0];
      for (const p of points) {
        const s = side(plane, p) + depth;
        if (s < -SAME) inside++;
        else if (s > SAME) out++;
      }
      if (!inside) return [points];
      if (out) cuts.push([plane, depth]);
    }
  const kept: Vec[][] = [];
  let rest = points;
  for (const [plane, depth] of cuts) {
    const [inner, outer]: [Vec[], Vec[]] = [[], []];
    for (const [i, a] of rest.entries()) {
      const b = rest[(i + 1) % rest.length] ?? a;
      const [p, q] = [side(plane, a) + depth, side(plane, b) + depth];
      if (p <= SAME) inner.push(a);
      if (p >= -SAME) outer.push(a);
      if ((p < -SAME && q > SAME) || (p > SAME && q < -SAME)) {
        const middle = along(a, b, p / (p - q));
        inner.push(middle);
        outer.push(middle);
      }
    }
    if (outer.length > 2) kept.push(outer);
    // Nothing is left to hide: the face stays whole.
    if (inner.length < 3) return [points];
    rest = inner;
  }
  // Too little to be seen: cutting it away would only leave crumbs along the edge.
  return size(rest.map(project)) < 0.03 ? [points] : kept;
}

/** The parts of a line that no volume hides. */
export function hideLine([a, b]: Segment, volumes: readonly Sight[], deep: number): Segment[] {
  let left: [number, number][] = [[0, 1]];
  let box: Box | undefined;
  for (const volume of volumes) {
    box ??= boxOf([volume.project(a), volume.project(b)]);
    if (apart(box, volume.box)) continue;
    let [from, to] = [0, 1];
    for (const [planes, depth] of [
      [volume.cone, 1e-5],
      [volume.near, deep],
    ] as const)
      for (const plane of planes) {
        const [p, q] = [side(plane, a) + depth, side(plane, b) + depth];
        if (p >= 0 && q >= 0) from = 2;
        else if (p > 0) from = Math.max(from, p / (p - q));
        else if (q > 0) to = Math.min(to, p / (p - q));
        if (from >= to) break;
      }
    if (from >= to) continue;
    left = left.flatMap(([s, e]) =>
      (
        [
          [s, Math.min(e, from)],
          [Math.max(s, to), e],
        ] as [number, number][]
      ).filter(([s1, e1]) => e1 - s1 > 1e-6),
    );
    if (!left.length) return [];
  }
  return left.map(([s, e]) => [s ? along(a, b, s) : a, e < 1 ? along(a, b, e) : b]);
}

/** The line along which the visible sides of two solids cross. */
export function joints(a: Sight, b: Sight): Segment[] {
  if (apart(a.box, b.box)) return [];
  const planeOf = (face: Face): Plane => [
    ...face.normal,
    dot(face.normal, face.points[0] ?? [0, 0, 0]),
  ];
  const crosses = (face: Face, plane: Plane) => {
    const sides = face.points.map((p) => side(plane, p));
    return Math.min(...sides) < -SAME && Math.max(...sides) > SAME;
  };
  // A face wholly in front of one side of the other solid cannot enter it.
  const entering = (faces: Face[], { near }: Sight) =>
    faces.filter((f) => near.every((plane) => f.points.some((p) => side(plane, p) < -SAME)));
  const [mine, theirs] = [entering(a.front, b), entering(b.front, a)];
  const out: Segment[] = [];
  for (const f of mine) {
    const plane = planeOf(f);
    for (const g of theirs) {
      const other = planeOf(g);
      if (!crosses(g, plane) || !crosses(f, other)) continue;
      const one = section(f.points, other);
      const line = one && within(one, g);
      if (line) out.push(line);
    }
  }
  return out;
}
function section(points: Vec[], plane: Plane): Segment | undefined {
  const ends: Vec[] = [];
  for (const [i, a] of points.entries()) {
    const b = points[(i + 1) % points.length] ?? a;
    const [p, q] = [side(plane, a), side(plane, b)];
    if (p < 0 !== q < 0) ends.push(along(a, b, p / (p - q)));
  }
  return ends[0] && ends[1] ? [ends[0], ends[1]] : undefined;
}
function within([a, b]: Segment, { points, normal }: Face): Segment | undefined {
  let [from, to] = [0, 1];
  for (const [i, p] of points.entries()) {
    const edge = unit(cross(minus(points[(i + 1) % points.length] ?? p, p), normal));
    const plane: Plane = [...edge, dot(edge, p)];
    const [s, e] = [side(plane, a), side(plane, b)];
    if (s > 0 && e > 0) return undefined;
    if (s > 0) from = Math.max(from, s / (s - e));
    else if (e > 0) to = Math.min(to, s / (s - e));
  }
  return to - from > 1e-6 ? [along(a, b, from), along(a, b, to)] : undefined;
}

/** The outline of faces that share edges, as closed loops in the picture, all turning one way. */
export function region(faces: readonly Vec[][], project: Project): Loop[] {
  let open = new Map<string, { from: string; to: string; a: Vec; b: Vec }[]>();
  const put = (a: Vec, b: Vec) => {
    const [from, to] = [spot(a), spot(b)];
    if (from === to) return;
    const twins = open.get(`${to}|${from}`);
    if (twins?.length) {
      twins.pop();
      return;
    }
    const key = `${from}|${to}`;
    open.set(key, [...(open.get(key) ?? []), { from, to, a, b }]);
  };
  for (const points of faces) {
    const flat = points.map(project);
    const turn = flat.reduce((sum, [x, y], i) => {
      const [u, v] = flat[(i + 1) % flat.length] ?? [x, y];
      return sum + x * v - u * y;
    }, 0);
    const list = turn > 0 ? [...points].reverse() : points;
    for (const [i, a] of list.entries()) put(a, list[(i + 1) % list.length] ?? a);
  }
  // A cut may end in the middle of a neighbour's edge: split that edge there and pair again.
  const loose = [...open.values()].flat();
  const ends = [...new Map(loose.map((e) => [e.from, e.a])).values()];
  open = new Map();
  for (const { a, b } of loose) {
    const way = minus(b, a);
    const long = dot(way, way);
    const stops = ends
      .map((p) => ({ p, t: dot(minus(p, a), way) / long }))
      .filter(({ p, t }) => {
        if (t <= 1e-6 || t >= 1 - 1e-6) return false;
        const off = minus(p, along(a, b, t));
        return dot(off, off) < 1e-10;
      })
      .sort((p, q) => p.t - q.t)
      .map(({ p }) => p);
    const list = [a, ...stops, b];
    for (const [i, p] of list.slice(1).entries()) put(list[i] ?? p, p);
  }
  const next = new Map<string, { to: string; a: Vec }[]>();
  for (const { from, to, a } of [...open.values()].flat())
    next.set(from, [...(next.get(from) ?? []), { to, a }]);
  const loops: Loop[] = [];
  for (const start of next.keys())
    while (next.get(start)?.length) {
      const loop: Loop = [];
      let at = start;
      for (
        let step = next.get(at)?.pop();
        step;
        step = at === start ? undefined : next.get(at)?.pop()
      ) {
        loop.push(project(step.a));
        at = step.to;
      }
      const short = straight([...loop, loop[0] ?? [0, 0]]).slice(0, -1);
      if (short.length > 2 && size(short) > 0.05) loops.push(short);
    }
  return loops;
}
const size = (loop: Loop) =>
  Math.abs(
    loop.reduce((sum, [x, y], i) => {
      const [u, v] = loop[(i + 1) % loop.length] ?? [x, y];
      return sum + x * v - u * y;
    }, 0) / 2,
  );

/** Leaves out the points that lie on the line between their neighbours. */
function straight(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const [i, p] of points.entries()) {
    const [a, b] = [out.at(-1), points[i + 1]];
    if (a && b) {
      const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
      const off = Math.abs((p[0] - a[0]) * uy - (p[1] - a[1]) * ux) / (Math.hypot(ux, uy) || 1);
      const ahead = (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]) >= 0;
      if (off < 0.04 && ahead) continue;
    }
    out.push(p);
  }
  return out;
}

/** Segments joined end to end into lines of the picture. */
export function curves(segments: readonly Segment[], project: Project): Point[][] {
  const name = ([x, y]: Point) => `${Math.round(x * 20 + 0.137)},${Math.round(y * 20 + 0.137)}`;
  const list = segments
    .map(([a, b]) => [project(a), project(b)] as const)
    .filter(([a, b]) => name(a) !== name(b));
  const at = new Map<string, number[]>();
  for (const [i, ends] of list.entries())
    for (const end of ends) at.set(name(end), [...(at.get(name(end)) ?? []), i]);
  const used = new Set<number>();
  const out: Point[][] = [];
  const follow = (line: Point[]) => {
    for (;;) {
      const tip = line.at(-1);
      if (!tip) return;
      const i = at.get(name(tip))?.find((k) => !used.has(k));
      const ends = i === undefined ? undefined : list[i];
      if (i === undefined || !ends) return;
      used.add(i);
      line.push(name(ends[0]) === name(tip) ? ends[1] : ends[0]);
    }
  };
  for (const [i, [a, b]] of list.entries()) {
    if (used.has(i)) continue;
    used.add(i);
    const line: Point[] = [a, b];
    follow(line);
    line.reverse();
    follow(line);
    out.push(straight(line));
  }
  return out;
}
