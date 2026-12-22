// Úsečky, které můžou být v kresbě vidět: hrany těles, zaoblené hrany mimo obrys, obrys sítí podle směru pohledu,
// kraje řezných ploch a průniky těles. Co z nich zakrývá něco jiného, vyřadí visible-lines.ts.
import { contourEdges, nextCorner, type ContourEdges } from '../mesh/contour-edges.ts';
import type { Seg } from './spans.ts';
import { towardOf } from './tolerance.ts';
import type { LineBody, LineScene, Projector, Rect2 } from './types.ts';

export interface Candidate extends Seg {
  readonly body: number;
  /** Druhé těleso průniku. */
  readonly other?: number;
  /** Vyznačená hrana tělesa (ne obrys ani průnik). */
  readonly own: boolean;
  /** Zaoblená hrana, kterou má kreslit obrys zaoblení; sama se nakreslí, jen kde obrys chybí. */
  readonly weak?: boolean;
}

const contours = new WeakMap<readonly number[], ContourEdges>();
/** Hrany sítě mezi různoběžnými plochami; nezávisí na kameře, proto s pamětí. */
function contourOf(b: LineBody): ContourEdges {
  const old = contours.get(b.mesh);
  if (old) return old;
  const c = contourEdges({ mesh: b.mesh, buried: b.buried });
  contours.set(b.mesh, c);
  return c;
}

/** Část úsečky v rámečku obrazu; null = celá mimo. */
function clipFrame(s: Seg, r: Rect2): Seg | null {
  let [lo, hi] = [0, 1];
  const [dx, dy] = [s.bx - s.ax, s.by - s.ay];
  for (const [p, d] of [
    [s.ax - r.x0, dx],
    [r.x1 - s.ax, -dx],
    [s.ay - r.y0, dy],
    [r.y1 - s.ay, -dy],
  ] as const) {
    if (d === 0 && p < 0) return null;
    if (d > 0) lo = Math.max(lo, -p / d);
    else if (d < 0) hi = Math.min(hi, -p / d);
  }
  return lo < hi ? partOf(s, lo, hi) : null;
}

export const partOf = (s: Seg, u: number, v: number): Seg => ({
  ax: s.ax + (s.bx - s.ax) * u,
  ay: s.ay + (s.by - s.ay) * u,
  ad: s.ad + (s.bd - s.ad) * u,
  bx: s.ax + (s.bx - s.ax) * v,
  by: s.ay + (s.by - s.ay) * v,
  bd: s.ad + (s.bd - s.ad) * v,
});

const out = new Float64Array(6);

/** Průmět úsečky v prostoru; null = za kamerou, mimo obraz nebo bez délky. */
export function project(p: Projector, a: ArrayLike<number>, i: number, j: number): Seg | null {
  let [ax, ay, az] = [a[i] as number, a[i + 1] as number, a[i + 2] as number];
  let [bx, by, bz] = [a[j] as number, a[j + 1] as number, a[j + 2] as number];
  const [fa, fb] = [p.front(ax, ay, az) - p.near, p.front(bx, by, bz) - p.near];
  if (fa <= 0 && fb <= 0) return null;
  if (fa < 0 || fb < 0) {
    const t = fa / (fa - fb);
    const m = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t] as const;
    if (fa < 0) [ax, ay, az] = m;
    else [bx, by, bz] = m;
  }
  p.put(ax, ay, az, out, 0);
  p.put(bx, by, bz, out, 3);
  const [x, y, d, X, Y, D] = out as unknown as readonly [number, number, number, number, number, number];
  if (Math.hypot(X - x, Y - y) < 1e-6) return null;
  const s = { ax: x, ay: y, ad: d, bx: X, by: Y, bd: D };
  return p.frame ? clipFrame(s, p.frame) : s;
}

/** Zlom od tohoto úhlu (kosinus 25°) je hrana; menší patří oblé ploše. */
const CORNER = Math.cos((25 * Math.PI) / 180);

/**
 * Hrany z tvaru sítě: obrys (jedna plocha se dívá k pozorovateli a druhá ne), kraj řezu (jen jedna leží v rovině řezu)
 * a u těles bez vyznačených hran i každý ostrý zlom.
 */
function meshEdges(scene: LineScene, b: LineBody, add: (a: ArrayLike<number>, i: number, j: number) => void) {
  const { pos, twin, normals, edges, open } = contourOf(b);
  const toward = towardOf(scene);
  for (const i of open) add(pos, 3 * i, 3 * nextCorner(i));
  const turned = (i: number, t: number) =>
    scene.projector.facing(pos, i, normals[t] as number, normals[t + 1] as number, normals[t + 2] as number) <
    toward;
  const cut = (i: number, t: number) =>
    scene.planes.some(({ origin: o, normal: n }) => {
      const off =
        ((pos[i] as number) - o.x) * n.x +
        ((pos[i + 1] as number) - o.y) * n.y +
        ((pos[i + 2] as number) - o.z) * n.z;
      const l = Math.hypot(n.x, n.y, n.z) || 1;
      const cos =
        (n.x * (normals[t] as number) + n.y * (normals[t + 1] as number) + n.z * (normals[t + 2] as number)) /
        l;
      return Math.abs(off / l) < 0.05 && Math.abs(cos) > 1 - 1e-6;
    });
  for (const i of edges) {
    const [s, t] = [3 * Math.floor(i / 3), 3 * Math.floor((twin[i] as number) / 3)];
    const [front, back] = [turned(3 * i, s), turned(3 * i, t)];
    if (!front && !back) continue;
    const cos =
      (normals[s] as number) * (normals[t] as number) +
      (normals[s + 1] as number) * (normals[t + 1] as number) +
      (normals[s + 2] as number) * (normals[t + 2] as number);
    if (
      (!b.keepEdges && cos < CORNER) ||
      front !== back ||
      (scene.planes.length && cut(3 * i, s) !== cut(3 * i, t))
    )
      add(pos, 3 * i, 3 * nextCorner(i));
  }
}

/** Úsečky jednoho tělesa. */
export function bodyCandidates(scene: LineScene, index: number, push: (c: Candidate) => void) {
  const b = scene.bodies[index] as LineBody;
  if (b.sheet) return;
  const p = scene.projector;
  const add =
    (own: boolean, weak = false) =>
    (a: ArrayLike<number>, i: number, j: number) => {
      const s = project(p, a, i, j);
      if (s) push({ ...s, body: index, own, ...(weak && { weak }) });
    };
  for (let i = 0; i + 5 < b.edges.length; i += 6) add(true)(b.edges, i, i + 3);
  const r = b.rounded ?? [];
  const toward = towardOf(scene);
  for (let i = 0; i + 11 < r.length; i += 12) {
    const f = [6, 9].map((k) =>
      p.facing(r, i, r[i + k] as number, r[i + k + 1] as number, r[i + k + 2] as number),
    );
    if (f.some((x) => x < toward)) add(true, !f.every((x) => x < toward))(r, i, i + 3);
  }
  meshEdges(scene, b, add(false));
}
