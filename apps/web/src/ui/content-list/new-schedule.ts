// Nový výkaz z Obsahu › Projekt (koncepce rozhraní, část 4 „výpisy“; plán stěn Z8): založí výkaz ze zvoleného zdroje
// a otevře ho v okně, ve kterém se pracuje.
import { FIXTURE_LIST, type ScheduleSource } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { showSettings } from '../../session/schedule-settings.ts';
import { openSchedule } from '../../session/section-windows.ts';

/** Názvy výkazů, které mají zavedené jméno. */
const NAMES: Partial<Record<ScheduleSource, string>> = {
  windows: 'Výpis oken',
  doors: 'Výpis dveří',
  'roof-windows': 'Výpis střešních oken',
  furniture: 'Výpis nábytku',
  footings: 'Výkaz základů',
  'site-limits': 'Ochrany a omezení v místě',
};

/** Založí výkaz ze zdroje a otevře ho i s nastavením, kde se volí sloupce a filtr. */
export function newSchedule(s: Session, source: ScheduleSource) {
  const list = source === FIXTURE_LIST.source && flag('zarizovaci-predmety');
  const r = s.run(
    'schedule.create',
    list ? { ...FIXTURE_LIST } : { name: NAMES[source] ?? 'Nový výkaz', source },
  );
  if (!r.ok || !r.created[0]) return;
  openSchedule(s, r.created[0]);
  showSettings(s, s.active, r.created[0], true);
}
