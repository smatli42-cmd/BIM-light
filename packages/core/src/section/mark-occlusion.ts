// Značky nábytku (skryté hrany, otevírání, kolíky) za stavbou se nekreslí (STAV-interier 6, kontrola: skříň
// za obvodovou zdí ve venkovním pohledu nesmí prosvítat). Čáry značek se oříznou plochami bližších prvků
// stavby a řezanými kusy stejně jako pohledové hrany (occlude.ts); vlastní dílce skříně se neberou.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { coveredBy } from './covered.ts';
import type { ProjItem } from './draw-fills.ts';
import type { CutItem } from './items.ts';
import { occluder, occluderOf, visibleParts, type Occluder } from './occlude.ts';
import { ringsOf } from './pieces.ts';

/** Zakrývající plochy bez prvků `own` (skříně, jejichž značky se ořezávají). */
export function markOccluders(
  cut: readonly CutItem[],
  proj: readonly ProjItem[],
  own: ReadonlySet<string>,
): Occluder[] {
  return [
    ...cut
      .filter((c) => !own.has(c.elementId))
      .flatMap((c) => c.pieces.map((p) => occluder(`řez:${c.elementId}`, -1, ringsOf(p.shapes)))),
    ...proj.filter((p) => !own.has(p.elementId)).map((p) => occluderOf(p)),
  ];
}

/** Nejbližší hloubka prvků v pohledu (podle id). */
export function nearestDepths(proj: readonly ProjItem[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of proj) out.set(p.elementId, Math.min(out.get(p.elementId) ?? Infinity, p.depth));
  return out;
}

const same = (p: Vec2, q: Vec2) => Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6;

/**
 * Čáry značek oříznuté zakrývajícími plochami (prvek bez hloubky v pohledu = celý řezaný, nechá být). `walls` = plné
 * stěny, za kterými se čára celá schová bez dalšího počítání (covered.ts).
 */
export function hideMarksBehind(
  ps: readonly Primitive[],
  occ: readonly Occluder[],
  depth: ReadonlyMap<string, number>,
  walls: readonly Occluder[] = [],
): Primitive[] {
  if (!occ.length) return [...ps];
  return ps.flatMap((p) => {
    const id = p.source.elementId;
    const d = id ? depth.get(id) : undefined;
    if (p.kind !== 'line' || !id || d === undefined) return [p];
    const pts = p.points;
    if (coveredBy(walls, pts, d)) return [];
    const n = p.closed ? pts.length : pts.length - 1;
    const segs: [Vec2, Vec2][] = [];
    let whole = true;
    for (let i = 0; i < n; i++) {
      const a = pts[i] as Vec2;
      const b = pts[(i + 1) % pts.length] as Vec2;
      const parts = visibleParts(a, b, { elementId: id, depth: d }, occ);
      const [first] = parts;
      whole &&= parts.length === 1 && !!first && same(first[0], a) && same(first[1], b);
      segs.push(...parts);
    }
    // Nic nezakryté → čára beze změny (stejná kresba jako dřív).
    if (whole) return [p];
    return segs.map((s): Primitive => ({ ...p, points: s, closed: false }));
  });
}
