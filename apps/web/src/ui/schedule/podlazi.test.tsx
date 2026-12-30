// Zkušební stavby 7-5 a 7-2: výkaz jde myší omezit na podlaží a nový výkaz se jmenuje podle toho, co vypisuje.
import {
  buildSample,
  computeSchedule,
  findSample,
  SCHEDULE_SOURCES,
  sequentialIds,
  type ScheduleDef,
} from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';
import { ids, must } from '../../testing/tiny-dom.ts';
import { newSchedule } from '../content-list/new-schedule.ts';

installPanelDom();
const { ScheduleSettings } = await import('./ScheduleSettings.tsx');

const settings = (s: Session, id: string) =>
  panel(() => <ScheduleSettings s={s} def={must(s.model.schedules[id])} />);

it('zkušební stavby 7-5: legenda elektro jen pro jedno podlaží; odečet otvorů u ní není, u stěn ano', () => {
  const s = new Session(buildSample(must(findSample('dum')), sequentialIds()));
  const id = make(s, 'schedule.create', { source: 'electro-legend', name: 'Legenda' });
  const sum = () => JSON.stringify(computeSchedule(s.model, must(s.model.schedules[id])));
  const p = settings(s, id);
  expect(ids(p.root)).not.toContain('schedule-min-opening');
  const whole = sum();
  const first = must(Object.values(s.model.storeys).find((x) => x.name === '2.NP'));
  p.el(`schedule-storey-${first.id}`).checked = true;
  p.fire(`schedule-storey-${first.id}`, 'change');
  expect(s.model.schedules[id]?.filter.storeyIds).toEqual([first.id]);
  expect(sum()).not.toBe(whole);
  p.el(`schedule-storey-${first.id}`).checked = false;
  p.fire(`schedule-storey-${first.id}`, 'change');
  expect(sum()).toBe(whole);
  const walls = make(s, 'schedule.create', { source: 'walls', name: 'Stěny' });
  expect(ids(settings(s, walls).root)).toContain('schedule-min-opening');
  // Seznam výkresů podlaží nemá.
  const sheets = make(s, 'schedule.create', { source: 'sheets', name: 'Výkresy' });
  expect(ids(settings(s, sheets).root)).not.toContain('schedule-storeys');
});

it('zkušební stavby 7-2: každý nový výkaz má vlastní název podle zdroje', () => {
  const s = new Session();
  const before = new Set(Object.keys(s.model.schedules));
  for (const source of SCHEDULE_SOURCES) newSchedule(s, source);
  const made = Object.values(s.model.schedules).filter((d: ScheduleDef) => !before.has(d.id));
  expect(made).toHaveLength(SCHEDULE_SOURCES.length);
  expect(new Set(made.map((d) => d.name)).size).toBe(SCHEDULE_SOURCES.length);
  expect(made.map((d) => d.name)).not.toContain('Nový výkaz');
});
