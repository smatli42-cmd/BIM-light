// Výkazy proti geometrii (docs/revize/2026-12-29-vystupy.md): krátká verze pro CI, celé ukázky `node tools/kontrola-vystupu.mjs`.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  allWalls,
  buildSample,
  createCoreRegistry,
  createGlobalId,
  Editor,
  findSample,
  isStructural,
  SCHEDULE_SOURCE_DEFS,
  sequentialIds,
  wallQuantities,
  type Slab,
} from '@bim-light/core';
import { fixture } from '../../../core/src/testing/fixture.ts';
import { ifcReader } from '../testing.ts';
import { volumeProblems, wholeSchedule, type Reader } from './volumes.ts';

let read: Reader;
beforeAll(async () => {
  read = await ifcReader();
});

const SAMPLES = [
  'dum',
  'vikyr',
  'napojeni-sten',
  'strecha-podlazi',
  'steny-pasy',
  'plocha-strecha-p4',
  'zaluzie',
];

describe('základy 8: výkaz se rovná geometrii', () => {
  it.each(SAMPLES)('základy 8: objem stěn, desek a trámů ve výkazu = IFC = 3D – %s', (key) => {
    const s = findSample(key);
    if (!s) throw new Error(`chybí ukázka ${key}`);
    expect(volumeProblems(buildSample(s, sequentialIds()), read)).toEqual([]);
  });

  it('STAV-napojeni: nad korunou nižší stěny jde vyšší stěna celou délkou i ve výkazu a v IFC', () => {
    const f = fixture();
    const low = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const connections = [{ end: 'start', wallId: low, at: 'ATPATH' }];
    const typeId = f.type('Příčka 125');
    const make = (y: number) => f.line({ x: 2000, y: 0 }, { x: 2000, y }, { typeId, connections });
    // Příčka jde na tu stranu, kde má zeď tloušťku: končí na jejím líci 300 mm od osy kreslení.
    const id = [make(3000), make(-3000)].find((x) => wallQuantities(f.model, f.wall(x), 0).length < 2.9);
    if (!id) throw new Error('příčka se na zeď nenapojila');
    f.run('wall.setHeight', { wallIds: [low], height: { baseOffset: 0, top: { kind: 'height', value: 2000 } } }); // prettier-ignore
    const volume = 0.125 * (2.7 * 2 + 3 * 1);
    expect(wallQuantities(f.model, f.wall(id), 0).volume).toBeCloseTo(volume, 4);
    expect(volumeProblems(f.model, read)).toEqual([]);
  });

  it('základy 8: lehký strop podkroví protažený skrz zeď nemá ve výkazu objem, který patří zdi (V-12)', () => {
    const f = fixture();
    f.line({ x: 4000, y: -1000 }, { x: 4000, y: 5000 });
    const rect = { a: { x: 0, y: 0 }, b: { x: 8000, y: 4000 } };
    const typeId = 'slab-type-ceiling-attic';
    const [id] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset: 2200 });
    const t = f.model.compositions[f.model.slabTypes[typeId]!.compositionId]!;
    const thick = t.layers.reduce((s, l) => s + l.thickness, 0);
    const row = SCHEDULE_SOURCE_DEFS.slabs.rows(f.model, wholeSchedule('slabs'))[0];
    // 8 × 4 m bez pruhu zdiva 0,3 × 4 m.
    expect(id && Number(row?.volume)).toBeCloseTo((32 - 1.2) * (thick / 1000), 2);
    expect(volumeProblems(f.model, read)).toEqual([]);
  });

  it('základy 8: dva stropy přes sebe neuberou zdi totéž dvakrát (V-14)', () => {
    const f = fixture();
    const id = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'structure')?.id;
    const slab = (x0: number, x1: number, topOffset: number) =>
      f.run('slab.create', { storeyId: f.storeyId, typeId, rect: { a: { x: x0, y: -2000 }, b: { x: x1, y: 2000 } }, topOffset }); // prettier-ignore
    const free = wallQuantities(f.model, f.wall(id), 0).volume;
    slab(1000, 4000, 2000);
    const one = wallQuantities(f.model, f.wall(id), 0).volume;
    expect(one).toBeLessThan(free);
    // Druhý strop o 100 mm výš a o 1 m vedle; společný je pruh 2 m.
    slab(2000, 5000, 2100);
    const two = wallQuantities(f.model, f.wall(id), 0).volume;
    const thick = (free - one) / (3 * 0.3);
    expect(one - two).toBeCloseTo(0.3 * (3 * thick - 2 * (thick - 0.1)), 3);
    expect(volumeProblems(f.model, read)).toEqual([]);
  });

  it('základy 8: strop ve štítové zdi ubere jen zdivo, které v jeho výšce pod střechou je (V-14)', () => {
    const m = buildSample(findSample('vikyr')!, sequentialIds());
    const e = new Editor(m, { registry: createCoreRegistry(), newId: () => createGlobalId() });
    const slab = Object.values(m.elements).find((x) => x.category === 'slab' && isStructural(x))!;
    const storeyId = Object.values(m.elements).find((x) => x.category === 'wall' && x.roofAttach)!.storeyId;
    const rect = { a: { x: -315, y: -315 }, b: { x: 12315, y: 9315 } };
    const before = allWalls(m).map((w) => wallQuantities(m, w, 0).volume);
    const made = e.execute('slab.create', { storeyId, typeId: (slab as Slab).typeId, rect, topOffset: 3500 });
    expect(made.ok).toBe(true);
    expect(allWalls(e.model).map((w) => wallQuantities(e.model, w, 0).volume)).not.toEqual(before);
    expect(volumeProblems(e.model, read)).toEqual([]);
  });

  it('základy 8: okno přes rovinu střechy ubere štítové zdi jen část pod střechou', () => {
    const f = fixture();
    const wallIds = f.run('wall.rectangle', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: { x: 0, y: 0 }, b: { x: 6000, y: 8000 } }); // prettier-ignore
    const [roofId] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 1800 },
      rect: { a: { x: -300, y: -300 }, b: { x: 6300, y: 8300 } },
    });
    f.run('wall.attachRoof', { wallIds, roofId });
    const gable = wallIds.find((id) => f.wall(id).path.kind === 'line' && Math.abs(f.wall(id).path.end.y - f.wall(id).path.start.y) < 1)!; // prettier-ignore
    const free = wallQuantities(f.model, f.wall(gable), 0);
    f.run('opening.create', { wallId: gable, offset: 350, width: 1000, height: 2300, sill: 600 });
    const cut = wallQuantities(f.model, f.wall(gable), 0);
    const taken = free.volume - cut.volume;
    expect(taken).toBeGreaterThan(0.3);
    expect(taken).toBeLessThan(2.3 * 0.3 - 0.01);
    expect(free.netArea - cut.netArea).toBeCloseTo(taken / 0.3, 3);
    expect(volumeProblems(f.model, read)).toEqual([]);
  });
});
