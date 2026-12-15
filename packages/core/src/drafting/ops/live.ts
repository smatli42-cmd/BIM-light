// Živé hodnoty úprav 2D kresby (pokyn uživatele 2026-12-15, standard-rucni-kresleni: výběr → živý náhled →
// klik nebo číslo): roh dvou vybraných položek (poloměr Zaoblit / vzdálenost Zkosit = kurzor od rohu)
// a nejbližší vrchol křivky (Zaoblit všechny rohy). Čistá geometrie, sdílí ji náhled myší i AI.
import { carrierOf, dist, intersectNearest, type Vec2 } from '../../geometry/index.ts';
import type { DraftShape } from '../types.ts';
import { nearestSegment, segmentsOf } from './curve.ts';

/** Roh dvou položek (průsečík nosných čar úseků u kliknutých bodů); rovnoběžky = null. */
export function draftCornerPoint(a: DraftShape, pa: Vec2, b: DraftShape, pb: Vec2): Vec2 | null {
  const sa = segmentsOf(a);
  const sb = segmentsOf(b);
  if (!sa?.length || !sb?.length) return null;
  const A = sa[nearestSegment(sa, pa).index];
  const B = sb[nearestSegment(sb, pb).index];
  if (!A || !B) return null;
  const mid = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
  return intersectNearest(carrierOf(A), carrierOf(B), mid);
}

/** Vrchol křivky nejblíž bodu (null = tvar bez vrcholů). */
export function nearestVertex(s: DraftShape, p: Vec2): Vec2 | null {
  if (s.kind !== 'polyline') return null;
  let best: Vec2 | null = null;
  for (const q of s.path.points) if (!best || dist(q, p) < dist(best, p)) best = q;
  return best;
}
