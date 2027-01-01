// Nový výkaz z Obsahu › Projekt (koncepce rozhraní, část 4 „výpisy“; plán stěn Z8): založí výkaz ze zvoleného zdroje
// a otevře ho v okně, ve kterém se pracuje.
import { FIXTURE_LIST, type ScheduleSource } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { showSettings } from '../../session/schedule-settings.ts';
import { openSchedule } from '../../session/section-windows.ts';

/** Názvy nových výkazů; název se tiskne jako nadpis na výkresu. */
const NAMES: Record<ScheduleSource, string> = {
  walls: 'Výkaz stěn',
  'wall-layers': 'Výkaz vrstev stěn',
  'ring-beams': 'Věnce',
  'wall-types': 'Legenda skladeb stěn',
  slabs: 'Výkaz desek',
  rooms: 'Tabulka místností',
  coverings: 'Výkaz povrchů',
  tiles: 'Výkaz dlaždic',
  beams: 'Výkaz trámů',
  groups: 'Výkaz skupin',
  stairs: 'Výkaz schodišť',
  'stair-parts': 'Výkaz dílů schodiště',
  'cabinet-parts': 'Kusovník nábytku',
  appliances: 'Výpis spotřebičů',
  sanitary: FIXTURE_LIST.name,
  drains: 'Výkaz vpustí',
  'roof-planes': 'Výkaz střešních rovin',
  'roof-lines': 'Výkaz střešních hran',
  sheets: 'Seznam výkresů',
  'electro-legend': 'Legenda elektro',
  plots: 'Výpis pozemků',
  'site-legend': 'Legenda situace',
  ceilings: 'Výpis podhledů',
  'ceiling-legend': 'Legenda podhledů',
  windows: 'Výpis oken',
  doors: 'Výpis dveří',
  'roof-windows': 'Výpis střešních oken',
  shading: 'Výpis stínění',
  furniture: 'Výpis nábytku',
  footings: 'Výkaz základů',
  'site-limits': 'Ochrany a omezení v místě',
};

/** Založí výkaz ze zdroje a otevře ho i s nastavením, kde se volí sloupce a filtr. */
export function newSchedule(s: Session, source: ScheduleSource) {
  const list = source === FIXTURE_LIST.source;
  const r = s.run('schedule.create', list ? { ...FIXTURE_LIST } : { name: NAMES[source], source });
  if (!r.ok || !r.created[0]) return;
  openSchedule(s, r.created[0]);
  showSettings(s, s.active, r.created[0], true);
}
