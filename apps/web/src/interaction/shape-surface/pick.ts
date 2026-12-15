// Výběr na ploše malých 2D tvarů: tvar pod kurzorem (čára do dosahu, výplň a obrys uvnitř), kóta pod
// kurzorem (kótovací čára nebo číslo) a kóta ze dvou vrcholů (směr podle polohy kurzoru, jako v razítku).
import { pathPoints, type Vec2 } from '@bim-light/core';
import type { ShapeDim, ShapeDoc } from './types.ts';

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function inside(p: Vec2, poly: readonly Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** Tvar pod bodem: nejdřív čára do `tol` (poslední nakreslený má přednost), pak výplň; −1 = nic. */
export function pickShape(doc: ShapeDoc, p: Vec2, tol: number): number {
  const items = doc.items();
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (!it) continue;
    const pts = pathPoints(it.path);
    const ring = it.path.closed ? [...pts, pts[0] as Vec2] : pts;
    if (ring.some((q, k) => k > 0 && segDist(p, ring[k - 1] as Vec2, q) <= tol)) return i;
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it?.role === 'fill' && inside(p, pathPoints(it.path))) return i;
  }
  return -1;
}

/** Krajní body kótovací čáry (mm). */
export function dimLine(d: ShapeDim): [Vec2, Vec2] {
  return d.dir === 'x'
    ? [
        { x: d.a.x, y: d.at },
        { x: d.b.x, y: d.at },
      ]
    : [
        { x: d.at, y: d.a.y },
        { x: d.at, y: d.b.y },
      ];
}

/** Kóta pod bodem (kótovací čára do `tol`); null = žádná. */
export function pickDim(doc: ShapeDoc, p: Vec2, tol: number): ShapeDim | null {
  for (const d of doc.dims?.() ?? []) {
    const [a, b] = dimLine(d);
    if (segDist(p, a, b) <= tol) return d;
  }
  return null;
}

/** Směr a odsazení nové kóty z konců a polohy kurzoru (dál svisle od spojnice = vodorovná kóta). */
export function dimPlacement(a: Vec2, b: Vec2, cur: Vec2): { dir: 'x' | 'y'; offset: number } {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const sameX = Math.abs(a.x - b.x) < 0.01;
  const sameY = Math.abs(a.y - b.y) < 0.01;
  const horizontal = sameY || (!sameX && Math.abs(cur.y - mid.y) >= Math.abs(cur.x - mid.x));
  return horizontal ? { dir: 'x', offset: cur.y - a.y } : { dir: 'y', offset: cur.x - a.x };
}
