// Výšková kóta pod kurzorem v okně řezu (praporek a text kolem bodu na úrovni, u šipky celá značka od hrotu
// po konec ramene s hodnotou), pro výběr a tažení.
import {
  arrowBox,
  levelDimSymbol,
  levelMarkSize,
  LEVEL_ARM,
  type Id,
  type LevelMarker,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';

export interface LevelHit {
  readonly id: Id;
  /** Výška kótované hrany a poloha hrotu / praporku po výkrese. */
  readonly z: number;
  readonly at: number;
  readonly marker: LevelMarker;
}

export function levelDimAt(model: Model, sectionId: Id, v: Viewport, p: Vec2): LevelHit | null {
  const sec = model.sections[sectionId];
  if (!sec) return null;
  const sizes = model.display.paperSizes;
  const h = levelMarkSize(sizes) * sec.scale;
  const tol = v.px(3);
  for (const d of Object.values(model.levelDims)) {
    if (d.sectionId !== sec.id) continue;
    const sym = levelDimSymbol(model, sec, d);
    if (!sym) continue;
    const hit = { id: d.id, z: sym.z, at: sym.x, marker: sym.marker ?? 'flag' } as const;
    if (sym.marker === 'arrow') {
      const b = arrowBox(sym, sizes, sec.scale);
      if (p.x >= b.x0 - tol && p.x <= b.x1 + tol && p.y >= b.y0 - tol && p.y <= b.y1 + tol) return hit;
      continue;
    }
    const z1 = sym.z + (d.below ? -1 : 1) * h * 3;
    const inZ = p.y >= Math.min(sym.z, z1) - tol && p.y <= Math.max(sym.z, z1) + tol;
    if (inZ && Math.abs(p.x - sym.x) <= h * LEVEL_ARM + tol) return hit;
  }
  return null;
}
