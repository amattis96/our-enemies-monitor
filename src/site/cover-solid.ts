import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Matrix4,
  PerspectiveCamera,
  SphereGeometry,
  Vector3,
} from "three";
import { type CoverShape, HAIR, LINE, line, n, type Point, polygon } from "./cover-shapes.ts";

/**
 * Solids for the covers: three.js gives the geometry and the camera, the result
 * is plain vector paths. Each convex piece becomes a mask, a few layers of
 * shade and its visible edges, like a plate engraved in several passes. Nothing
 * of this reaches the reader's browser.
 */
export type Piece = {
  geometry: BufferGeometry;
  matrix: Matrix4;
  accent?: boolean;
  /** 0 light material, 1 dark. */
  tone?: number;
  /** Draw the edges with a heavier line. */
  bold?: boolean;
};
type Vec = [number, number, number];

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
  ...look,
});
/** A rod between two points. */
export const rod = (from: Vec, to: Vec, r: number, look: Look = {}, sides = 14): Piece => {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const matrix = new Matrix4().lookAt(a, b, new Vector3(0.01, 1, 0.02));
  matrix.multiply(new Matrix4().makeRotationX(Math.PI / 2));
  matrix.setPosition(a.clone().add(b).multiplyScalar(0.5));
  return { geometry: new CylinderGeometry(r, r, a.distanceTo(b), sides), matrix, ...look };
};
/** A bent rod, in straight pieces. */
export const pipe = (points: Vec[], r: number, look: Look = {}): Piece[] =>
  points.slice(1).map((to, i) => rod(points[i] ?? to, to, r, look));

export type Camera = { project: (p: Vec) => Point; at: Vector3 };
/** The eye, what it looks at, the opening in degrees; `shift` moves the picture. */
export function camera(eye: Vec, target: Vec, opening = 30, shift: Point = [0, 0]): Camera {
  const c = new PerspectiveCamera(opening, 16 / 9, 0.1, 200);
  c.position.set(...eye);
  c.lookAt(...target);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return {
    at: c.position,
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

type Face = { points: Point[]; keys: string[]; shade: number; normal: Vector3 };

/** The faces of a piece turned to the camera, with their shade from 0 to 1. */
function faces({ geometry, matrix, tone = 0.4 }: Piece, view: Camera): Face[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const out: Face[] = [];
  for (let i = 0; i < position.count; i += 3) {
    const corner = (k: number) =>
      new Vector3().fromBufferAttribute(position, i + k).applyMatrix4(matrix);
    const [a, b, c] = [corner(0), corner(1), corner(2)];
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (normal.length() < 1e-9) continue;
    normal.normalize();
    if (normal.dot(view.at.clone().sub(a)) <= 1e-6) continue;
    const all = [a, b, c];
    out.push({
      points: all.map((v) => view.project([v.x, v.y, v.z])),
      keys: all.map((v) => [v.x, v.y, v.z].map((q) => Math.round(q * 1e4)).join()),
      shade: Math.min(1, Math.max(0, 0.86 - 0.8 * normal.dot(LIGHT)) * (0.45 + tone)),
      normal,
    });
  }
  return out;
}

/** Closed outlines of a set of faces, and the sharp edges inside it. */
function edges(list: readonly Face[]): { outline: string; sharp: string } {
  const seen = new Map<string, { a: number; b: number; face: Face }>();
  const sharp: string[] = [];
  for (const face of list)
    for (const [i, j] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ] as const) {
      const [from, to] = [face.keys[i] ?? "", face.keys[j] ?? ""];
      const twin = `${to}|${from}`;
      const other = seen.get(twin);
      if (other) {
        seen.delete(twin);
        const [p, q] = [face.points[i], face.points[j]];
        if (p && q && other.face.normal.dot(face.normal) < 0.86) sharp.push(line([p, q]));
      } else seen.set(`${from}|${to}`, { a: i, b: j, face });
    }
  // Chain what is left into loops.
  const next = new Map<string, { to: string; point: Point }[]>();
  for (const [key, { a, face }] of seen) {
    const [from = "", to = ""] = key.split("|");
    next.set(from, [...(next.get(from) ?? []), { to, point: face.points[a] ?? [0, 0] }]);
  }
  const loops: string[] = [];
  for (const start of next.keys()) {
    const loop: Point[] = [];
    let at = start;
    for (let step = next.get(at)?.pop(); step; step = next.get(at)?.pop()) {
      loop.push(step.point);
      at = step.to;
    }
    if (loop.length > 2) loops.push(polygon(loop));
  }
  return { outline: loops.join(""), sharp: sharp.join("") };
}

/** Draws the pieces, far ones first. Pieces must be convex. */
export function solids(pieces: readonly Piece[], view: Camera): CoverShape[] {
  return pieces
    .map((piece) => {
      const middle = new Vector3().applyMatrix4(piece.matrix);
      return { piece, far: middle.distanceTo(view.at) };
    })
    .sort((a, b) => b.far - a.far)
    .flatMap(({ piece }) => {
      const seen = faces(piece, view);
      const [xs, ys] = [0, 1].map((k) => seen.flatMap((f) => f.points.map((q) => q[k] ?? 0)));
      const [left, right] = [Math.min(...(xs ?? [])), Math.max(...(xs ?? []))];
      const [top, bottom] = [Math.min(...(ys ?? [])), Math.max(...(ys ?? []))];
      if (!seen.length || right < 0 || left > 640 || bottom < 0 || top > 360) return [];
      const small = Math.max(right - left, bottom - top) < 78;
      const { accent = false } = piece;
      const { outline, sharp } = edges(seen);
      const layers = (small ? FEW_LAYERS : LAYERS).map(
        (level) => edges(seen.filter((f) => f.shade > level)).outline,
      );
      return [
        { d: outline, opacity: 1, ground: true },
        { d: outline, opacity: accent ? 0.72 : 0.1, accent },
        ...layers.map((d) => ({ d, opacity: small ? 0.4 : 0.24, accent })),
        { d: sharp, opacity: 0.75, stroke: HAIR, accent },
        { d: outline, opacity: 0.95, stroke: piece.bold ? LINE : HAIR + 0.2, accent },
      ].filter((shape) => shape.d);
    });
}

/** A line on or between solids, in space. */
export const trace = (points: Vec[], view: Camera) => line(points.map(view.project));
export const patch = (points: Vec[], view: Camera) => polygon(points.map(view.project));
export const round = n;
export type { Vec };
