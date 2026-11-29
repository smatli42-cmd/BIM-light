// Migrace projektu 51 → 52 (okna a dveře, etapa 4): typy oken a dveří (zatím žádné – vznikají ze šablon)
// a výchozí „Výpis oken a dveří“. Otvory zůstávají prázdné, dokud jim uživatel nepřiřadí okno / dveře.
import { WINDOWS_SCHEDULE } from '../schedule/defaults.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export function projectV51toV52(data: Obj): Obj {
  const schedules = isObj(data['schedules']) ? data['schedules'] : {};
  return {
    ...data,
    windowTypes: isObj(data['windowTypes']) ? data['windowTypes'] : {},
    schedules: schedules[WINDOWS_SCHEDULE.id]
      ? schedules
      : { ...schedules, [WINDOWS_SCHEDULE.id]: WINDOWS_SCHEDULE },
  };
}
