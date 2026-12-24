// Grafika terénu v pohledu (základy 11, 32) a role jeho primitiv; projekt bez terénu nebo skrytý terén = null.
import type { Primitive, Stroke } from '../../drawing/primitives.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { resolveGraphics, type GraphicsResult } from '../../style/graphics.ts';
import type { ItemKey } from '../../style/items/catalog.ts';
import type { ItemState } from '../../style/items/resolve.ts';
import type { GraphicView } from '../../view/types.ts';
import type { Terrain } from '../types.ts';
import { terrainFacts, terrainShown } from '../view-3d.ts';

export interface TerrainLook {
  readonly t: Terrain;
  readonly gx: GraphicsResult;
}

export function terrainLook(m: Model, view: GraphicView): TerrainLook | null {
  const t = m.site?.terrain;
  if (!t || !terrainShown(m, view)) return null;
  return { t, gx: resolveGraphics(m.display, view, terrainFacts(t)) };
}

/** Účinná hodnota položky kresby terénu (info box); i když je terén v pohledu skrytý. */
export const terrainItem = (m: Model, view: GraphicView, key: ItemKey): ItemState | null =>
  m.site?.terrain ? resolveGraphics(m.display, view, terrainFacts(m.site.terrain)).itemState(key) : null;

export const TERRAIN_ROLE = {
  contour: 'vrstevnice',
  contourMajor: 'hlavní vrstevnice',
  contourText: 'výška vrstevnice',
  plot: 'hranice pozemku',
  line: 'terén',
  through: 'terén přes dům',
  soil: 'zemina',
  below: 'pod terénem',
} as const;

/** Role primitiv, které leží kolem stavby a rozsah kresby půdorysu nezvětšují. */
export const PLAN_ROLES: ReadonlySet<string> = new Set([
  TERRAIN_ROLE.contour,
  TERRAIN_ROLE.contourMajor,
  TERRAIN_ROLE.contourText,
  TERRAIN_ROLE.plot,
]);

export const terrainLine = (elementId: Id, points: readonly Vec2[], stroke: Stroke, role: string): Primitive => ({
  kind: 'line',
  points,
  closed: false,
  stroke,
  source: { elementId, role },
}); // prettier-ignore
