// Ukázkový dům: Výpis dveří má styl Tmavé záhlaví (docs/STAV-styly-tabulek.md). Ostatní výkazy domu zůstávají bez
// stylu, takže je vidět rozdíl. Žádný prvek nevznikne, id ostatních se neposunou.
import type { SampleContext } from './types.ts';

export function houseTables(c: SampleContext) {
  const doors = Object.values(c.model.schedules).find((s) => s.source === 'doors');
  if (doors) c.run('schedule.setStyle', { scheduleIds: [doors.id], styleId: 'tabulka-tmave-zahlavi' });
}
