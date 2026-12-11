// Povrchová šrafa prvku ve 3D (navrh-povrchove-srafy 5, P4): položka „Povrchová šrafa“ druhu prvku ze stylu
// 3D pohledu (Studie a Projekt ano, Elektro ne); volba pohledu `surfacePatterns` false ji vypne, true zapne
// i přes skrytou položku (jako spárořez ve 3D). Vodorovná plocha desky je ukotvená nejdelší hranou obrysu.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { DRAW_ITEMS, type ItemKey } from '../style/items/catalog.ts';
import { itemLine } from '../style/items/resolve.ts';
import type { View3d } from '../view-3d/types.ts';
import type { SurfacePattern } from './material.ts';
import { surfacePatternOf } from './material.ts';
import type { PlanAnchor } from './mesh.ts';

/** Začátek a směr (°) nejdelší hrany obrysu – ukotvení vzoru desky (navrh 6.1). */
export function longestEdge(outline: readonly Vec2[]): PlanAnchor {
  let best = { origin: outline[0] ?? { x: 0, y: 0 }, angle: 0, len: -1 };
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as Vec2;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > best.len) best = { origin: a, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, len };
  });
  return { origin: best.origin, angle: best.angle };
}

/** Položka povrchové šrafy druhu prvku (wall / slab / roof.surfacePattern), nebo null. */
const patternItem = (category: string): ItemKey | null =>
  (DRAW_ITEMS.find((d) => d.kind === category && d.key.endsWith('.surfacePattern'))?.key as ItemKey) ?? null;

/** Kreslí 3D pohled povrchové šrafy? (Vypnuté jen volbou pohledu; jinak rozhodne položka u prvku.) */
export const showsSurfacePatterns3d = (view: View3d): boolean => view.surfacePatterns !== false;

/** Povrchová šrafa materiálu `materialId` prvku ve 3D a ukotvení vodorovné plochy, nebo null. */
export function elementPattern3d(
  model: Model,
  view: View3d,
  elementId: Id,
  materialId: Id | null,
): { pattern: SurfacePattern; anchor: PlanAnchor | null } | null {
  const el = model.elements[elementId];
  const key = el && showsSurfacePatterns3d(view) ? patternItem(el.category) : null;
  if (!el || !key) return null;
  const g = resolveGraphics(model.display, view, elementFacts(model, el));
  if (!g.effect.visible) return null;
  const state = g.itemState(key);
  const item = itemLine(view.surfacePatterns ? { ...state, visible: true } : state);
  // Ve 3D není měřítko papíru – mez hustoty hlídá MAX_PATTERN_SEGMENTS na plochu.
  const pattern = surfacePatternOf(model, materialId, item, 1);
  if (!pattern) return null;
  return { pattern, anchor: el.category === 'slab' ? longestEdge(el.outline) : null };
}
