// Čísla ve výkazech podle ručního výpočtu (schválné chyby 30. 12. 2026): délka soklu, výšky obkladu, čísla rovin
// střechy, podlaží oken a filtr pohledu v šabloně.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { computeSchedule, SCHEDULE_SOURCE_DEFS } from './compute.ts';
import { ROOM_FINISHES_SCHEDULE } from './defaults.ts';
import { withoutView } from './filter-scope.ts';
import { DEFAULT_FILTER, type ScheduleSource } from './types.ts';

const T = 'základ 8 / hlídání výkazů';

const rows = (f: Fixture, source: ScheduleSource) =>
  computeSchedule(f.model, {
    ...{ id: 'z', name: 'Kontrola', source, groupBy: [], itemize: true, sortBy: null, minOpeningArea: 0 },
    ...{ fields: SCHEDULE_SOURCE_DEFS[source].fields.map((x) => x.key), filter: DEFAULT_FILTER },
  })
    .rows.filter((r) => r.kind === 'item')
    .map((r) => r.cells);

/** Místnost 4 × 3 m se zónami úprav stěn zdola nahoru. */
function roomWith(zones: { typeId: string; top: number | null }[]) {
  const f = fixture();
  const shape = { a: vec(0, 0), b: vec(4000, 3000) };
  const [top = ''] = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    ...shape,
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
  f.run('covering.setZones', { roomId, zones });
  return { f, top, roomId };
}
const SKIRTING = { typeId: 'cov-skirting-tiles', top: 80 };
const PAINT = { typeId: 'cov-paint-white', top: null };
const TILES = 'cov-tiling-300x600';

describe(T, () => {
  it(`${T}: délka soklu = obvod místnosti bez dveří, ostatní povrchy délku nemají`, () => {
    const { f, top } = roomWith([SKIRTING, PAINT]);
    const total = () => {
      const all = rows(f, 'coverings').filter((r) => r['place'] === 'Stěny');
      const [skirting, other] = [true, false].map((s) =>
        all
          .filter((r) => (r['type'] === f.model.coveringTypes[SKIRTING.typeId]!.name) === s)
          .reduce((sum, r) => sum + Number(r['length']), 0),
      );
      return { skirting, other };
    };
    expect(total()).toEqual({ skirting: expect.closeTo(14, 6), other: 0 });
    f.run('opening.create', { wallId: top, offset: 1000, width: 900, height: 2100, sill: 0 });
    expect(total()).toEqual({ skirting: expect.closeTo(13.1, 6), other: 0 });
  });

  it.each([
    ['jedna výška', [{ typeId: TILES, top: 1500 }, PAINT], '1,50 m'],
    ['do stropu', [{ typeId: TILES, top: null }], 'do stropu'],
    ['bez obkladu', [PAINT], ''],
  ])(`${T}: výška obkladu ve výpisu úprav – %s`, (_name, zones, text) => {
    const { f } = roomWith(zones);
    const table = computeSchedule(f.model, f.model.schedules[ROOM_FINISHES_SCHEDULE.id]!);
    const key = table.columns.find((c) => c.label.toLowerCase().includes('výška obkladu'))?.key ?? '?';
    expect(table.rows.find((r) => r.kind === 'item')?.cells[key] ?? '').toBe(text);
  });

  it(`${T}: výkaz střech čísluje roviny od jedné`, () => {
    const f = fixture();
    f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 35, refOffset: 3000 },
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
    });
    expect(rows(f, 'roof-planes').map((r) => r['plane'])).toEqual([1, 2, 3, 4]);
  });

  it(`${T}: okno a dveře jsou ve svém podlaží`, () => {
    const { f, top } = roomWith([PAINT]);
    const name = f.model.storeys[f.storeyId]!.name;
    f.run('window.place', { wallId: top, template: 'dvere-1k', center: vec(1000, 0) });
    f.run('window.place', { wallId: top, template: 'okno-1k', center: vec(3000, 0) });
    expect([...rows(f, 'windows'), ...rows(f, 'doors')].map((r) => r['storey'])).toEqual([name, name]);
  });

  it(`${T}: šablona nechá výkazu pohled, který v ní je, neznámý vypustí`, () => {
    const filter = { ...DEFAULT_FILTER, viewId: 'v1' };
    expect(withoutView(filter, new Set(['v1']))).toEqual(filter);
    expect(withoutView(filter, new Set(['v2']))).toEqual(DEFAULT_FILTER);
    expect(withoutView(DEFAULT_FILTER, new Set())).toEqual(DEFAULT_FILTER);
  });
});
