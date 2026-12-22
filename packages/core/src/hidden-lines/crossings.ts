// Průniky těles: kde jedno těleso prochází povrchem druhého (komín střechou, sloupek deskou), model žádnou hranu nemá.
// Úsečka průniku se spočítá z dvojic přivrácených trojúhelníků obou těles.
import { project, type Candidate } from './candidates.ts';
import { planeOf } from './soup.ts';
import { towardOf } from './tolerance.ts';
import type { LineBody, LineScene } from './types.ts';

/** O tolik se tělesa musí překrývat ve všech směrech (mm) – dotyk stěnou průnik není. */
const DEEP = 1;
/** Kratší průnik se nekreslí (mm). */
const SHORT = 0.05;

type Box = readonly [number, number, number, number, number, number];

function boxOf(m: readonly number[], from = 0, to = m.length): Box {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = from; i < to; i++) {
    const [k, v] = [i % 3, m[i] as number];
    if (v < (b[k] as number)) b[k] = v;
    if (v > (b[k + 3] as number)) b[k + 3] = v;
  }
  return b as unknown as Box;
}

const overlap = (a: Box, b: Box, deep: number): boolean =>
  a[0] < b[3] - deep &&
  b[0] < a[3] - deep &&
  a[1] < b[4] - deep &&
  b[1] < a[4] - deep &&
  a[2] < b[5] - deep &&
  b[2] < a[5] - deep;

interface Tri {
  readonly m: readonly number[];
  readonly i: number;
  readonly box: Box;
  readonly plane: readonly [number, number, number, number];
}

/** Trojúhelníky tělesa přivrácené k pozorovateli. */
function frontTris(scene: LineScene, b: LineBody): Tri[] {
  const out: Tri[] = [];
  const toward = towardOf(scene);
  for (let i = 0; i + 8 < b.mesh.length; i += 9) {
    const plane = planeOf(b.mesh, i);
    if (!plane || scene.projector.facing(b.mesh, i, plane[0], plane[1], plane[2]) > toward) continue;
    out.push({ m: b.mesh, i, plane, box: boxOf(b.mesh, i, i + 9) });
  }
  return out;
}

type P = [number, number, number];

/** Úsečka, kde trojúhelník protíná rovinu; null = neprotíná (nebo se jí jen dotýká). */
function onPlane(t: Tri, [a, b, c, w]: Tri['plane']): [P, P] | null {
  const d = [0, 3, 6].map(
    (k) =>
      a * (t.m[t.i + k] as number) + b * (t.m[t.i + k + 1] as number) + c * (t.m[t.i + k + 2] as number) - w,
  );
  if (d.every((x) => x > -0.01) || d.every((x) => x < 0.01)) return null;
  const pts: P[] = [];
  for (let k = 0; k < 3; k++) {
    const [p, q] = [d[k] as number, d[(k + 1) % 3] as number];
    if (p > 0 === q > 0) continue;
    const u = p / (p - q);
    const [i, j] = [t.i + 3 * k, t.i + 3 * ((k + 1) % 3)];
    pts.push(
      [0, 1, 2].map((n) => (t.m[i + n] as number) * (1 - u) + (t.m[j + n] as number) * u) as unknown as P,
    );
  }
  return pts.length === 2 ? (pts as unknown as [P, P]) : null;
}

/** Společná úsečka dvou trojúhelníků. */
export function triCross(s: Tri, t: Tri): [P, P] | null {
  const a = onPlane(s, t.plane);
  const b = a && onPlane(t, s.plane);
  if (!a || !b) return null;
  const d = [0, 1, 2].map((k) => (a[1][k] as number) - (a[0][k] as number));
  const l = Math.hypot(...d);
  if (l < 1e-9) return null;
  const at = (p: P) =>
    [0, 1, 2].reduce((r, k) => r + ((p[k] as number) - (a[0][k] as number)) * (d[k] as number), 0) / l;
  const [u, v] = [at(b[0]), at(b[1])];
  const [lo, hi] = [Math.max(0, Math.min(u, v)), Math.min(l, Math.max(u, v))];
  if (hi - lo < 1e-6) return null;
  const point = (x: number) =>
    [0, 1, 2].map((k) => (a[0][k] as number) + ((d[k] as number) * x) / l) as unknown as P;
  return [point(lo), point(hi)];
}

const near = (t: Tri, b: Box) => overlap(t.box, b, -0.01);

/** Úsečky průniků všech dvojic těles. */
export function crossingCandidates(scene: LineScene, push: (c: Candidate) => void) {
  const boxes = scene.bodies.map((b) => boxOf(b.mesh));
  const cache = new Map<number, Tri[]>();
  const tris = (i: number) => {
    const old = cache.get(i);
    if (old) return old;
    const t = frontTris(scene, scene.bodies[i] as LineBody);
    cache.set(i, t);
    return t;
  };
  const order = boxes.map((_, i) => i).filter((i) => !scene.bodies[i]?.sheet && !scene.bodies[i]?.clear);
  order.sort((i, j) => (boxes[i] as Box)[0] - (boxes[j] as Box)[0]);
  order.forEach((i, k) => {
    const a = boxes[i] as Box;
    for (let n = k + 1; n < order.length; n++) {
      const j = order[n] as number;
      const b = boxes[j] as Box;
      if (b[0] > a[3] - DEEP) break;
      if (!overlap(a, b, DEEP)) continue;
      const theirs = tris(j).filter((t) => near(t, a));
      if (theirs.length)
        pairLines(
          scene,
          tris(i).filter((t) => near(t, b)),
          theirs,
          [i, j],
          push,
        );
    }
  });
}

function pairLines(
  scene: LineScene,
  a: Tri[],
  b: Tri[],
  [body, other]: readonly [number, number],
  push: (c: Candidate) => void,
) {
  for (const s of a)
    for (const t of b) {
      if (!near(s, t.box)) continue;
      const x = triCross(s, t);
      if (!x || Math.hypot(x[1][0] - x[0][0], x[1][1] - x[0][1], x[1][2] - x[0][2]) < SHORT) continue;
      const seg = project(scene.projector, [...x[0], ...x[1]], 0, 3);
      if (seg) push({ ...seg, body, other, own: false });
    }
}
