// Oplechování atiky v klempířských prvcích (docs/akceptace-po-kontrolach-2026-12-30.md, A12).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { roofLineLengths } from '../roof-edge/report.ts';
import { allRoofs } from '../roof/queries.ts';
import { PARAPET_SCENE } from '../samples/scenes-atika.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';
import { computeSchedule } from './compute.ts';
import { ROOF_LINES_SCHEDULE } from './source-roofs.ts';
import type { ScheduleFilter } from './types.ts';

const T = 'návrhy 12-30 / A12';

function scene() {
  const f = fixture();
  PARAPET_SCENE.build(f as never);
  const walls = Object.values(f.model.elements).filter((e): e is Wall => e.category === 'wall' && !!e.coping);
  return { f, walls };
}
const table = (f: Fixture, itemize = false) =>
  computeSchedule(f.model, { ...ROOF_LINES_SCHEDULE, itemize }).rows.filter((r) => r.kind === 'item');
const lengths = (f: Fixture) => table(f, true).map((r) => Number(r.cells['length']));

describe(T, () => {
  it(`${T}: atika 12 × 8 m – oplechování 40,00 m, po stěnách 12 + 8 + 12 + 8`, () => {
    const { f } = scene();
    expect(lengths(f).sort((a, b) => a - b)).toEqual([8, 8, 12, 12]);
    const cells = { kind: 'atika', element: 'Oplechování atiky', count: 4, length: 40 };
    expect(table(f).map((r) => r.cells)).toEqual([cells]);
  });

  it(`${T}: stěna bez oplechování řádek nemá, oblouková, kde nejde, také ne`, () => {
    const { f, walls } = scene();
    f.run('wall.setCoping', { wallIds: [walls[0]!.id], coping: null });
    expect(lengths(f)).toHaveLength(3);
    const g = fixture();
    const id = g.line(vec(0, 0), vec(6000, 0));
    g.run('wall.setCoping', { wallIds: [id], coping: {} });
    expect(lengths(g)).toEqual([6]);
    g.run('wall.curve', { wallId: id, through: vec(3000, 1000) });
    expect(g.wall(id).coping).toBeTruthy();
    expect(lengths(g)).toEqual([]);
  });

  it(`${T}: atika 12 → 13 m má součet 42,00 m`, () => {
    const { f, walls } = scene();
    // Východní stěna ven o metr: jižní a severní se prodlouží s ní.
    const east = walls.find((w) => w.path.start.x > 11000 && w.path.end.x > 11000)!;
    f.run('wall.move', { wallIds: [east.id], vector: vec(1000, 0) });
    expect(table(f)[0]?.cells['length']).toBe(42);
  });

  it(`${T}: řádky šikmé střechy se nemění, bez oplechování ani s ním`, () => {
    const f = fixture();
    const rect = { a: vec(0, 0), b: vec(10000, 6000) };
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      slope: 40,
      rect,
      shape: 'hip',
    });
    const wall = f.line(vec(0, 9000), vec(4000, 9000));
    const plain = table(f, true).map((r) => r.cells);
    const round = (v: number) => Math.round(v * 100) / 100;
    const own = roofLineLengths(f.model, allRoofs(f.model)[0]!).map((l) => round(l.length));
    const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
    expect(sorted(lengths(f))).toEqual(sorted(own));
    f.run('wall.setCoping', { wallIds: [wall], coping: {} });
    const after = table(f, true).map((r) => r.cells);
    expect(after.filter((c) => c['kind'] !== 'atika')).toEqual(plain);
    expect(after).toHaveLength(plain.length + 1);
  });

  it(`${T}: filtr výkazu platí i pro oplechování – podlaží a stav`, () => {
    const { f, walls } = scene();
    const rows = (filter: Partial<ScheduleFilter>) =>
      computeSchedule(f.model, {
        ...ROOF_LINES_SCHEDULE,
        itemize: true,
        filter: { ...ROOF_LINES_SCHEDULE.filter, ...filter },
      }).rows.filter((r) => r.kind === 'item').length;
    expect(rows({ storeyIds: [walls[0]!.storeyId] })).toBe(4);
    expect(rows({ storeyIds: [f.storeyId] })).toBe(0);
    f.run('wall.setProperties', { wallIds: [walls[0]!.id], status: 'demolished' });
    expect(rows({ statuses: ['demolished'] })).toBe(1);
    expect(rows({ statuses: ['existing'] })).toBe(0);
    expect(rows({ statuses: ['existing', 'new'] })).toBe(3);
  });
});
