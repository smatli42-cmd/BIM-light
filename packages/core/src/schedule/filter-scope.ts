// Filtr výkazu v jiném modelu (šablona, převzetí nastavení): zůstanou jen podlaží, která tam jsou. Výběr skříní,
// místností a pohledu patří prvkům zdroje – v modelu bez nich by výkaz zůstal navždy prázdný (RD-54). Totéž platí pro
// podmínku na místnost nebo skříň; podmínky na vlastnosti (tloušťka, odolnost, podlaží) dávají smysl i jinde.
import type { Id } from '../ids/index.ts';
import type { ScheduleFilter } from './types.ts';

/** Pole, jejichž hodnoty patří jednomu projektu. */
const OF_PROJECT: ReadonlySet<string> = new Set(['room', 'roomNumber', 'roomName', 'cabinet']);

export function filterFor(f: ScheduleFilter, hasStorey: (id: Id) => boolean): ScheduleFilter {
  const { cabinetIds: _c, roomIds: _r, viewId: _v, conditions, ...rest } = f;
  const kept = conditions?.filter((c) => !OF_PROJECT.has(c.field)) ?? [];
  return { ...rest, ...(kept.length && { conditions: kept }), storeyIds: f.storeyIds.filter(hasStorey) };
}

/** Filtr bez pohledu, který v modelu není (šablona s prvky, ale bez uložených pohledů). */
export function withoutView(f: ScheduleFilter, views: ReadonlySet<Id>): ScheduleFilter {
  if (!f.viewId || views.has(f.viewId)) return f;
  const { viewId: _v, ...rest } = f;
  return rest;
}
