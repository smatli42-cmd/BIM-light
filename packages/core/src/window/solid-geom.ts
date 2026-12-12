// Obecná tělesa výplně otvoru (katalog okna-dveře 19): hranol z mnohoúhelníku v rovině okna a prstenec
// (rám, křídlo) jako jedno uzavřené těleso. Hrany jen tam, kde je skutečný roh – zlomy zhuštěného oblouku
// hranu nedostanou (pokyn uživatele 2026-11-30, jako Archicad: obrys ano, dílky oblouku ne).
import type { Vec2 } from '../geometry/index.ts';
import { worldPoint, type FillPlace } from './place.ts';

/** Roh = zlom obrysu ostřejší než tento úhel (°); menší zlomy jsou dílky oblouku. */
export const SMOOTH_DEG = 25;

type P3 = readonly number[];
export interface SolidGeom {
  mesh: number[];
  edges: number[];
}

/** Je vrchol i uzavřeného obrysu skutečný roh (ne zlom zhuštěného oblouku)? */
export function isCorner(poly: readonly Vec2[], i: number): boolean {
  const n = poly.length;
  const a = poly[(i - 1 + n) % n] as Vec2;
  const p = poly[i] as Vec2;
  const b = poly[(i + 1) % n] as Vec2;
  const [ax, ay, bx, by] = [p.x - a.x, p.y - a.y, b.x - p.x, b.y - p.y];
  if (Math.hypot(ax, ay) < 1e-6 || Math.hypot(bx, by) < 1e-6) return false;
  const turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
  return (turn * 180) / Math.PI > SMOOTH_DEG;
}

const at = (pts: readonly P3[], i: number): P3 => pts[i % pts.length] as P3;

/** Plášť mezi obrysem v hloubce a a b: obrysové hrany obou konců, podélné hrany jen v rozích. */
function mantle(poly: readonly Vec2[], a: readonly P3[], b: readonly P3[], g: SolidGeom) {
  for (let i = 0; i < poly.length; i++) {
    const [a0, a1, b0, b1] = [at(a, i), at(a, i + 1), at(b, i), at(b, i + 1)];
    g.mesh.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
    g.edges.push(...a0, ...a1, ...b0, ...b1);
    if (isCorner(poly, i)) g.edges.push(...a0, ...b0);
  }
}

/** Trojúhelníky uzavřeného tělesa natočené ven (kladný objem) – podle zrcadlení a strany se pořadí mění. */
export function outward(mesh: number[]): number[] {
  const [ox, oy, oz] = [mesh[0] ?? 0, mesh[1] ?? 0, mesh[2] ?? 0];
  const o = [ox, oy, oz];
  const v = (i: number) => (mesh[i] ?? 0) - (o[i % 3] ?? 0);
  let vol = 0;
  for (let i = 0; i + 8 < mesh.length; i += 9) {
    const [ax, ay, az] = [v(i), v(i + 1), v(i + 2)];
    const [bx, by, bz] = [v(i + 3), v(i + 4), v(i + 5)];
    const [cx, cy, cz] = [v(i + 6), v(i + 7), v(i + 8)];
    vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (vol >= 0) return mesh;
  const out = [...mesh];
  for (let i = 0; i + 8 < out.length; i += 9)
    for (let k = 0; k < 3; k++)
      [out[i + 3 + k], out[i + 6 + k]] = [out[i + 6 + k] as number, out[i + 3 + k] as number];
  return out;
}

/** Převod bodu okna (x v rovině, hloubka v od vnějšího líce, výška z) do modelu – i mimo stěnu (střecha). */
export type FillMap = (x: number, v: number, z: number) => [number, number, number];
type Placed = FillPlace | FillMap;

const plane = (p: Placed, poly: readonly Vec2[], v: number) =>
  poly.map((q) => (typeof p === 'function' ? p(q.x, v, q.y) : worldPoint(p, q.x, v, q.y)));

/** Hranol z konvexního mnohoúhelníku v rovině okna (x, z) mezi hloubkami va a vb. */
export function prism(p: Placed, poly: readonly Vec2[], va: number, vb: number): SolidGeom {
  const a = plane(p, poly, va);
  const b = plane(p, poly, vb);
  const g: SolidGeom = { mesh: [], edges: [] };
  for (let i = 1; i + 1 < poly.length; i++) {
    g.mesh.push(...at(a, 0), ...at(a, i + 1), ...at(a, i));
    g.mesh.push(...at(b, 0), ...at(b, i), ...at(b, i + 1));
  }
  mantle(poly, a, b, g);
  return { mesh: outward(g.mesh), edges: g.edges };
}

/**
 * Prstenec mezi vnějším a vnitřním obrysem (stejný počet bodů) jako jedno těleso: čela po čtyřúhelnících,
 * vnější a vnitřní plášť. Mezi dílky oblouku nejsou vnitřní stěny ani čáry.
 */
export function ring(
  p: Placed,
  outer: readonly Vec2[],
  inner: readonly Vec2[],
  va: number,
  vb: number,
): SolidGeom {
  const [oa, ob, ia, ib] = [
    plane(p, outer, va),
    plane(p, outer, vb),
    plane(p, inner, va),
    plane(p, inner, vb),
  ];
  const g: SolidGeom = { mesh: [], edges: [] };
  const quad = (q: readonly P3[]) => {
    const [a, b, c, d] = q as [P3, P3, P3, P3];
    g.mesh.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  for (let i = 0; i < outer.length; i++) {
    quad([at(oa, i), at(ia, i), at(ia, i + 1), at(oa, i + 1)]);
    quad([at(ob, i), at(ob, i + 1), at(ib, i + 1), at(ib, i)]);
  }
  mantle(outer, oa, ob, g);
  mantle(inner, ib, ia, g);
  return { mesh: outward(g.mesh), edges: g.edges };
}

/**
 * Pás v půdorysu mezi zadní a přední hranou (stejný počet bodů) vytažený svisle z0–z1 (parapet rovný
 * i podle oblouku stěny). Body už jsou v souřadnicích modelu (mm), z nad ±0.
 */
export function band(back: readonly Vec2[], front: readonly Vec2[], z0: number, z1: number): SolidGeom {
  const poly = [...back, ...[...front].reverse()];
  const lift = (z: number): P3[] => poly.map((q) => [q.x, q.y, z]);
  const [a, b] = [lift(z0), lift(z1)];
  const m = poly.length;
  const g: SolidGeom = { mesh: [], edges: [] };
  for (let i = 0; i + 1 < back.length; i++) {
    const q = [i, i + 1, m - 2 - i, m - 1 - i];
    const [qa, qb] = [q.map((k) => at(a, k)), q.map((k) => at(b, k))] as [P3[], P3[]];
    g.mesh.push(...at(qa, 0), ...at(qa, 2), ...at(qa, 1), ...at(qa, 0), ...at(qa, 3), ...at(qa, 2));
    g.mesh.push(...at(qb, 0), ...at(qb, 1), ...at(qb, 2), ...at(qb, 0), ...at(qb, 2), ...at(qb, 3));
  }
  mantle(poly, a, b, g);
  return { mesh: outward(g.mesh), edges: g.edges };
}
