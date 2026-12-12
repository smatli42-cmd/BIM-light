// Průmět konvexního dílce skříně na výkres (u, z) – skutečný obrys po seříznutí šikminou, ne obálka.
// Pro značky pohledu (section.ts): dílce za dvířky čárkovaně, úhlopříčky otevírání seříznutých dvířek
// (připomínka uživatele 2026-12-12). Těleso je konvexní, jeho průmět je konvexní obal promítnutých vrcholů.
import type { Vec2 } from '../geometry/index.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { CabinetSolid } from './solids.ts';

const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Konvexní obal (proti směru hodin, Andrewův algoritmus); body do 0,01 mm sloučí. */
export function convexHull(points: readonly Vec2[]): Vec2[] {
  const r = (v: number) => Math.round(v * 100) / 100;
  const ps = [...new Map(points.map((p) => [`${r(p.x)}:${r(p.y)}`, p])).values()].sort(
    (a, b) => a.x - b.x || a.y - b.y,
  );
  if (ps.length < 3) return ps;
  const half = (list: Vec2[]) => {
    const out: Vec2[] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2] as Vec2, out[out.length - 1] as Vec2, p) <= 0)
        out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(ps), ...half([...ps].reverse())];
}

/** Obrys tělesa na výkrese (u, z); `u` = poloha bodu po výkrese. */
export const sheetHull = (u: (p: Vec3) => number, x: CabinetSolid): Vec2[] =>
  convexHull(x.faces.flat().map((p) => ({ x: u(p), y: p.z })));

/** Rozsah výšek obrysu na svislici u (null = svislice obrys míjí). */
export function zRangeAt(hull: readonly Vec2[], u: number): [number, number] | null {
  const zs: number[] = [];
  hull.forEach((a, i) => {
    const b = hull[(i + 1) % hull.length] as Vec2;
    if ((a.x - u) * (b.x - u) > 0) return;
    if (Math.abs(b.x - a.x) < 1e-9) zs.push(a.y, b.y);
    else zs.push(a.y + ((b.y - a.y) * (u - a.x)) / (b.x - a.x));
  });
  return zs.length ? [Math.min(...zs), Math.max(...zs)] : null;
}

/** Bod uvnitř obrysu nebo do `gap` od něj (spára mezi křídly dvířek). */
export function nearHull(hull: readonly Vec2[], p: Vec2, gap: number): boolean {
  let inside = true;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i] as Vec2;
    const b = hull[(i + 1) % hull.length] as Vec2;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (cross(a, b, p) / len < -gap) inside = false;
  }
  return inside;
}
