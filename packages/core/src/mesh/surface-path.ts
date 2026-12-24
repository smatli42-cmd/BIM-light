// Čára po povrchu sítě (STAV-tvary-3d L): šev a lem. Body se přitáhnou k povrchu a spojí po něm, nebo čára jde po
// vyznačené hraně, nebo po průsečíku povrchu s rovinou. Chyby vrací jako data, hlášku složí volající.
import type { Vec3 } from '../covering/frame.ts';
import { closestOn } from './closest.ts';
import { cutMesh } from './plane-cut.ts';
import { at, type MeshView, type TriMesh } from './types.ts';
import { add, dist, dot, mix, sub, unit } from './vec.ts';

export interface SurfaceLine {
  readonly points: readonly Vec3[];
  /** Poslední bod navazuje na první. */
  readonly closed: boolean;
}

/** Úsek čáry nad povrchem (mm), nejdelší úsek a nejkratší dělení. */
const [FLAT, LONG, SHORT] = [0.1, 12, 0.4];
/** Vynechané body leží od čáry nejvýš tolik (mm). */
const SIMPLE = 0.08;

/** Nejbližší bod úsečky. */
export const nearOn = (p: Vec3, a: Vec3, b: Vec3): Vec3 => {
  const d = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)));
  return add(a, d, t);
};

/** Čára bez bodů, které na ní do `tol` leží (Douglas–Peucker). */
export function simplified(line: SurfaceLine, tol = SIMPLE): SurfaceLine {
  const keep = (pts: readonly Vec3[]): Vec3[] => {
    const [a, b] = [at(pts, 0), at(pts, pts.length - 1)];
    let [far, worst] = [-1, tol];
    for (let i = 1; i < pts.length - 1; i++) {
      const d = dist(at(pts, i), nearOn(at(pts, i), a, b));
      if (d > worst) [far, worst] = [i, d];
    }
    return far < 0 ? [a, b] : [...keep(pts.slice(0, far + 1)).slice(0, -1), ...keep(pts.slice(far))];
  };
  const pts = line.points;
  if (!line.closed) return pts.length < 3 ? line : { ...line, points: keep(pts) };
  // Uzavřená čára se rozdělí v bodě nejdál od začátku.
  const far = pts.reduce(
    (best, p, i) => (dist(p, at(pts, 0)) > dist(at(pts, best), at(pts, 0)) ? i : best),
    0,
  );
  if (!far) return line;
  const back = keep([...pts.slice(far), at(pts, 0)]);
  return { ...line, points: [...keep(pts.slice(0, far + 1)).slice(0, -1), ...back.slice(0, -1)] };
}

/** Body přitažené k povrchu a spojené po něm (dělení půlením, dokud úsečka na povrchu neleží). */
export function drapeLine(m: TriMesh, pts: readonly Vec3[], closed: boolean): SurfaceLine {
  const on = closestOn(m);
  const spots = pts.flatMap((p) => on(p)?.p ?? []);
  const between = (a: Vec3, b: Vec3): Vec3[] => {
    const l = dist(a, b);
    const q = l < SHORT ? null : on(mix(a, b, 0.5));
    if (!q || (l < LONG && q.d < FLAT)) return [];
    // Přitažený střed, který dělení neposune dál, by se dělil donekonečna.
    if (Math.max(dist(a, q.p), dist(b, q.p)) > 0.98 * l) return [q.p];
    return [...between(a, q.p), q.p, ...between(q.p, b)];
  };
  const last = closed ? spots.length : spots.length - 1;
  const line = Array.from({ length: last }, (_, i) => {
    const [a, b] = [at(spots, i), at(spots, (i + 1) % spots.length)];
    return [a, ...between(a, b)];
  }).flat();
  return simplified({ points: closed ? line : [...line, at(spots, spots.length - 1)], closed });
}

export type Axis3 = 'x' | 'y' | 'z';
/** Pohled proti ose a zpět do prostoru. */
const AXES: Readonly<Record<Axis3, { view: MeshView; back: (u: number, v: number, w: number) => Vec3 }>> = {
  x: {
    view: { flat: (p) => ({ x: p.y, y: p.z }), depth: (p) => -p.x },
    back: (u, v, w) => ({ x: w, y: u, z: v }),
  },
  y: {
    view: { flat: (p) => ({ x: p.z, y: p.x }), depth: (p) => -p.y },
    back: (u, v, w) => ({ x: v, y: w, z: u }),
  },
  z: {
    view: { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z },
    back: (u, v, w) => ({ x: u, y: v, z: w }),
  },
};

/** Uzavřené průsečíky povrchu s rovinou kolmou k ose. */
export function planeLoops(m: TriMesh, axis: Axis3, w: number): SurfaceLine[] {
  const { view, back } = AXES[axis];
  return cutMesh(m, view, -w)
    .flatMap((q) => [q.outer, ...q.holes])
    .map((r) => simplified({ points: r.map((p) => back(p.x, p.y, w)), closed: true }));
}

/** Nejbližší místo čáry: délka od začátku a vzdálenost. */
function placeOn(line: SurfaceLine, p: Vec3): { s: number; d: number; p: Vec3 } {
  const n = line.points.length;
  let best = { s: 0, d: Infinity, p };
  let s = 0;
  for (let i = 0; i < (line.closed ? n : n - 1); i++) {
    const [a, b] = [at(line.points, i), at(line.points, (i + 1) % n)];
    const q = nearOn(p, a, b);
    if (dist(p, q) < best.d) best = { s: s + dist(a, q), d: dist(p, q), p: q };
    s += dist(a, b);
  }
  return best;
}
export const distanceTo = (line: SurfaceLine, p: Vec3): number => placeOn(line, p).d;

export const lengthOf = ({ points, closed }: SurfaceLine): number =>
  points.reduce((s, p, i) => (i || closed ? s + dist(p, at(points, (i || points.length) - 1)) : s), 0);

/** Část uzavřené čáry přes body v daném pořadí (dva body = kratší cesta). */
export function partOfLoop(loop: SurfaceLine, via: readonly Vec3[]): SurfaceLine {
  const total = lengthOf(loop);
  const spots = via.map((p) => placeOn(loop, p));
  const ahead = (a: number, b: number) => (((b - a) % total) + total) % total;
  const walk = spots.slice(1).reduce((s, q, i) => s + ahead(at(spots, i).s, q.s), 0);
  const forward = via.length > 2 ? walk <= total + 1e-6 : walk <= total / 2;
  const [from, to] = [at(spots, 0), at(spots, spots.length - 1)];
  const [start, end] = forward ? [from, to] : [to, from];
  const span = ahead(start.s, end.s);
  let s = 0;
  const inner: { p: Vec3; k: number }[] = [];
  loop.points.forEach((p, i) => {
    if (i) s += dist(p, at(loop.points, i - 1));
    const k = ahead(start.s, s);
    if (k > 1e-6 && k < span - 1e-6) inner.push({ p, k });
  });
  inner.sort((a, b) => a.k - b.k);
  const line = [start.p, ...inner.map((x) => x.p), end.p];
  return { points: forward ? line : line.reverse(), closed: false };
}

/** Body po čáře s rovnoměrným krokem kolem `step`. */
export function resampled(line: SurfaceLine, step: number): SurfaceLine {
  const total = lengthOf(line);
  const n = Math.max(line.closed ? 4 : 1, Math.round(total / step));
  const pts = line.closed ? [...line.points, at(line.points, 0)] : line.points;
  const out: Vec3[] = [];
  let [i, s] = [0, 0];
  for (let k = 0; k < (line.closed ? n : n + 1); k++) {
    const want = (total * k) / n;
    while (i < pts.length - 2 && s + dist(at(pts, i), at(pts, i + 1)) < want) {
      s += dist(at(pts, i), at(pts, i + 1));
      i++;
    }
    const l = dist(at(pts, i), at(pts, i + 1)) || 1;
    out.push(mix(at(pts, i), at(pts, i + 1), Math.min(1, (want - s) / l)));
  }
  return { points: out, closed: line.closed };
}

/** Směr čáry v bodě i (půlí lom). */
export function lineDirections({ points, closed }: SurfaceLine): { in: Vec3; out: Vec3 }[] {
  const n = points.length;
  const dir = (i: number) => unit(sub(at(points, (i + 1) % n), at(points, i)));
  return points.map((_, i) => {
    const [first, last] = [!closed && !i, !closed && i === n - 1];
    return { in: first ? dir(0) : dir((i + n - 1) % n), out: last ? dir(n - 2) : dir(i) };
  });
}
