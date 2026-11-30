// Kusovník krovu pro tesaře (S4d; česká praxe – výpis řeziva u výkresu krovu: pozice, název, průřez, délka
// kusu, počet, celková délka a objem; Revit Structural Framing Schedule seskupený po Mark). Dvě výchozí
// definice výkazu obecným mechanismem (základ 8): po pozicích a souhrn řeziva po průřezech (objem m³).
import { DEFAULT_FILTER, type ScheduleDef } from './types.ts';

export const CUT_LIST_SCHEDULE: ScheduleDef = {
  id: 'schedule-beam-cut-list',
  name: 'Kusovník krovu',
  source: 'beams',
  fields: ['position', 'role', 'section', 'pieceLength', 'count', 'length', 'volume', 'material', 'status'],
  groupBy: ['position'],
  itemize: false,
  sortBy: null,
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

export const TIMBER_SECTIONS_SCHEDULE: ScheduleDef = {
  id: 'schedule-beam-sections',
  name: 'Řezivo po průřezech',
  source: 'beams',
  fields: ['section', 'material', 'count', 'length', 'volume'],
  groupBy: ['section', 'material'],
  itemize: false,
  sortBy: null,
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

type Obj = Record<string, unknown>;

/** Migrace projektu 57 → 58: projekt dostane Kusovník krovu a Řezivo po průřezech (chybějící doplní). */
export function projectV57toV58(data: Obj): Obj {
  const schedules = (data['schedules'] ?? {}) as Record<string, unknown>;
  const add = [CUT_LIST_SCHEDULE, TIMBER_SECTIONS_SCHEDULE].filter((s) => !schedules[s.id]);
  return { ...data, schedules: { ...schedules, ...Object.fromEntries(add.map((s) => [s.id, s])) } };
}
