// Bourané ve výkazech (docs/akceptace-po-kontrolach-2026-12-30.md, B1): nový výkaz počítá stávající a nové, dřív
// založený čísla nemění a za názvem má „včetně bouraných“. Rekonstrukce je vymyšlená, míry podle zkušební stavby 2.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { composeSheet } from '../sheet/compose.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';
import { ROOMS_SCHEDULE } from './defaults.ts';
import { hasStatusFilter } from './source-scope.ts';
import { DEFAULT_FILTER, NEW_FILTER, SCHEDULE_SOURCES, type ScheduleFilter } from './types.ts';

const T = 'návrhy 12-30 / B1';
const NOTE = 'včetně bouraných';

/** Pokoj 24,71 m² zůstává; vedle něj se příčka mezi 11,88 a 11,33 m² bourá a nová dělí 7,48 a 15,62 m². */
function rebuilt(): Fixture {
  const f = fixture();
  const box = (x: number, w: number, h: number) =>
    f.run('wall.chain', {
      ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300'), status: 'existing', closed: true },
      points: [vec(x, 0), vec(x, h), vec(x + w, h), vec(x + w, 0)],
    });
  const room = (x: number, y: number, status: string) =>
    f.run('room.create', { storeyId: f.storeyId, point: vec(x, y), status });
  box(0, 4942, 5000);
  box(10000, 4400, 5375);
  room(2000, 2000, 'existing');
  const partition = (y: number, type: string, status: string) =>
    f.line(vec(10000, y), vec(14400, y), { typeId: f.type(type), referenceLine: 'axis', status });
  partition(2750, 'Příčka 100', 'demolished');
  partition(3612.5, 'Příčka 125', 'new');
  room(12000, 1000, 'demolished');
  room(12000, 4500, 'demolished');
  room(12000, 1000, 'new');
  room(12000, 4500, 'new');
  return f;
}

function table(f: Fixture, id: string) {
  const def = f.model.schedules[id];
  if (!def) throw new Error(id);
  return computeSchedule(f.model, def);
}
const totalArea = (f: Fixture, id: string) =>
  table(f, id).rows.find((r) => r.kind === 'total')?.cells['area'];
const make = (f: Fixture, extra: Record<string, unknown> = {}) =>
  f.run('schedule.create', { name: 'Tabulka místností', source: 'rooms', ...extra })[0] as string;
/** Výkaz, jaký zakládala vydání 1–3: bez filtru stavu. */
const makeOld = (f: Fixture, extra: Record<string, unknown> = {}) =>
  make(f, { filter: { statuses: [] }, ...extra });

describe(T, () => {
  it(`${T}: rekonstrukce – nový výpis místností 47,81 m²; dosavadní 71,02 m² s „včetně bouraných“`, () => {
    const f = rebuilt();
    const [now, old] = [make(f), makeOld(f)];
    expect(totalArea(f, now)).toBe(47.81);
    expect(table(f, now).nameNote).toBeUndefined();
    expect(totalArea(f, old)).toBe(71.02);
    expect(table(f, old).nameNote).toBe(NOTE);
    expect(totalArea(f, ROOMS_SCHEDULE.id)).toBe(47.81);
  });

  it(`${T}: předvolbu mají výkazy nového projektu i nově založené, kde stav je; zadaný filtr platí`, () => {
    const f = fixture();
    for (const d of Object.values(f.model.schedules)) expect(d.filter).toEqual(NEW_FILTER);
    const filterOf = (id: string) => f.model.schedules[id]?.filter as ScheduleFilter;
    for (const source of SCHEDULE_SOURCES) {
      const statuses = filterOf(make(f, { source })).statuses;
      expect([source, statuses]).toEqual([source, hasStatusFilter(source) ? ['existing', 'new'] : []]);
    }
    const storeyIds = [f.storeyId];
    expect(filterOf(make(f, { filter: { storeyIds } }))).toEqual({ ...NEW_FILTER, storeyIds });
    expect(filterOf(makeOld(f))).toEqual(DEFAULT_FILTER);
  });

  it(`${T}: dosavadní výkaz bez bouraných prvků nemá poznámku a tabulka je shodná`, () => {
    const f = fixture();
    f.line(vec(0, 0), vec(4000, 0));
    f.line(vec(0, 5000), vec(4000, 5000), { status: 'existing' });
    for (const source of SCHEDULE_SOURCES) {
      const { id: _a, ...old } = table(f, makeOld(f, { source }));
      const { id: _b, ...now } = table(f, make(f, { source }));
      expect(old).toEqual(now);
      expect(old).not.toHaveProperty('nameNote');
    }
  });

  it(`${T}: výkaz jen s bouráním má jen bourané a poznámku ne; se všemi stavy ji má`, () => {
    const f = rebuilt();
    const only = make(f, { filter: { statuses: ['demolished'] } });
    expect(totalArea(f, only)).toBe(23.21);
    expect(table(f, only).nameNote).toBeUndefined();
    const all = make(f, { filter: { statuses: ['existing', 'demolished', 'new'] } });
    expect(table(f, all).nameNote).toBe(NOTE);
    // Skladba jen z bourané příčky do nové legendy nepatří; do dosavadní ano.
    const types = (id: string) => table(f, id).rows.map((r) => r.cells['type']);
    expect(types(make(f, { source: 'wall-types' }))).not.toContain('Příčka 100');
    const legend = makeOld(f, { source: 'wall-types' });
    expect(types(legend)).toContain('Příčka 100');
    expect(table(f, legend).nameNote).toBe(NOTE);
  });

  it(`${T}: na výkresu je poznámka v řádku názvu a tabulka se neposune`, () => {
    const f = rebuilt();
    const old = makeOld(f, { source: 'walls', fields: ['type', 'length'] });
    const [sheetId = ''] = f.run('sheet.placeSchedule', { scheduleId: old });
    const placed = () => composeSheet(f.model, sheetId)?.drawings[0];
    const before = placed();
    expect(before?.title?.text).toBe(`Tabulka místností – ${NOTE}`);
    // Stejná tabulka bez poznámky: bouraná příčka přepnutá na stávající.
    const gone = Object.values(f.model.elements).find((w) => w.status === 'demolished');
    f.run('wall.setProperties', { wallIds: [gone?.id], status: 'existing' });
    const after = placed();
    expect(after?.title?.text).toBe('Tabulka místností');
    expect(before?.rect).toEqual(after?.rect);
    expect(before?.content).toEqual(after?.content);
    expect(before?.title?.at).toEqual(after?.title?.at);
  });

  it(`${T}: dosavadní výkaz bez bouraných má na výkresu název i tabulku shodnou na bod`, () => {
    const f = fixture();
    f.line(vec(0, 0), vec(4000, 0));
    f.line(vec(0, 5000), vec(4000, 5000), { status: 'existing' });
    const onSheet = (scheduleId: string) => {
      const [sheetId = ''] = f.run('sheet.placeSchedule', { scheduleId });
      const d = composeSheet(f.model, sheetId)?.drawings[0];
      const own = JSON.stringify([d?.rect, d?.title, d?.content]);
      return own.replaceAll(scheduleId, 'VÝKAZ');
    };
    const walls = { source: 'walls', fields: ['type', 'length'] };
    const old = onSheet(makeOld(f, walls));
    expect(old).toContain('"text":"Tabulka místností"');
    expect(old).toBe(onSheet(make(f, walls)));
  });

  it(`${T}: výpis podhledů na nový list má předvolbu, už založený si filtr nechá`, () => {
    const f = rebuilt();
    const roomId = Object.values(f.model.rooms).find((r) => r.status === 'existing')?.id;
    f.run('ceiling.create', { roomId });
    const lists = () => Object.values(f.model.schedules).filter((d) => d.source === 'ceilings');
    const viewId = Object.values(f.model.views).find((v) => v.kind === 'ceiling')?.id;
    const [sheetId] = f.run('ceiling.createSheet', { viewId });
    expect(lists().map((d) => d.filter.statuses)).toEqual([NEW_FILTER.statuses]);
    f.run('schedule.update', { scheduleId: lists()[0]?.id, filter: { statuses: [] } });
    f.run('sheet.delete', { sheetId });
    f.run('ceiling.createSheet', { viewId });
    expect(lists().map((d) => d.filter.statuses)).toEqual([[]]);
  });
});
