// Okna jedné fasády (návrh venkovních žaluzií, příklad 6): okna obvodových stěn stejného směru ve všech podlažích
// budovy. Bere je „Použít na › okna této fasády“, příkaz window.setShading (facadeOf) i dotaz window.facade.
import { wallDrawProblem } from '../../draw-guard/drawable.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import { getWall } from '../../wall/queries.ts';
import { wallProperties } from '../../wall-props/resolve.ts';
import type { Wall } from '../../wall/types.ts';
import { panelsOf } from '../../panel-grid/edit.ts';
import type { WindowType } from '../types.ts';
import { fillPlace, planPoint } from '../place.ts';
import { shadingBar } from './setting.ts';

/** Stěny do této odchylky (asi 1°) mají stejný směr. */
const SAME = 0.99985;

/** Směr od líce stěny ven v místě okna. */
function outwardOf(m: Model, o: Opening): Vec2 | null {
  if (wallDrawProblem(m, getWall(m, o.hostId)) !== null) return null;
  const p = fillPlace(m, o);
  if (!p || p.thickness < 1e-6) return null;
  const [a, b] = [planPoint(p, p.width / 2, 0), planPoint(p, p.width / 2, p.thickness)];
  const d = { x: a.x - b.x, y: a.y - b.y };
  const l = Math.hypot(d.x, d.y);
  return { x: d.x / l, y: d.y / l };
}

/** Okno, nebo prosklené dveře bez dveřního křídla (balkonové); vchod se nestíní. */
export function isGlazedType(t: WindowType): boolean {
  const panels = panelsOf(t.grid);
  return t.kind === 'window' || panels.every((p) => p.fill === 'glass' && p.op !== 'door');
}

function isGlazed(m: Model, o: Opening): boolean {
  const t = o.fill && m.windowTypes[o.fill.typeId];
  return !!t && isGlazedType(t);
}

export interface FacadeWindows {
  readonly ids: readonly Id[];
  /** Okna fasády, která stínění mít nemůžou, a proč. */
  readonly skipped: readonly { readonly id: Id; readonly reason: string }[];
}

/** Okna téže fasády jako okno `openingId` (i ono samo). */
export function facadeWindows(m: Model, openingId: Id): FacadeWindows {
  const from = m.openings[openingId];
  const dir = from && outwardOf(m, from);
  if (!from || !dir) return { ids: [], skipped: [] };
  const own = getWall(m, from.hostId);
  const buildingOf = (w: Wall) => m.storeys[w.storeyId]?.buildingId;
  const outer = (w: Wall) => {
    const p = wallProperties(m, w);
    return p.isExternal || p.function === 'exterior' || w.typeId === own.typeId;
  };
  const ids: Id[] = [];
  const skipped: { id: Id; reason: string }[] = [];
  for (const o of Object.values(m.openings)) {
    if (o.variant.kind !== 'main' || o.status === 'demolished' || !isGlazed(m, o)) continue;
    const w = getWall(m, o.hostId);
    if (w.variant.kind !== 'main' || buildingOf(w) !== buildingOf(own) || !outer(w)) continue;
    const d = outwardOf(m, o);
    if (!d || d.x * dir.x + d.y * dir.y < SAME) continue;
    const type = o.fill && m.windowTypes[o.fill.typeId];
    const reason = type ? shadingBar(type, w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9) : null;
    if (reason) skipped.push({ id: o.id, reason });
    else ids.push(o.id);
  }
  return { ids, skipped };
}
