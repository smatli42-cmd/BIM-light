// Stěna z akceptačního listu výškových pásů (docs/editor-typu-skladby.md): hlavní pás omítka 10 · zdivo 300 ·
// izolace 160 · omítka 10 (480), sokl 300 mm vysoký s XPS 140 (460). Vymyšlená data.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { shapeArea } from '../solids-3d/slice.ts';
import type { Solid } from '../solids-3d/solids.ts';
import type { Fixture } from './fixture.ts';

export const KEYS = {
  plaster: 'plaster',
  masonry: 'masonry-ceramic',
  eps: 'insulation-eps',
  xps: 'insulation-xps',
} as const;

/** Materiál z knihovny v projektu; chybí-li, načte se. */
export function materialId(f: Fixture, key: string): Id {
  const find = () => Object.values(f.model.materials).find((m) => m.source?.itemId === key)?.id;
  if (!find()) f.run('material.load', { keys: [key] });
  return find() as Id;
}

/** Typ s jedním pásem 480 mm. */
export function plainType(f: Fixture, name = 'Obvodová 480'): Id {
  const l = (key: string, thickness: number, fn: string) => ({
    materialId: materialId(f, key),
    thickness,
    function: fn,
  });
  const layers = [
    l(KEYS.plaster, 10, 'finish'),
    l(KEYS.masonry, 300, 'core'),
    l(KEYS.eps, 160, 'insulation'),
    l(KEYS.plaster, 10, 'finish'),
  ];
  return f.run('wallType.create', { name, layers, properties: { isExternal: true } })[0] as Id;
}

/** Typ se soklem: XPS 140, líc o 20 mm za hlavním pásem. */
export function plinthType(f: Fixture, name = 'Obvodová se soklem', height = 300): Id {
  const typeId = plainType(f, name);
  f.run('wallType.addBand', { typeId, height });
  f.run('wallType.updateLayer', { typeId, bandIndex: 0, layerIndex: 2, materialId: materialId(f, KEYS.xps) });
  f.run('wallType.setBand', { typeId, bandIndex: 0, recess: 20 });
  return typeId;
}

/** Výška 3000 mm od podlaží. */
export const height3000 = (f: Fixture) => ({
  baseStoreyId: f.storeyId,
  baseOffset: 0,
  top: { kind: 'height', value: 3000 },
});

export const bounds = (shapes: readonly PlanePolygon[]) => {
  const pts = shapes.flatMap((p) => p.outer);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

/** Objem těles 3D z materiálu v m³ (vodorovné pláty stěn). */
export const solidsM3 = (solids: readonly Solid[], material?: Id): number =>
  solids
    .filter((s) => material === undefined || s.materialId === material)
    .flatMap((s) => s.slabs)
    .reduce((v, s) => v + (shapeArea(s.shape) * (s.z1 - s.z0)) / 1e9, 0);
