// Výběr zábradlí v půdorysu (pravidla-interakce: Výběr): klik k ose madla v toleranci (nejméně polovina šířky
// madla). Jen zábradlí kreslená v pohledu, hlavní model, viditelná a nezamčená vrstva.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { railingCutIn } from './draw-view.ts';
import { allRailings, railingGeometry } from './geometry.ts';
import { selectableSlabs, slabEdges } from '../slab/pick.ts';
import { ownStoreyFirst, stairsAt } from '../stair/pick.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { stairSide } from './stair-side.ts';
import type { RailingSide } from './types.ts';

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = dx * dx + dy * dy;
  const k = L > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(p.x - (a.x + dx * k), p.y - (a.y + dy * k));
}

export function railingsAt(model: Model, view: View, p: Vec2, tol: number): Id[] {
  const st = categoryState(model.display, view, 'railing');
  if (!st.visible || st.locked) return [];
  return ownStoreyFirst(view, allRailings(model))
    .filter((r) => {
      if (r.variant.kind !== 'main' || !viewShows(model, view, r.id)) return false;
      if (railingCutIn(model, r, view) === undefined) return false;
      const g = railingGeometry(model, r);
      if (typeof g === 'string') return false;
      const rail = g.parts.rail;
      const t = Math.max(tol, g.type.topRail.width / 2);
      return rail.some((q, i) => i > 0 && segDist(p, rail[i - 1] as Vec2, q) <= t);
    })
    .map((r) => r.id);
}

const nearPath = (p: Vec2, pts: readonly Vec2[]) =>
  Math.min(...pts.slice(1).map((q, i) => segDist(p, pts[i] as Vec2, q)));

/** Schodiště pod bodem a jeho bližší strana (nástroj Zábradlí – na schodiště). */
export function stairSideAt(model: Model, view: View, p: Vec2): { stairId: Id; side: RailingSide } | null {
  for (const id of stairsAt(model, view, p)) {
    const s = model.stairs[id];
    const g = s && stairGeometry(model, s);
    if (!s || !g || typeof g === 'string') continue;
    const d = (side: RailingSide) => nearPath(p, stairSide(g, s, side, 0));
    return { stairId: id, side: d('left') <= d('right') ? 'left' : 'right' };
  }
  return null;
}

/** Hrana desky u bodu v toleranci: deska a index hrany (od vrcholu index k dalšímu). */
export function slabEdgeAt(
  model: Model,
  view: View,
  p: Vec2,
  tol: number,
): { slabId: Id; index: number } | null {
  let best: { slabId: Id; index: number; d: number } | null = null;
  for (const s of selectableSlabs(model, view))
    slabEdges(s).forEach(([a, b], index) => {
      const d = segDist(p, a, b);
      if (d <= tol && (!best || d < best.d)) best = { slabId: s.id, index, d };
    });
  const b = best as { slabId: Id; index: number } | null;
  return b ? { slabId: b.slabId, index: b.index } : null;
}
