import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { buildCover, coverScenes } from "../src/site/cover.ts";
import type { CoverShape } from "../src/site/cover-shapes.ts";
import type { Camera, Mark, Piece, Vec } from "../src/site/cover-solid.ts";
import { COVER_SUBJECTS } from "../src/site/cover-subjects.ts";

type Scene = { items: readonly (Piece | Mark)[]; view: Camera };
const { calls } = vi.hoisted(() => ({ calls: [] as unknown[] }));
vi.mock("../src/site/cover-solid.ts", async (original) => {
  const real = await original<typeof import("../src/site/cover-solid.ts")>();
  return {
    ...real,
    solids: (items: Scene["items"], view: Camera) => {
      calls.push({ items, view });
      return real.solids(items, view);
    },
  };
});
const { ball, block, camera, drawn, drum, laid, lathe, pipe, rod, solids, visible, weld } =
  await import("../src/site/cover-solid.ts");

const piecesOf = ({ items }: Scene) =>
  items.filter((item): item is Piece => "geometry" in item && !item.clear);
const scenes = COVER_SUBJECTS.flatMap((subject) =>
  coverScenes(subject).flatMap((_, turn) =>
    [0, 1].map((k) => {
      calls.length = 0;
      buildCover(
        { id: `SAMPLE-${turn * 3 + k}`, title: { it: "" }, summary: { it: "" } },
        turn,
        subject,
      );
      return { name: `${subject}-${turn}`, calls: [...calls] as Scene[] };
    }),
  ),
);
const solid = scenes.flatMap(({ name, calls: [scene] }) => (scene ? [{ name, scene }] : []));

/** What a ray from the eye meets first: a second opinion that shares no code with the engine. */
function firstHit(pieces: readonly Piece[], view: Camera) {
  const meshes = pieces.map((piece) => {
    const mesh = new Mesh(piece.geometry, new MeshBasicMaterial({ side: DoubleSide }));
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(piece.matrix);
    mesh.matrixWorld.copy(piece.matrix);
    return mesh;
  });
  return (p: Vec) => {
    const to = new Vector3(...p).sub(view.at);
    const hits = new Raycaster(view.at, to.clone().normalize()).intersectObjects(meshes, false);
    const nearest = (but?: Piece) =>
      hits.find(({ object }) => object !== meshes[but ? pieces.indexOf(but) : -1])?.distance ??
      Number.POSITIVE_INFINITY;
    return { own: to.length(), nearest };
  };
}
const middle = (points: readonly Vec[]) =>
  [0, 1, 2].map((k) => points.reduce((s, p) => s + (p[k] ?? 0), 0) / points.length) as Vec;
const area = (points: readonly Vec[], view: Camera) => {
  const flat = points.map(view.project);
  return Math.abs(
    flat.reduce((sum, [x, y], i) => {
      const [u, v] = flat[(i + 1) % flat.length] ?? [x, y];
      return sum + x * v - u * y;
    }, 0) / 2,
  );
};
/** At most `count` items, spread over the list. */
const some = <T>(list: readonly T[], count: number) =>
  list.filter((_, i) => i % Math.ceil(list.length / count) === 0);
/** Nearly the same place along the ray; a surface seen edge on needs more room. */
const NEAR = 0.05;

function corners({ geometry, matrix }: Piece): Vector3[] {
  const position = geometry.getAttribute("position");
  const all = Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix),
  );
  return [
    ...new Map(
      all.map((p) => [
        p
          .toArray()
          .map((v) => v.toFixed(4))
          .join(),
        p,
      ]),
    ).values(),
  ];
}
/** True when a plane parts two convex solids by more than `gap`. */
function apart(a: readonly Vector3[], b: readonly Vector3[], gap: number): boolean {
  const far = (points: readonly Vector3[], way: Vector3) =>
    points.reduce((best, p) => (p.dot(way) > best.dot(way) ? p : best));
  let v = (a[0] ?? new Vector3()).clone().sub(b[0] ?? new Vector3());
  for (let i = 0; i < 300; i++) {
    const size = v.length();
    if (size <= gap) return false;
    const way = v.clone().negate();
    const w = far(a, way).clone().sub(far(b, v));
    if (v.dot(w) / size > gap) return true;
    const step = w.clone().sub(v);
    const t = Math.min(1, -v.dot(step) / (step.lengthSq() || 1));
    if (t <= 0) return false;
    v = v.clone().addScaledVector(step, t);
  }
  return false;
}
/** Groups of pieces that touch, each with its lowest point. */
function groups(pieces: readonly Piece[]) {
  const shapes = pieces.map((piece) => {
    const points = corners(piece);
    const list = (k: 0 | 1 | 2) => points.map((p) => p.getComponent(k));
    const low = [0, 1, 2].map((k) => Math.min(...list(k as 0)));
    const high = [0, 1, 2].map((k) => Math.max(...list(k as 0)));
    return { points, low, high };
  });
  const left = new Set(shapes);
  const out: { low: number; count: number }[] = [];
  for (const start of shapes) {
    if (!left.delete(start)) continue;
    const group = [start];
    for (const one of group)
      for (const other of left) {
        const clear = [0, 1, 2].some(
          (k) =>
            (one.low[k] ?? 0) > (other.high[k] ?? 0) + GAP ||
            (other.low[k] ?? 0) > (one.high[k] ?? 0) + GAP,
        );
        if (clear || apart(one.points, other.points, GAP)) continue;
        left.delete(other);
        group.push(other);
      }
    out.push({ low: Math.min(...group.map((g) => g.low[1] ?? 0)), count: group.length });
  }
  return out;
}
/** Closer than this, two parts touch: less than a pixel. */
const GAP = 0.012;

/**
 * Groups of parts that hang in the air, and why. Only what the test cannot see
 * may hold them: glass, or a string that is a line. A new entry needs a reason.
 */
const HELD: Record<string, number> = {
  "assembly-1": 1, // the lantern on the glass dome
  "law-1": 2, // the pans on their strings
  "pensions-0": 1, // the sand in the upper glass
  "truce-1": 1, // the sand in the upper glass
};
/** One thing in flight, in space or on a pole longer than the picture: nothing may come off it. */
const WHOLE = ["drone-0", "drone-1", "orbit-1", "molecule-0", "lens-1", "maze-1"];
/** Made of separate things on purpose: cells that leave, boxes in boxes, tiles of a shield. */
const LOOSE = ["leak-0", "shells-0", "defence-1"];

describe("the solids of the covers", () => {
  it("put all the things of a scene in one space", () => {
    expect(solid.length).toBeGreaterThan(80);
    // Two calls would be painted one over the other, whatever their depth.
    const more = scenes.filter((s) => s.calls.length > 1).map((s) => s.name);
    expect(more).toEqual([]);
  });

  it("show exactly what a ray from the eye meets first", { timeout: 60_000 }, () => {
    const wrong: string[] = [];
    for (const { name, scene } of solid) {
      const pieces = piecesOf(scene);
      const look = firstHit(pieces, scene.view);
      const bodies = visible(pieces, scene.view);
      const parts = bodies.flatMap((b) => b.parts);
      // What is drawn is not behind anything.
      const shown = parts.flatMap((p) => p.faces).filter((f) => area(f.points, scene.view) > 1.5);
      for (const face of some(shown, 60)) {
        const { nearest, own } = look(middle(face.points));
        const behind = own - nearest();
        if (behind > NEAR) wrong.push(`${name}: drawn, but ${behind.toFixed(2)} behind`);
      }
      // What nothing hides is drawn.
      const whole = parts.flatMap((p) =>
        p.whole
          .filter((f) => area(f.points, scene.view) > 1.5)
          .map((face) => ({
            face,
            piece: p.solid.piece,
            kept: p.faces.filter((f) => f.key === face.key),
          })),
      );
      for (const { face, piece, kept } of some(whole, 60)) {
        const p = middle(face.points);
        const { nearest, own } = look(p);
        const spot = scene.view.project(p);
        const covered = kept.some(({ points }) => inside(spot, points.map(scene.view.project)));
        if (!covered && nearest() > own - 1e-4 && nearest(piece) > own + NEAR)
          wrong.push(`${name}: in sight, but not drawn`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("touch one another and stand on the ground", { timeout: 60_000 }, () => {
    const found: Record<string, number> = {};
    for (const { name, scene } of solid) {
      if (LOOSE.includes(name)) continue;
      const all = groups(piecesOf(scene));
      const hanging = WHOLE.includes(name)
        ? all.length - 1
        : all.filter(({ low }) => low > 0.03).length;
      if (hanging) found[name] = Math.max(found[name] ?? 0, hanging);
    }
    expect(found).toEqual(HELD);
  });
});

/** True when a point is inside a convex outline, or on its edge. */
function inside([x, y]: [number, number], loop: [number, number][]) {
  const sides = loop.map(([a, b], i) => {
    const [c, d] = loop[(i + 1) % loop.length] ?? [a, b];
    return ((c - a) * (y - b) - (d - b) * (x - a)) / (Math.hypot(c - a, d - b) || 1);
  });
  return sides.every((s) => s > -0.1) || sides.every((s) => s < 0.1);
}

describe("parts that meet", () => {
  const view = camera([3, 4, 9], [0, 1, 0]);
  const inked = (shapes: CoverShape[]) =>
    shapes.filter((s) => s.stroke).reduce((sum, s) => sum + s.d.length, 0);
  const seen = (pieces: Piece[], i: number) =>
    visible(pieces, view)
      .flatMap((b) => b.parts)
      .filter((p) => p.solid.piece === pieces[i])
      .flatMap((p) => p.faces)
      .reduce((sum, f) => sum + area(f.points, view), 0);

  it("do not depend on the order in which they are written", () => {
    // Each bar passes over the next one: no order of painting is right.
    const ring = [
      rod([-2, 0.6, 1], [2, 1.4, 1], 0.2),
      rod([1, 0.6, 2], [1, 1.4, -2], 0.2),
      rod([2, 0.6, -1], [-2, 1.4, -1], 0.2),
      rod([-1, 0.6, -2], [-1, 1.4, 2], 0.2),
    ];
    const back = [...ring].reverse();
    for (const i of ring.keys()) {
      expect(seen(ring, i)).toBeGreaterThan(100);
      expect(seen(back, 3 - i)).toBeCloseTo(seen(ring, i), -1);
    }
  });

  it("show the line where one enters the other, and nothing of what is inside", () => {
    const base = drum([0, 0.2, 0], [1.5, 1.5, 0.4]);
    const post = (from: number) => rod([0, from, 0], [0, 3, 0], 0.2);
    // However deep the post goes into the base, the eye sees the same.
    expect(seen([base, post(0.1)], 1)).toBeCloseTo(seen([base, post(0.3)], 1), 1);
    const alone = inked(solids([base], view)) + inked(solids([post(0.4)], view));
    expect(inked(solids([base, post(0.1)], view))).toBeGreaterThan(alone * 0.9);
    const balls = [ball([-0.5, 1, 0], 1), ball([0.5, 1, 0], 1)];
    expect(inked(solids(balls, view))).toBeGreaterThan(inked(solids(weld(balls), view)) * 1.1);
  });

  it("are one surface when they belong to one body", () => {
    const column = lathe(
      [0, 0],
      [
        [1, 0],
        [1, 1],
        [1, 2],
      ],
    );
    const plain = lathe(
      [0, 0],
      [
        [1, 0],
        [1, 2],
      ],
    );
    const edges = (pieces: Piece[]) => solids(pieces, view).filter((s) => s.stroke);
    expect(edges(column).length).toBe(edges(plain).length);
    for (const bend of [2, 5, 9]) {
      const points = Array.from({ length: bend }, (_, i): Vec => {
        const t = (i / (bend - 1)) * Math.PI;
        return [Math.cos(t), 1 + Math.sin(t), 0];
      });
      expect(groups(pipe(points, 0.1))).toHaveLength(1);
    }
  });

  it("hide the drawings behind them, and glass hides nothing", () => {
    const wall = block([0, 1, 0], [3, 3, 0.2]);
    const mark = (z: number) =>
      drawn(
        [
          [
            [-1, 1, z],
            [1, 1, z],
          ],
        ],
        0.5,
        { stroke: 9 },
      );
    const label = (z: number) =>
      laid(
        [
          [
            [-1, 0.5, z],
            [1, 0.5, z],
            [1, 1.5, z],
            [-1, 1.5, z],
          ],
        ],
        0.123,
      );
    const has = (items: (Piece | Mark)[]) =>
      solids(items, view).some((s) => s.stroke === 9 || s.opacity === 0.123);
    expect(has([wall, mark(0.11)])).toBe(true);
    expect(has([wall, label(0.11)])).toBe(true);
    expect(has([mark(-0.5), wall])).toBe(false);
    expect(has([wall, label(-0.5)])).toBe(false);
    expect(has([{ ...wall, clear: true }, mark(-0.5)])).toBe(true);
  });
});
