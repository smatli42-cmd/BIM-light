// Výšková kóta pod kurzorem v okně řezu (praporek a text kolem bodu na úrovni), pro výběr a tažení.
import { levelDimSymbol, levelMarkSize, LEVEL_ARM, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';

export function levelDimAt(
  model: Model,
  sectionId: Id,
  v: Viewport,
  p: Vec2,
): { id: Id; z: number; at: number } | null {
  const sec = model.sections[sectionId];
  if (!sec) return null;
  const h = levelMarkSize(model.display.paperSizes) * sec.scale;
  for (const d of Object.values(model.levelDims)) {
    if (d.sectionId !== sec.id) continue;
    const sym = levelDimSymbol(model, sec, d);
    if (!sym) continue;
    const z1 = sym.z + (d.below ? -1 : 1) * h * 3;
    const inZ = p.y >= Math.min(sym.z, z1) - v.px(3) && p.y <= Math.max(sym.z, z1) + v.px(3);
    if (inZ && Math.abs(p.x - sym.x) <= h * LEVEL_ARM + v.px(3)) return { id: d.id, z: sym.z, at: sym.x };
  }
  return null;
}
