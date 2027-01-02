// Výpis nábytku (I1c, STAV-interier I1c 5; základ 8 – výkaz jako ostatní): řádek = kus nábytku (skříň na
// míru i volný předmět) s označením, názvem, rozměry, materiálem, podlažím a místností (podle polohy kusu).
// Filtr podlaží a místností; stejné kusy (označení a stav – bouraný zvlášť) se sečtou do počtu (Revit Furniture Schedule).
import { allFurnitureFacts } from '../furniture/facts.ts';
import { withAssemblyRows } from '../furniture-assembly/schedule.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { rowPasses } from './conditions.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

const KIND = { cabinet: 'atyp', item: 'předmět' } as const;

/** Hodnoty všech kusů podle id (jednou pro model): řádek výkazu i popiska kusu čtou totéž. */
const values = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, ScheduleRow> =>
    new Map(
      allFurnitureFacts(m).flatMap((x): [Id, ScheduleRow][] => {
        const el = furnitureElement(m, x.id);
        if (!el) return [];
        return [
          [
            x.id,
            {
              mark: x.mark,
              name: x.name,
              kind: KIND[x.kind],
              size: x.size,
              width: x.width,
              depth: x.depth,
              height: x.height,
              material: x.material,
              storey: x.storey,
              room: x.room,
              upholstery: x.upholstery?.text ?? '',
              ...(x.upholstery && { cover: x.upholstery.area }),
              count: 1,
              status: STATUS_LABELS[el.status],
              variant: variantLabel(m, el),
            },
          ],
        ];
      }),
    ),
);

const furnitureElement = (m: Model, id: Id) => m.cabinets?.[id] ?? m.items?.[id];

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const f = def.filter;
  const all = values(m);
  const pieces = allFurnitureFacts(m).flatMap((x): [Id, ScheduleRow][] => {
    const el = furnitureElement(m, x.id);
    const row = all.get(x.id);
    if (!el || !row) return [];
    if (f.storeyIds.length && !f.storeyIds.includes(x.storeyId)) return [];
    if (f.roomIds?.length && !(x.roomId && f.roomIds.includes(x.roomId))) return [];
    if (f.statuses.length && !f.statuses.includes(el.status)) return [];
    if (f.variants !== 'all' && el.variant.kind !== 'main') return [];
    return [[x.id, row]];
  });
  // Sestavy (A5): nadpis sestavy, pod ním členové a společné díly; pořadí v poli `order`.
  return withAssemblyRows(
    m,
    new Map(pieces),
    def.itemize ? [] : def.groupBy,
    rowPasses(FURNITURE_SOURCE, def),
  );
}

export const FURNITURE_SOURCE: ScheduleSourceDef = {
  label: 'Nábytek',
  fields: [
    text('mark', 'Označení'),
    { ...text('name', 'Název'), first: true },
    text('kind', 'Druh'),
    text('size', 'Rozměry š × h × v'),
    num('width', 'Šířka', 'mm', 0, false),
    num('depth', 'Hloubka', 'mm', 0, false),
    num('height', 'Výška', 'mm', 0, false),
    text('material', 'Materiál'),
    text('storey', 'Podlaží'),
    text('room', 'Místnost'),
    text('upholstery', 'Čalounění'),
    num('cover', 'Plocha potahu', 'm²', 2),
    num('count', 'Počet', 'ks', 0),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
    num('order', 'Pořadí', '', 0, false),
  ],
  defaultFields: ['mark', 'name', 'size', 'material', 'storey', 'room', 'count'],
  defaultSortBy: 'order',
  defaultGroupBy: ['mark', 'status'],
  rows,
  ownConditions: true,
  values,
};

/** Předvolba Výpis nábytku: stejné kusy na jednom řádku s počtem (kus po kusu jde ve výkazu, itemize true). */
export const furnitureScheduleDef = (name = 'Výpis nábytku') => ({
  source: 'furniture' as const,
  name,
  fields: ['mark', 'name', 'size', 'material', 'storey', 'room', 'count'],
  groupBy: ['mark', 'status'],
  itemize: false,
  sortBy: 'order',
});
