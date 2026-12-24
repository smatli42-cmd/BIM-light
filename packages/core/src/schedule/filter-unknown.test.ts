// Filtr výkazu jen s podlažími, místnostmi a skříněmi, které v projektu jsou (revize 2026-12-24 RD-65).
import { expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

const R = 'revize 2026-12-24 RD-65';
const WHAT = [
  ['storeyIds', 'podlaží'],
  ['cabinetIds', 'skříň'],
  ['roomIds', 'místnost'],
] as const;

it.each(WHAT)(`${R}: výkaz odmítne neznámé id ve filtru (%s)`, (key, name) => {
  const f = fixture();
  const params = { source: 'furniture', name: 'Výpis' };
  const [scheduleId] = f.run('schedule.create', params);
  const before = f.model;
  const message = `Filtr výkazu: ${name} „nic“ neexistuje`;
  expect(() => f.run('schedule.create', { ...params, filter: { [key]: ['nic'] } })).toThrow(message);
  expect(() => f.run('schedule.update', { scheduleId, filter: { [key]: ['nic'] } })).toThrow(message);
  expect(f.model).toBe(before);
});

it(`${R}: platný a prázdný výběr projde; výkaz smazané skříně jde dál upravit`, () => {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: { x: 0, y: 0 }, width: 600, height: 720, depth: 560 };
  const [cab = ''] = f.run('cabinet.create', at);
  const filter = { storeyIds: [f.storeyId], cabinetIds: [cab], roomIds: [] };
  const [scheduleId = ''] = f.run('schedule.create', { source: 'cabinet-parts', name: 'Dílce', filter });
  f.run('selection.delete', { cabinetIds: [cab] });
  f.run('schedule.update', { scheduleId, name: 'Dílce 2', filter: { storeyIds: [] } });
  expect(f.model.schedules[scheduleId]).toMatchObject({ name: 'Dílce 2', filter: { storeyIds: [] } });
});
