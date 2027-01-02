// Duplikovat výkaz v Obsahu a Upravit filtr z výkresu (docs/STAV-vykazy-filtry.md, Duplikovat 1, 5).
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { settingsShown } from '../../session/schedule-settings.ts';
import { Session } from '../../session/session.ts';
import { currentTab } from '../../session/tabs.ts';
import { contents } from '../../testing/contents.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { ids, must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { ContentLists } = await import('../content-list/ContentLists.tsx');
const { ScheduleRows } = await import('../sheet/ScheduleRows.tsx');
const { ScheduleInfo } = await import('../infopanel/ScheduleInfo.tsx');
const T = 'STAV-vykazy-filtry Duplikovat';

const sample = () => new Session(buildSample(must(findSample('filtry-vykazu')), sequentialIds()));
const named = (s: Session, name: string) => Object.values(s.model.schedules).find((d) => d.name === name);
const shown = (s: Session) => currentTab(s, must(s.windows[s.active]));

it(`${T} 1, 5: nabídka řádku › Duplikovat kopii otevře a název jde hned přepsat; Zpět ji zruší`, () => {
  const s = sample();
  const p = contents(panel(() => <ContentLists s={s} />));
  p.search('B Nábytek');
  p.more('open-schedule-B Nábytek');
  p.click('cl-duplicate');
  const copy = must(named(s, 'B Nábytek (2)'));
  expect(shown(s)).toMatchObject({ kind: 'schedule', id: copy.id });
  p.show();
  p.el('cl-rename-input').value = 'B Nábytek pracovny';
  p.fire('cl-rename-input', 'keydown', { key: 'Enter' });
  expect(s.model.schedules[copy.id]?.name).toBe('B Nábytek pracovny');
  s.undo();
  s.undo();
  expect(s.model.schedules[copy.id]).toBeUndefined();
  expect(named(s, 'B Nábytek')).toBeDefined();
});

it(`${T}: Upravit filtr u výkazu na výkresu a v info boxu otevře nastavení podmínek`, () => {
  const s = sample();
  const def = must(named(s, 'C Místnosti – kuchyň'));
  const sh = must(Object.values(s.model.sheets).find((x) => x.drawings[0]?.source.id === def.id));
  const rows = panel(() => <ScheduleRows s={s} sh={sh} d={must(sh.drawings[0])} />);
  expect(rows.text('sheet-schedule-filter')).toContain('Název je Kuchyň');
  rows.click('schedule-filter-edit');
  expect(shown(s)).toMatchObject({ kind: 'schedule', id: def.id });
  expect(settingsShown(s, s.active, def.id)).toBe(true);
  const info = panel(() => <ScheduleInfo s={s} d={def} />);
  if (!ids(info.root).includes('schedule-filter-edit')) info.click('ib-group-fi-head');
  expect(ids(info.root)).toContain('schedule-filter-edit');
});
