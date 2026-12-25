// Zdroj výkazu „základy“ (návrh základů 3.11): řádek = část pasu, základová deska nebo podkladní vrstva. Beton
// v průniku pasů je jednou; přirážka za betonáž do výkopu má vlastní sloupec, do objemu se nepočítá.
import { isExcluded } from '../group/excluded.ts';
import { foundationBill } from '../footing/bill.ts';
import type { ScheduleRow, ScheduleDef } from './types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { Model } from '../model/types.ts';

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const f = def.filter;
  const list = foundationBill(
    m,
    (x) =>
      !isExcluded(m, x.id) &&
      (!f.storeyIds.length || f.storeyIds.includes(x.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(x.status)) &&
      (f.variants === 'all' || x.variant.kind === 'main'),
  );
  return list.map(({ id: _i, storeyId, status, variant, materialId, materialName, ...r }) => ({
    ...r,
    material: m.materials[materialId]?.name ?? materialName ?? '',
    storey: m.storeys[storeyId]?.name ?? '',
    status: STATUS_LABELS[status],
    variant: variantLabel(m, { variant }),
    count: 1,
  }));
}

export const FOOTINGS_SOURCE: ScheduleSourceDef = {
  label: 'Základy',
  fields: [
    text('mark', 'Označení'),
    text('element', 'Prvek'),
    num('count', 'Počet', 'ks', 0),
    num('length', 'Délka', 'm', 2),
    text('size', 'Rozměr'),
    num('concrete', 'Beton', 'm³', 2),
    num('formwork', 'Ztracené bednění', 'm²', 2),
    num('sides', 'Bednění boků', 'm²', 2),
    num('base', 'Podkladní vrstvy', 'm³', 2),
    num('pitExtra', '+3,5 % do výkopu', 'm³', 2),
    num('insulation', 'Izolace základu', 'm²', 2),
    text('material', 'Materiál'),
    text('concreteClass', 'Třída betonu'),
    text('storey', 'Podlaží'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  defaultFields: [
    'mark',
    'element',
    'count',
    'length',
    'size',
    'concrete',
    'formwork',
    'sides',
    'base',
    'pitExtra',
    'material',
    'concreteClass',
    'status',
  ],
  defaultSortBy: 'mark',
  defaultGroupBy: ['mark', 'element', 'size', 'material', 'status'],
  rows,
};
