// Podmínky filtru výkazu „pole – porovnání – hodnota“ (docs/STAV-vykazy-filtry.md): stejná podmínka jako u popisek
// (label/condition.ts). Řádky se vyřadí dřív, než se seskupí a sečtou, takže počty i mezisoučty platí jen pro to, co prošlo.
import { distinctValues, fieldConditionText, meetsCondition } from '../label/condition.ts';
import { usableModel } from '../draw-guard/drawable.ts';
import { withoutExcludedParts } from '../group/excluded.ts';
import type { FieldCondition } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleField, ScheduleSourceDef } from './fields.ts';
import { FILTER_CELL, HEAD_CELL, type ScheduleDef, type ScheduleRow, type ScheduleSource } from './types.ts';

/** Poznámka za názvem výkazu s podmínkami. */
export const FILTERED_NOTE = 'filtrováno';
/** Kolik podmínek smí výkaz mít. */
export const MAX_CONDITIONS = 6;

/** Legendy s vlastní kresbou podle pohledu; podmínky u nich neplatí. */
const OWN_LEGEND: ReadonlySet<ScheduleSource> = new Set(['site-legend', 'ceiling-legend']);
export const hasConditions = (source: ScheduleSource): boolean => !OWN_LEGEND.has(source);

export const conditionsOf = (def: Pick<ScheduleDef, 'filter'>): readonly FieldCondition[] =>
  def.filter.conditions ?? [];

/** Pole, podle kterých jde filtrovat; Pořadí je jen pomůcka řazení. */
export const conditionFields = (source: ScheduleSourceDef): ScheduleField[] =>
  source.fields.filter((f) => f.key !== 'order');

/** Pole, která výkaz potřebuje spočítat: sloupce, seskupení, řazení a podmínky. */
export const usedFields = (def: ScheduleDef): ReadonlySet<string> =>
  new Set([
    ...def.fields,
    ...def.groupBy,
    ...(def.sortBy ? [def.sortBy] : []),
    ...conditionsOf(def).map((c) => c.field),
  ]);

/** Hodnota pro podmínku, když ji tabulka ukazuje zkráceně (jen číslo místnosti). */
const fullRow = (row: ScheduleRow, key: string): ScheduleRow => {
  const full = row[`${FILTER_CELL}${key}`];
  return full === undefined ? row : { [key]: full };
};

/** Splní řádek všechny podmínky výkazu? */
export function rowPasses(source: ScheduleSourceDef, def: ScheduleDef): (row: ScheduleRow) => boolean {
  const list = conditionsOf(def).map((c) => ({ c, field: source.fields.find((f) => f.key === c.field) }));
  return (row) => list.every(({ c, field }) => meetsCondition(fullRow(row, c.field), c, field));
}

/** Řádky výkazu po všech filtrech i podmínkách (nezaokrouhlené, neseřazené). */
export function filteredRows(m: Model, source: ScheduleSourceDef, def: ScheduleDef): ScheduleRow[] {
  const rows = source.rows(m, def);
  return source.ownConditions || !conditionsOf(def).length ? rows : rows.filter(rowPasses(source, def));
}

/** Podmínky slovy: „Podlaží je 1.NP a Tloušťka je větší než 200 mm“. */
export const conditionsText = (source: ScheduleSourceDef, def: ScheduleDef): string =>
  conditionsOf(def)
    .map((c) =>
      fieldConditionText(
        c,
        source.fields.find((f) => f.key === c.field),
      ),
    )
    .join(' a ');

/** Hodnoty pole `key`, které v projektu jsou (bez ohledu na podmínky výkazu); model stejný jako pro tabulku. */
export function conditionValues(
  m: Model,
  source: ScheduleSourceDef,
  def: ScheduleDef,
  key: string,
): string[] {
  const field = conditionFields(source).find((f) => f.key === key);
  if (!field) return [];
  const { conditions: _c, ...filter } = def.filter;
  // Pole se spočítá, i když ho výkaz neukazuje.
  const parts = withoutExcludedParts(usableModel(m));
  const rows = source.rows(parts, { ...def, filter, groupBy: [...def.groupBy, key] });
  return distinctValues(
    rows.filter((r) => !r[HEAD_CELL]).map((r) => fullRow(r, key)),
    field,
  );
}
