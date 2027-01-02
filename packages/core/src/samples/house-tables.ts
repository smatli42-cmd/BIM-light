// Ukázkový dům: Výpis místností má styl Tmavé záhlaví (docs/STAV-styly-tabulek.md). Ostatní výkazy domu zůstávají bez
// stylu, takže je vidět rozdíl. Žádný prvek nevznikne, id ostatních se neposunou.
import type { SampleContext } from './types.ts';

export function houseTables(c: SampleContext) {
  const rooms = Object.values(c.model.schedules).find((s) => s.source === 'rooms');
  if (rooms) c.run('schedule.setStyle', { scheduleIds: [rooms.id], styleId: 'tabulka-tmave-zahlavi' });
}
