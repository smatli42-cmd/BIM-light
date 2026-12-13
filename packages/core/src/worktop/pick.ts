// Výběr pracovní desky v půdorysu (pravidla-interakce: Výběr): deska leží na skříňkách, klik dovnitř proto
// vybere skříňku a desku jen klik na hranu desky (do `tol`) nebo do přesahu mimo skříňky; Tab projde i desku
// pod kurzorem (`inside`). Jen desky podlaží pohledu, hlavní model, viditelná a nezamčená vrstva Nábytek.
import { cabinetFootprint } from '../cabinet/pick.ts';
import { dist, dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { allWorktops, worktopCabinets, worktopGeometry } from './geometry.ts';
import type { Worktop } from './types.ts';

/** Obrysy desky v půdorysu (vnější i výřezy) – výběr rámečkem. */
export const worktopOutlines = (m: Model, w: Worktop): Vec2[][] =>
  (worktopGeometry(m, w)?.outline ?? []).map((p) => [...p.outer]);

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const d = sub(b, a);
  const l2 = dot(d, d);
  const t = l2 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0;
  return dist(p, { x: a.x + d.x * t, y: a.y + d.y * t });
}

const nearRing = (p: Vec2, r: readonly Vec2[], tol: number) =>
  r.some((a, i) => segDist(p, a, r[(i + 1) % r.length] as Vec2) <= tol);

/** Je bod na desce: na hraně (do tol), v přesahu mimo skříňky, nebo (inside) kdekoli uvnitř. */
function hits(m: Model, w: Worktop, p: Vec2, tol: number, inside: boolean): boolean {
  const g = worktopGeometry(m, w);
  if (!g) return false;
  const rings = g.outline.flatMap((x) => [x.outer, ...x.holes]);
  if (rings.some((r) => nearRing(p, r, tol))) return true;
  if (!g.outline.some((x) => pointInPolygon(p, x.outer) && !x.holes.some((h) => pointInPolygon(p, h))))
    return false;
  return inside || !worktopCabinets(m, w).some((c) => pointInPolygon(p, cabinetFootprint(m, c)));
}

export function worktopsAt(model: Model, view: View, p: Vec2, tol: number, inside = false): Id[] {
  const st = subjectState(model.display, view, { kind: 'cabinet', category: 'furniture' });
  if (!st.visible || st.locked) return [];
  return allWorktops(model)
    .filter(
      (w) =>
        w.storeyId === view.storeyId &&
        w.variant.kind === 'main' &&
        viewShows(model, view, w.id) &&
        hits(model, w, p, tol, inside),
    )
    .map((w) => w.id);
}
