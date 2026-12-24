// Pohledy náhledu podle druhu typu (docs/maketa-editor-typu-ostatni.md 2.1–2.3): kresby z ui/layer-picture.
import type { Model, ReferenceLine } from '@bim-light/core';
import {
  eavePicture,
  flatEdgePicture,
  layerViews,
  rafterRow,
  stackAxo,
  stackPicture,
  vergePicture,
  wallAxo,
  wallBandsPicture,
  wallCutPicture,
  wallFullPicture,
  wallPlanPicture,
} from '../../layer-picture/index.ts';
import type { TypeView } from '../shell/types.ts';
import { compositionOf, type TypeRef } from './ctx.ts';
import { DEFAULT_RAFTER } from './fields.ts';

const SCENES = { structure: 'slab', base: 'slab', ceiling: 'slab', floor: 'floor', roof: 'flat' } as const;
/** Sklon vzorové střechy ve 3D (°); typ sklon nezná, má ho každá střecha svůj. */
const SLOPE = 30;

function wallViews(m: Model, r: TypeRef, ref: ReferenceLine): TypeView[] {
  const type = m.wallTypes[r.id];
  if (!type) return [];
  const p = { m, type, band: r.band };
  return [
    { id: 'sc', label: 'Řez', draw: (z) => wallCutPicture(p, z) },
    {
      id: 'vy',
      label: 'Celá výška',
      draw: (z) => (type.bands.length > 1 ? wallBandsPicture : wallFullPicture)(p, z),
    },
    { id: 'pl', label: 'Půdorys', draw: (z) => wallPlanPicture(p, ref, z) },
    { id: 'd3', label: '3D', draw: (z) => wallAxo(layerViews(m, compositionOf(m, r)?.layers ?? []), z) },
  ];
}

/** Pohledy typu `r` v modelu `m` (s rozepsanou hodnotou). */
export function layerPictures(m: Model, r: TypeRef, ref: ReferenceLine): TypeView[] {
  if (r.kind === 'wallType') return wallViews(m, r, ref);
  const c = compositionOf(m, r);
  const slab = m.slabTypes[r.id];
  const roof = m.roofTypes[r.id];
  if (!c) return [];
  const base = { m, compositionId: c.id };
  const ls = layerViews(m, c.layers, !!slab);
  if (slab) {
    const views: TypeView[] = [
      { id: 'sc', label: 'Řez', draw: (z) => stackPicture({ ...base, scene: SCENES[slab.slabFunction] }, z) },
      { id: 'd3', label: '3D', draw: (z) => stackAxo(ls, z, { slope: 0, rafters: -1 }) },
    ];
    if (slab.slabFunction !== 'roof') return views;
    return [
      ...views.slice(0, 1),
      { id: 'ed', label: 'Od vpusti k atice', draw: (z) => flatEdgePicture(m, slab, z) },
      ...views.slice(1),
    ];
  }
  if (!roof) return [];
  const rafter = roof.overhang?.rafterWidth ?? DEFAULT_RAFTER;
  return [
    { id: 'sc', label: 'Řez', draw: (z) => stackPicture({ ...base, scene: 'roof', rafter }, z) },
    { id: 'ea', label: 'Okap', draw: (z) => eavePicture(m, roof, z) },
    { id: 'st', label: 'Štít', draw: (z) => vergePicture(m, roof, z) },
    { id: 'd3', label: '3D', draw: (z) => stackAxo(ls, z, { slope: SLOPE, rafters: rafterRow(m, ls) }) },
  ];
}
