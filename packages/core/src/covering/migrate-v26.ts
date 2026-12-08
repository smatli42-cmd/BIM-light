// Migrace projektu 26 → 27: typy úprav povrchů (knihovna), materiály úprav, šrafy k nim a výchozí
// „Výkaz povrchů“. Přiřazení v místnostech je volitelné, starší místnosti ho nemají.
import { withHatchesFor } from '../hatch/project.ts';
import type { Material } from '../material/types.ts';
import { COVERINGS_SCHEDULE } from '../schedule/defaults.ts';
import type { DisplaySettings } from '../style/types.ts';
import { coveringLibraryFor } from './library.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Knihovna úprav v době migrace (zmrazená – pozdější vzory do starých projektů nepatří). */
const V27_TYPES: ReadonlySet<string> = new Set([
  'cov-paint-white',
  'cov-paint-beige',
  'cov-plaster',
  'cov-tiling-300x600',
  'cov-floor-tiles-600',
  'cov-vinyl-oak',
  'cov-ceiling-sdk',
  'cov-skirting-tiles',
]);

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
