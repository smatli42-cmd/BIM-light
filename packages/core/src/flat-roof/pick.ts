// Výběr vpusti klikem v půdorysu: kruh značky (stejný poloměr jako kresba). Jen vpusti podlaží pohledu, jejichž deska
// je viditelná a vybíratelná.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';
import { drainMarkRadius } from './mark.ts';
import type { Drain } from './types.ts';

export function drainsAt(m: Model, view: View, p: Vec2, tol: number): Id[] {
  const hits = Object.values(m.drains).flatMap((d) => {
    if (d.storeyId !== view.storeyId || d.variant.kind !== 'main') return [];
    const far = Math.hypot(d.point.x - p.x, d.point.y - p.y);
    if (far > drainMarkRadius(m, d, view.scale) + tol || !isSelectable(m, view, d.id)) return [];
    return [{ id: d.id, far }];
  });
  return hits.sort((a, b) => a.far - b.far).map((h) => h.id);
}

/** Obrys značky pro zvýraznění výběru (kruh, 24 bodů). */
export function drainOutline(m: Model, d: Drain, scale: number): Vec2[] {
  const r = drainMarkRadius(m, d, scale) * 1.3;
  return Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * 2 * Math.PI;
    return { x: d.point.x + r * Math.cos(a), y: d.point.y + r * Math.sin(a) };
  });
}
