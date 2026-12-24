// Filtr výkazu v jiném modelu (šablona, převzetí nastavení): zůstanou jen podlaží, která tam jsou. Výběr skříní,
// místností a pohledu patří prvkům zdroje – v modelu bez nich by výkaz zůstal navždy prázdný (RD-54).
import type { Id } from '../ids/index.ts';
import type { ScheduleFilter } from './types.ts';

export function filterFor(f: ScheduleFilter, hasStorey: (id: Id) => boolean): ScheduleFilter {
  const { cabinetIds: _c, roomIds: _r, viewId: _v, ...rest } = f;
  return { ...rest, storeyIds: f.storeyIds.filter(hasStorey) };
}
