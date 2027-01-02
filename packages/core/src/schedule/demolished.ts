// Poznámka k názvu výkazu, který vedle ostatních počítá i bourané prvky (návrhy 12-30, B1). Dřív založený výkaz
// bez filtru stavu tak čísla nezmění, jen je vidět, z čeho jsou.
import type { Model } from '../model/types.ts';
import { filteredRows } from './conditions.ts';
import type { ScheduleSourceDef } from './fields.ts';
import { hasStatusFilter } from './source-scope.ts';
import type { ScheduleDef } from './types.ts';

export const DEMOLISHED_NOTE = 'včetně bouraných';

/** Počítá výkaz bourané prvky a není to výkaz jen z nich? */
export function countsDemolished(m: Model, source: ScheduleSourceDef, def: ScheduleDef): boolean {
  const { statuses } = def.filter;
  const mixed = !statuses.length || (statuses.includes('demolished') && statuses.length > 1);
  if (!mixed || !hasStatusFilter(def.source)) return false;
  const only = { ...def, filter: { ...def.filter, statuses: ['demolished'] as const, onlyUsed: true } };
  return filteredRows(m, source, only).length > 0;
}
