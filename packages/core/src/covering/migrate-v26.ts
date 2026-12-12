// Migrace projektu 26 → 27: typy úprav povrchů (knihovna), materiály úprav, šrafy k nim a výchozí
// „Výkaz povrchů“. Přiřazení v místnostech je volitelné, starší místnosti ho nemají.
import { withHatchesFor } from '../hatch/project.ts';
import type { Material } from '../material/types.ts';
import { COVERINGS_SCHEDULE } from '../schedule/defaults.ts';
import type { DisplaySettings } from '../style/types.ts';
import { coveringLibraryFor } from './library.ts';
import type { CoveringType } from './types.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

const V27_TYPE = (id: string, name: string, kind: string, materialId: string, tile?: Obj) =>
  ({
    id,
    name,
    kind,
    materialId,
    ...(tile && { tile }),
    source: { libraryId: 'bim-light-coverings', itemId: id, version: 1 },
  }) as unknown as CoveringType;

/**
 * Knihovna úprav v době migrace (zmrazená – pozdější vzory a tvar typů do starých projektů nepatří; formát
 * dlaždic byl tehdy u typu, od verze 90 je u povrchu – Rozhodl Code 24).
 */
const V27_TYPES: readonly CoveringType[] = [
  V27_TYPE('cov-paint-white', 'Malba bílá', 'paint', 'mat-cov-paint-white'),
  V27_TYPE('cov-paint-beige', 'Malba béžová', 'paint', 'mat-cov-paint-beige'),
  V27_TYPE('cov-plaster', 'Omítka štuková', 'plaster', 'mat-cov-plaster'),
  V27_TYPE('cov-tiling-300x600', 'Obklad 300×600 bílý', 'tiling', 'mat-cov-tile-white', {
    width: 300,
    height: 600,
    joint: 2,
    jointColor: '#c8c8c8',
    align: 'corner',
  }),
  V27_TYPE('cov-floor-tiles-600', 'Dlažba 600×600 šedá', 'floor-tiles', 'mat-cov-tile-grey', {
    width: 600,
    height: 600,
    joint: 3,
    jointColor: '#7a7a7a',
    align: 'center',
  }),
  V27_TYPE('cov-vinyl-oak', 'Vinyl dub', 'flooring', 'mat-cov-vinyl-oak'),
  V27_TYPE('cov-ceiling-sdk', 'Podhled SDK', 'ceiling', 'mat-cov-plasterboard'),
  V27_TYPE('cov-skirting-tiles', 'Sokl z dlažby', 'skirting', 'mat-cov-tile-grey', {
    width: 600,
    height: 80,
    joint: 3,
    jointColor: '#7a7a7a',
    align: 'corner',
  }),
];

const V27_MATERIAL = (id: string, name: string, color: string, hatchId: string) =>
  ({
    id,
    name,
    category: 'Omítky',
    color,
    hatchId,
    hatchPen: 1,
    lineColor: null,
    fillColor: null,
    transparent3D: false,
    joinLevelId: null,
    note: '',
    source: { libraryId: 'bim-light-coverings', itemId: id, version: 1 },
  }) as unknown as Material;

/** Materiály úprav v době migrace (zmrazené: kategorii Povrchové úpravy dostanou až krokem 77 → 78). */
const V27_MATERIALS: readonly Material[] = [
  V27_MATERIAL('mat-cov-paint-white', 'Malba bílá', '#f3f1ea', 'hatch.omitky'),
  V27_MATERIAL('mat-cov-paint-beige', 'Malba béžová', '#e9dcc3', 'hatch.omitky'),
  V27_MATERIAL('mat-cov-plaster', 'Omítka', '#d8cfc0', 'hatch.omitky'),
  V27_MATERIAL('mat-cov-tile-white', 'Obklad keramický bílý', '#e6edf0', 'hatch.bez-srafy'),
  V27_MATERIAL('mat-cov-tile-grey', 'Dlažba keramická šedá', '#9b9890', 'hatch.bez-srafy'),
  V27_MATERIAL('mat-cov-vinyl-oak', 'Vinyl dub', '#b8946a', 'hatch.bez-srafy'),
  V27_MATERIAL('mat-cov-plasterboard', 'Sádrokarton', '#cfcfc8', 'hatch.sadrokarton'),
];

export function projectV26toV27(data: Obj): Obj {
  if (isObj(data['coveringTypes'])) return data;
  const materials = (isObj(data['materials']) ? data['materials'] : {}) as Record<string, Material>;
  const lib = coveringLibraryFor(materials, V27_TYPES, V27_MATERIALS);
  const schedules = isObj(data['schedules']) ? data['schedules'] : {};
  const display = data['display'] as DisplaySettings | undefined;
  return {
    ...data,
    materials: lib.materials,
    coveringTypes: lib.types,
    ...(display?.hatches && { display: withHatchesFor(display, Object.values(lib.materials)) }),
    schedules: schedules[COVERINGS_SCHEDULE.id]
      ? schedules
      : { ...schedules, [COVERINGS_SCHEDULE.id]: COVERINGS_SCHEDULE },
  };
}
