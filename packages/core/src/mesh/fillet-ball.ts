// Koule ve spoji těles (STAV-tvary-3d J): najde střed koule daného poloměru, která se dotýká dvou těles a leží
// v rovině řezu spojem, nebo se dotýká tří těles v koutě. Povrchy smí být oblé, hledá se Newtonovou metodou.
import type { Vec3 } from '../covering/frame.ts';
import type { ClosestQuery } from './closest.ts';
import { at } from './types.ts';
import { add, cross, dist, dot, len, sub, unit } from './vec.ts';

const STEPS = 25;
const EXACT = 1e-5;
/** Dotyk platí s touto přesností (mm); na oblém tělese z plošek se Newton o zlom plošky může zastavit dřív. */
const TOUCH = 0.02;
const ORIGIN: Vec3 = { x: 0, y: 0, z: 0 };

/** Rovnice n · x = b. */
interface Row {
  readonly n: Vec3;
  readonly b: number;
}

/** Průsečík tří rovin; null = rovnoběžné. */
export function solve3(p: Row, q: Row, r: Row): Vec3 | null {
  const [qr, rp, pq] = [cross(q.n, r.n), cross(r.n, p.n), cross(p.n, q.n)];
  const det = dot(p.n, qr);
  if (Math.abs(det) < 1e-4) return null;
  return add(add(add(ORIGIN, qr, p.b / det), rp, q.b / det), pq, r.b / det);
}

/** Dotyk tělesa s koulí: bod, vzdálenost se znaménkem (uvnitř záporná) a směr od tělesa ke středu. */
export interface Touch {
  readonly p: Vec3;
  readonly d: number;
  readonly n: Vec3;
}
export function touchAt(c: Vec3, body: ClosestQuery): Touch | null {
  const q = body(c);
  if (!q) return null;
  const out = sub(c, q.p);
  const side = dot(out, q.n) < 0 ? -1 : 1;
  return { p: q.p, d: side * q.d, n: q.d > 1e-3 ? add(ORIGIN, out, side / q.d) : q.n };
}

/** Koule: střed a body dotyku v pořadí těles. */
export interface Ball {
  readonly c: Vec3;
  readonly on: readonly Vec3[];
}

/** Koule o poloměru `r` dotýkající se těles; `plane` = rovina, ve které střed leží (u dvou těles). */
export function findBall(
  start: Vec3,
  r: number,
  bodies: readonly ClosestQuery[],
  plane?: { readonly p: Vec3; readonly n: Vec3 },
): Ball | null {
  let c = start;
  for (let i = 0; i < STEPS; i++) {
    const touches = bodies.map((b) => touchAt(c, b));
    if (touches.some((t) => !t)) return null;
    const rows = (touches as Touch[]).map((t): Row => ({ n: t.n, b: r - t.d }));
    if (plane) rows.push({ n: plane.n, b: dot(plane.n, sub(plane.p, c)) });
    const off = Math.max(...rows.map((x) => Math.abs(x.b)));
    const done = off < EXACT || (i === STEPS - 1 && off < TOUCH);
    if (done) return { c, on: (touches as Touch[]).map((t) => t.p) };
    const x = solve3(at(rows, 0), at(rows, 1), at(rows, 2));
    if (!x) return null;
    // Krok nejvýš o poloměr; ke konci poloviční, ať se neskáče přes zlom mezi ploškami.
    const k = Math.min(1, r / (len(x) || 1)) * (i > 12 ? 0.5 : 1);
    c = add(c, x, k);
  }
  return null;
}

/** Odhad středu z rovin povrchu ve spoji. */
export function ballGuess(s: Vec3, r: number, normals: readonly Vec3[], along?: Vec3): Vec3 {
  const rows = normals.map((n): Row => ({ n, b: r }));
  if (along) rows.push({ n: along, b: 0 });
  const x = solve3(at(rows, 0), at(rows, 1), at(rows, 2));
  const mean = unit(normals.reduce((p, n) => add(p, n), ORIGIN));
  return x && len(x) < 4 * r ? add(s, x) : add(s, mean, 1.5 * r);
}

/** Zasahuje koule do tělesa? */
export const intrudes = (c: Vec3, r: number, body: ClosestQuery): boolean => {
  const q = body(c, r - TOUCH);
  return !!q && dist(q.p, c) < r - TOUCH;
};
