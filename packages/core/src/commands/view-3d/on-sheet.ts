// Kresby 3D pohledu na výkresech: změna projekce a šířky perspektivy mění jednotky kresby, ořez se zruší nebo přepočítá.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { SheetDrawing } from '../../sheet/types.ts';

function mapDrawings(m: Model, viewId: Id, fn: (d: SheetDrawing) => SheetDrawing): Model {
  const mine = (d: SheetDrawing) => d.source.kind === 'view3d' && d.source.id === viewId && !!d.crop;
  const sheets = Object.values(m.sheets).filter((s) => s.drawings.some(mine));
  if (!sheets.length) return m;
  const next = sheets.map((s) => [s.id, { ...s, drawings: s.drawings.map((d) => (mine(d) ? fn(d) : d)) }]);
  return { ...m, sheets: { ...m.sheets, ...Object.fromEntries(next) } };
}

/** Kresby pohledu bez ořezu. */
export const withoutCrops = (m: Model, viewId: Id): Model => mapDrawings(m, viewId, ({ crop: _, ...d }) => d);

/** Ořez kreseb pohledu zvětšený `k`× (perspektiva s jinou šířkou na papíře ukáže tentýž kus). */
export const scaledCrops = (m: Model, viewId: Id, k: number): Model =>
  mapDrawings(m, viewId, (d) => {
    const by = (p: { x: number; y: number }) => ({ x: p.x * k, y: p.y * k });
    return d.crop ? { ...d, crop: { min: by(d.crop.min), max: by(d.crop.max) } } : d;
  });
