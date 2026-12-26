// Migrace projektu 51 → 52 (okna a dveře, etapa 4): typy oken a dveří (zatím žádné – vznikají ze šablon)
// a výchozí „Výpis oken a dveří“. Otvory zůstávají prázdné, dokud jim uživatel nepřiřadí okno / dveře.
import { DEFAULT_FILTER } from '../schedule/types.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Výkaz, jak ho zakládala tahle verze – od formátu 174 jsou výpisy dva (schedule/defaults.ts). */
export const WINDOWS_SCHEDULE_V52 = {
  id: 'schedule-windows',
  name: 'Výpis oken a dveří',
  source: 'windows',
  fields: 'mark kind type count size frame sill operation hand material hardware'.split(' '),
  groupBy: ['mark', 'type', 'size', 'sill', 'hand'],
  itemize: false,
  sortBy: 'mark',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

export function projectV51toV52(data: Obj): Obj {
  const schedules = isObj(data['schedules']) ? data['schedules'] : {};
  return {
    ...data,
    windowTypes: isObj(data['windowTypes']) ? data['windowTypes'] : {},
    schedules: schedules[WINDOWS_SCHEDULE_V52.id]
      ? schedules
      : { ...schedules, [WINDOWS_SCHEDULE_V52.id]: WINDOWS_SCHEDULE_V52 },
  };
}
