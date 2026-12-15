// Příkaz: kopie s polem (Archicad „Násobit“, Revit „Pole“ lineární; S4a – vazby krovu v rozteči). Vybrané
// prvky (všechny druhy ze společné služby přesunu a kopie) se zkopírují N× po vektoru: „rozteč“ = vektor
// jedné kopie, „rozdělit“ = vektor k poslední kopii a kopie se rozdělí rovnoměrně. Jeden krok Undo; vrací
// id všech kopií.
import type { SelectionIds, Vec3 } from '../../transform/types.ts';
import { VECTOR3_SCHEMA } from '../beam/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import type { GroupCopyMode } from '../../group/regroup.ts';
import {
  gridCopies,
  polarCopies,
  POLAR_SCHEMA,
  GRID_SCHEMA,
  type GridParams,
  type PolarParams,
} from './array-polar.ts';
import {
  copyWithGroups,
  GROUPS_SCHEMA,
  SELECTION_HELP,
  SELECTION_PROPS,
  vec3,
  type VectorIn,
} from './move-copy.ts';

export const MAX_ARRAY_COPIES = 500;

type Params = SelectionIds & {
  vector?: VectorIn;
  count?: number;
  polar?: PolarParams;
  grid?: GridParams;
  mode?: 'spacing' | 'distribute';
  groups?: GroupCopyMode;
};

/** Vektory kopií pole (od originálu). */
export function arrayVectors(vector: VectorIn, count: number, mode?: 'spacing' | 'distribute'): Vec3[] {
  const k = mode === 'distribute' ? 1 / count : 1;
  const v = vec3(vector);
  return Array.from({ length: count }, (_, i) => ({
    x: v.x * k * (i + 1),
    y: v.y * k * (i + 1),
    z: v.z * k * (i + 1),
  }));
}

export const selectionCopyArray = defineCommand<Params>({
  name: 'selection.copyArray',
  label: 'Kopie s polem',
  description:
    'Zkopíruje vybrané prvky N× (count) po vektoru {x, y, z?} v mm: mode spacing (výchozí) = vektor je ' +
    'rozteč jedné kopie, distribute = vektor vede k poslední kopii a kopie se rozdělí rovnoměrně (např. ' +
    '6 kopií na 4200 mm). polar = polární pole {center, count, angleDeg = celkový úhel (výchozí 360), ' +
    'rotate = otáčet kopie (výchozí ano)}; grid = mřížka {rows, columns, dx, dy} (originál vlevo dole). ' +
    'Výběr jen z 2D kresby se násobí v souřadnicích vlastníka (řez, výkres, razítko). Např. celá vazba krovu po rozteči vazeb; celé skupiny = nové instance (groups). Vrací id všech kopií. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  params: S.object(
    {
      ...SELECTION_PROPS,
      vector: VECTOR3_SCHEMA,
      count: { type: 'integer', minimum: 1, maximum: MAX_ARRAY_COPIES, description: 'počet kopií' },
      polar: POLAR_SCHEMA,
      grid: GRID_SCHEMA,
      mode: S.enumOf(['spacing', 'distribute'], 'spacing = rozteč, distribute = rozdělit vzdálenost'),
      groups: GROUPS_SCHEMA,
    },
    [],
  ),
  run(model, p, ctx) {
    if (p.polar) return polarCopies(model, p, p.polar, ctx);
    if (p.grid) return gridCopies(model, p, p.grid, ctx);
    const count = p.count ?? 0;
    if (!p.vector) return fail('invalid-params', 'Zadej vector + count, polar nebo grid');
    if (!(Number.isInteger(count) && count >= 1 && count <= MAX_ARRAY_COPIES))
      fail('invalid', `Počet kopií musí být 1–${MAX_ARRAY_COPIES}`);
    return copyWithGroups(model, p, arrayVectors(p.vector, count, p.mode), ctx);
  },
});
