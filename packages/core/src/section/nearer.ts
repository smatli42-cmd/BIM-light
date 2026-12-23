// Co zakryje pohledovou plochu (barva povrchu, povrchová šrafa). Šikmá rovina střechy má hloubku v každém
// bodě jinou, nejbližší bod prvku tedy nestačí: krokev začíná u okapu stejně jako krytina nad ní, a přesto je
// celá pod ní (fronta-nalezu-2 DP-18). Porovnává se hloubka v bodě jako u hran (occlude.ts, surface-depth.ts).
import { intersectPolys, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { coverRings, simplePieces } from './pieces.ts';
import { FACE_TOL, type Projected } from './projection.ts';

type Item = Pick<Projected, 'depth' | 'shapes' | 'front' | 'at' | 'rise' | 'cover'>;

/** Hloubka prvku v bodě výkresu; null = zná se jen nejbližší bod. */
function depthIn(q: Item, p: Vec2): number | null {
  if (q.at) return q.at(p);
  if (!q.front) return null;
  return Math.max(q.front(p.x), q.rise ? q.rise(p) : 0);
}

/** Část konvexně rozděleného kusu, kde je `gap` (o kolik je prvek blíž) kladné; mez se bere jako přímka. */
function positivePart(ring: readonly Vec2[], gap: (p: Vec2) => number): Vec2[] {
  const v = ring.map(gap);
  if (v.every((x) => x > 0)) return [...ring];
  const out: Vec2[] = [];
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    const b = ring[j] as Vec2;
    const [va, vb] = [v[i] as number, v[j] as number];
    if (va > 0) out.push(a);
    if (va > 0 === vb > 0) return;
    // −Infinity = prvek v bodě `a` už není (konec obloukové stěny): mez je až v bodě `b` (RD-14).
    const t = va === -Infinity ? 1 : va / (va - vb);
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  });
  return out.length >= 3 ? out : [];
}

/** Smyčky ploch ostatních prvků, které zakryjí plochu `p`. */
export function nearerRings<T extends Item>(p: T, items: readonly T[]): (readonly Vec2[])[] {
  const { at } = p;
  if (!at) return items.filter((q) => q !== p && q.depth < p.depth).flatMap(coverRings);
  return items.flatMap((q) => {
    if (q === p) return [];
    if (!q.at && !q.front) return q.depth < p.depth ? coverRings(q) : [];
    const gap = (x: Vec2) => at(x) - (depthIn(q, x) ?? q.depth) - FACE_TOL;
    const shared: readonly PlanePolygon[] = intersectPolys(p.shapes, q.cover ?? q.shapes);
    return shared.flatMap(simplePieces).flatMap((r) => {
      const part = positivePart(r, gap);
      return part.length ? [part] : [];
    });
  });
}
