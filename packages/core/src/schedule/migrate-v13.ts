// Migrace projektu 13 → 14 (plán stěn Z8): typy stěn dostanou značku (S1, S2… v pořadí typů) a projekt
// výchozí výkazy (výkaz stěn, výkaz materiálů, legenda skladeb).
import { WINDOWS_SCHEDULE_V52 } from '../window/migrate-v51.ts';
import { defaultSchedules } from './defaults.ts';

type Obj = Record<string, unknown>;

/** Výkazy přidané později vlastní migrací (krok 13 je nesmí přidat – zmrazený výsledek, revize 03-3). */
const LATER: ReadonlySet<string> = new Set([
  'schedule-room-finishes',
  'schedule-footings',
  'schedule-roof-windows',
  'schedule-doors',
  'schedule-drains',
  'schedule-roof-planes',
  'schedule-roof-lines',
]);

const v14Schedules = () =>
  Object.fromEntries(
    Object.entries(defaultSchedules())
      .filter(([id]) => !LATER.has(id))
      .map(([id, def]) => [id, id === WINDOWS_SCHEDULE_V52.id ? WINDOWS_SCHEDULE_V52 : def]),
  );

export function projectV13toV14(data: Obj): Obj {
  const types = Object.entries((data['wallTypes'] ?? {}) as Record<string, Obj>);
  const marked = types.map(([id, t], i) => [id, { ...t, mark: t['mark'] ?? `S${i + 1}` }]);
  return {
    ...data,
    wallTypes: Object.fromEntries(marked),
    schedules: data['schedules'] ?? v14Schedules(),
  };
}
