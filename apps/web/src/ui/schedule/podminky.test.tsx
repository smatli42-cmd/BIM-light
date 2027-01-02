// Podmínky filtru výkazu v nastavení (docs/STAV-vykazy-filtry.md 1, 3, 4): výběr údaje a hodnoty, druhá podmínka, odebrání.
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { ids, must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { ScheduleSettings } = await import('./ScheduleSettings.tsx');
const { ScheduleWindowView } = await import('./ScheduleWindowView.tsx');
const T = 'STAV-vykazy-filtry';

function open(name: string) {
  const s = new Session(buildSample(must(findSample('filtry-vykazu')), sequentialIds()));
  const id = must(Object.values(s.model.schedules).find((d) => d.name === name)).id;
  const conditions = () => s.model.schedules[id]?.filter.conditions;
  return { s, id, conditions };
}

it(`${T} 1: údaj a hodnota dvěma výběry, druhá podmínka číslem, koš odebere jednu`, () => {
  const { s, id, conditions } = open('B Nábytek');
  const p = panel(() => <ScheduleSettings s={s} def={must(s.model.schedules[id])} />);
  p.pick('schedule-condition-add', 'room');
  expect(conditions()).toBeUndefined();
  expect(p.text('schedule-condition-0-value')).toContain('1.02 Pracovna');
  p.pick('schedule-condition-0-value', '1.01 Kuchyň');
  const room = { field: 'room', op: 'is', value: '1.01 Kuchyň' };
  expect(conditions()).toEqual([room]);
  p.pick('schedule-condition-add', 'height');
  p.pick('schedule-condition-1-value', '1000');
  expect(conditions()).toEqual([room, { field: 'height', op: 'greater', value: 1000 }]);
  p.click('schedule-condition-0-off');
  expect(conditions()).toEqual([{ field: 'height', op: 'greater', value: 1000 }]);
});

it(`${T} 1: „není prázdné“ hodnotu nechce a platí hned`, () => {
  const { s, id, conditions } = open('B Nábytek');
  const p = panel(() => <ScheduleSettings s={s} def={must(s.model.schedules[id])} />);
  p.pick('schedule-condition-add', 'material');
  p.pick('schedule-condition-0-op', 'notEmpty');
  expect(conditions()).toEqual([{ field: 'material', op: 'notEmpty' }]);
  expect(ids(p.root)).not.toContain('schedule-condition-0-value');
});

it(`${T} 3, 4: „filtrováno“ u názvu a věta, čemu nic nevyhovuje`, () => {
  const { s, id } = open('A Nic nevyhovuje');
  const p = panel(() => <ScheduleWindowView s={s} index={s.active} scheduleId={id} cls="" />);
  expect(p.text('schedule-filtered')).toBe('filtrováno');
  expect(p.text('schedule-no-match')).toContain('Filtru nic nevyhovuje: Výška je větší než 5000 mm.');
  p.click('schedule-edit-filter');
  expect(ids(p.root)).toContain('schedule-condition-0');
});

it(`${T} 1: rozepsaná podmínka nepřejde do jiného výkazu a odmítnutá hodnota ji nezruší`, () => {
  const { s, id, conditions } = open('B Nábytek');
  const other = must(Object.values(s.model.schedules).find((d) => d.id !== id && d.source === 'walls')).id;
  let now = id;
  const p = panel(() => <ScheduleSettings s={s} def={must(s.model.schedules[now])} />);
  p.pick('schedule-condition-add', 'height');
  p.pick('schedule-condition-0-value', 'abc');
  expect(conditions()).toBeUndefined();
  expect(ids(p.root)).toContain('schedule-condition-0-value');
  now = other;
  p.show();
  expect(ids(p.root)).toContain('schedule-condition-add');
});

it(`${T} 1: změněné porovnání bez hodnoty řekne, co zatím platí`, () => {
  const { s, id } = open('B Nábytek');
  const p = panel(() => <ScheduleSettings s={s} def={must(s.model.schedules[id])} />);
  p.pick('schedule-condition-add', 'material');
  p.pick('schedule-condition-0-op', 'notEmpty');
  p.pick('schedule-condition-0-op', 'is');
  expect(p.text('schedule-condition-0-pending')).toContain('není prázdné');
});
