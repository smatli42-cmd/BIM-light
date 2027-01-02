// Ukázkový dům: tabulka místností se stylem Tmavé záhlaví (docs/STAV-styly-tabulek.md). Ostatní výkazy domu zůstávají
// bez stylu, takže je vidět rozdíl. Volá se jako poslední, ať se neposunou id dřívějších prvků.
import type { SampleContext } from './types.ts';

export function houseTables(c: SampleContext) {
  const [scheduleId] = c.run('schedule.create', {
    ...{ source: 'rooms', name: 'Tabulka místností', groupBy: ['storey'] },
    fields: ['number', 'name', 'area'],
  });
  c.run('schedule.setStyle', { scheduleIds: [scheduleId], styleId: 'tabulka-tmave-zahlavi' });
}
