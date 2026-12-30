// Která nastavení výkazu na zdroj působí: okno výkazu ukazuje jen ta, která tabulku změní.
import type { ScheduleSource } from './types.ts';

/** Zdroje bez podlaží: výkresy, pozemky a situace patří celému projektu, legendu podhledů určuje pohled. */
const WHOLE_PROJECT: ReadonlySet<ScheduleSource> = new Set([
  'sheets',
  'plots',
  'site-legend',
  'site-limits',
  'ceiling-legend',
]);
/** Zdroje, jejichž řádky stav nemají: výkresy, situace, skupiny a legenda podhledů. */
const NO_STATUS: ReadonlySet<ScheduleSource> = new Set([...WHOLE_PROJECT, 'groups']);
/** Zdroje, které odečítají otvory z plochy. */
const LESS_OPENINGS: ReadonlySet<ScheduleSource> = new Set([
  'walls',
  'wall-layers',
  'slabs',
  'coverings',
  'ceilings',
]);

export const hasStoreyFilter = (source: ScheduleSource): boolean => !WHOLE_PROJECT.has(source);
export const hasStatusFilter = (source: ScheduleSource): boolean => !NO_STATUS.has(source);
export const hasOpeningLimit = (source: ScheduleSource): boolean => LESS_OPENINGS.has(source);
