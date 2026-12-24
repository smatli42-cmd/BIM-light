// Výkaz s prvkem vyloučeným z instance skupiny (skupiny-rozbor 8): vyloučený prvek se nepočítá, sousedy ale
// tvaruje dál jako ve výkrese – revize 2026-12-24 RV-19.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';
import type { ScheduleSource } from './types.ts';

type Fixture = ReturnType<typeof fixture>;

/** Řádky výkazu všech prvků zdroje (bez seskupení). */
function rows(f: Fixture, source: ScheduleSource, fields: string[]) {
  const [id = ''] = f.run('schedule.create', { source, name: 'Zkouška', fields, groupBy: [], itemize: true });
  const def = f.model.schedules[id]!;
  return computeSchedule(f.model, def)
    .rows.filter((r) => r.kind === 'item')
    .map((r) => r.cells);
}

/** Místnost 4 × 3 m; jižní stěna je ve skupině se stěnou stranou, takže ji jde vyloučit. */
function room() {
  const f = fixture();
  const c = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
  const walls = f.run('wall.chain', {
    ...{ storeyId: f.storeyId, typeId: f.type('Obvodová zateplená 465'), points: c, closed: true },
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
  const aside = f.line(vec(9000, 0), vec(9000, 4000));
  const [group = ''] = f.run('group.create', { memberIds: [walls[0], aside], name: 'S' });
  const exclude = (id: Id, groupId = group) => f.run('group.exclude', { groupId, memberIds: [id] });
  return { f, walls, roomId, exclude };
}

const by = (list: readonly Record<string, unknown>[]) => list.map((r) => JSON.stringify(r)).sort();

describe('revize 12-24 RV-19: vyloučený člen skupiny nemění ve výkazu sousedy', () => {
  it('revize 12-24 RV-19: sousední stěny drží délku, plochu i objem, ubude jen vyloučená', () => {
    const { f, walls, exclude } = room();
    const before = by(rows(f, 'walls', ['length', 'netArea', 'volume']));
    exclude(walls[0]!);
    const after = by(rows(f, 'walls', ['length', 'netArea', 'volume']));
    expect(after).toHaveLength(before.length - 1);
    const left = [...before];
    for (const r of after) {
      expect(left).toContain(r);
      left.splice(left.indexOf(r), 1);
    }
  });

  it('revize 12-24 RV-19: místnost u vyloučené stěny zůstane uzavřená se svou plochou', () => {
    const { f, walls, exclude } = room();
    const [before] = rows(f, 'rooms', ['area', 'check']);
    expect(before?.['area']).toBeGreaterThan(6);
    exclude(walls[0]!);
    expect(rows(f, 'rooms', ['area', 'check'])[0]).toEqual(before);
  });

  it('revize 12-24 RV-19: obklad vyloučené stěny se nepočítá, ostatních tří ano', () => {
    const { f, walls, roomId, exclude } = room();
    const typeId = Object.values(f.model.coveringTypes).find((t) => t.kind === 'tiling')!.id;
    f.run('covering.setZones', { roomId, zones: [{ top: null, typeId }] });
    const total = () => rows(f, 'coverings', ['area']).reduce((s, r) => s + Number(r['area']), 0);
    const before = total();
    expect(before).toBeGreaterThan(20);
    exclude(walls[0]!);
    // Jižní stěna je jedna ze dvou delších.
    expect(total()).toBeLessThan(before * 0.75);
    expect(total()).toBeGreaterThan(before * 0.6);
  });

  it('revize 12-24 RV-19: pozice trámů zůstanou jako ve výkrese', () => {
    const f = fixture();
    const beam = (y: number, x: number) =>
      f.run('beam.create', {
        ...{ storeyId: f.storeyId, role: 'beam' },
        ...{ start: { x: 0, y, z: 2500 }, end: { x, y, z: 2500 } },
      })[0]!;
    const list = [beam(0, 5000), beam(1000, 4000), beam(2000, 3000)];
    const read = () => rows(f, 'beams', ['position', 'pieceLength']).map((r) => JSON.stringify(r));
    const before = read();
    const [g = ''] = f.run('group.create', { memberIds: [list[0], list[1]], name: 'T' });
    f.run('group.exclude', { groupId: g, memberIds: [list[0]] });
    const after = read();
    expect(after).toHaveLength(2);
    for (const r of after) expect(before).toContain(r);
  });

  it('revize 12-24 RV-19: vyloučená podlaha není ve výpisu povrchů místnosti', () => {
    const { f, roomId, exclude } = room();
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'floor')!.id;
    const [slabId = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, roomId });
    const aside = f.line(vec(9000, 6000), vec(9000, 9000));
    const [g = ''] = f.run('group.create', { memberIds: [slabId, aside], name: 'P' });
    const floor = () => rows(f, 'rooms', ['floorBuildup'])[0]?.['floorBuildup'];
    expect(floor()).toBeTruthy();
    exclude(aside, g);
    expect(floor()).toBeTruthy();
    f.run('group.restore', { groupId: g });
    exclude(slabId, g);
    expect(floor() ?? '').toBe('');
  });

  it('revize 12-24 RV-19: střešní okno vyloučené střechy se nepočítá', () => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 35 },
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
    });
    const aside = f.line(vec(12000, 0), vec(12000, 4000));
    f.run('roofWindow.place', {
      roofId,
      point: vec(4000, 1500),
      template: 'stresni-kyvne-78x118',
      sill: 1500,
    });
    expect(rows(f, 'roof-windows', ['count'])).toHaveLength(1);
    const [g = ''] = f.run('group.create', { memberIds: [roofId, aside], name: 'K' });
    f.run('group.exclude', { groupId: g, memberIds: [roofId] });
    expect(rows(f, 'roof-windows', ['count'])).toHaveLength(0);
  });
});
