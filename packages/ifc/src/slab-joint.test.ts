// Objem stěn a stropů v IFC = výkaz (základ 4): uložení stropu ve stěně, ostrov napojeného stropu, otvor
// v obloukové stěně – štěrk desky u pasu – revize 2026-12-24 RV-41,
// RV-64, RV-74, RV-75.
import { expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import {
  foundation,
  slabCutsByWalls,
  slabLevels,
  footingSlabCuts,
  wallLayerSlabCuts,
  type Model,
  type Slab,
} from '@bim-light/core';
import { polygonsArea } from '../../core/src/covering/polygon.ts';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample } from '../../core/src/samples/build.ts';
import { FOUNDATION } from '../../core/src/samples/scenes-zaklady.ts';
import { SLABS_SOURCE } from '../../core/src/schedule/source-slabs.ts';
import { vec } from '../../core/src/geometry/index.ts';
import { wallQuantities } from '../../core/src/schedule/quantities.ts';
import { putElements, removeElements } from '../../core/src/model/update.ts';
import { ceilingMeasures } from '../../core/src/slab-roof/solids.ts';
import { slabArea } from '../../core/src/slab/geometry.ts';
import { fixture } from '../../core/src/testing/fixture.ts';
import { height3000, plinthType } from '../../core/src/testing/stacked-wall.ts';
import { exportIfc } from './export.ts';
import { ifcReader } from './testing.ts';

type Fixture = ReturnType<typeof fixture>;

async function volumes(m: Model, type: number): Promise<(id: string) => number> {
  const ifc = (await ifcReader())(exportIfc(m));
  const by = ifc.byGlobalId(type);
  const out = new Map([...by].map(([id, e]) => [id, ifc.body(Number(e.expressID)).volume / 1e9]));
  ifc.close();
  return (id) => out.get(id) ?? Number.NaN;
}
const wanted = (f: Fixture, id: string) => wallQuantities(f.model, f.wall(id), 0).volume;

/** Dům 6 × 4 m ze zateplených stěn 6 m vysokých; strop leží uvnitř výšky stěn. */
function house() {
  const f = fixture();
  const c = [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)];
  const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 6000 } };
  const typeId = f.type('Obvodová zateplená 465');
  const walls = f.run('wall.chain', { storeyId: f.storeyId, typeId, points: c, closed: true, height });
  const slabType = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
  const rect = { a: vec(0, 0), b: vec(6000, 4000) };
  const [slab = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId: slabType, rect, topOffset: 3000 });
  return { f, walls, slab };
}

it('revize 12-24 RV-41: strop uložený ve stěně není v IFC stěny podruhé', async () => {
  const { f, walls, slab } = house();
  const cut = walls.some((w) => [0, 1, 2].some((i) => wallLayerSlabCuts(f.model, w, i).length));
  expect(cut, 'strop je ve stěně uložený').toBe(true);
  const wall = await volumes(f.model, WebIFC.IFCWALL);
  for (const w of walls) expect.soft(wall(w)).toBeCloseTo(wanted(f, w), 2);
  const slabs = await volumes(f.model, WebIFC.IFCSLAB);
  const s = f.model.elements[slab] as Slab;
  expect(slabs(slab)).toBeLessThanOrEqual((slabArea(s) * 250) / 1e9 + 0.001);
  if (!slabCutsByWalls(f.model, slab).length) expect(slabs(slab)).toBeCloseTo((slabArea(s) * 250) / 1e9, 2);
});

it('revize 12-24 RV-41: i stěna připojená ke střeše je v IFC bez uloženého stropu', async () => {
  const { f, walls } = house();
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(0, 0), b: vec(6000, 4000) },
    shape: 'gable',
    slope: 35,
    refOffset: 4500,
  });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  expect(f.wall(walls[0]!).roofAttach).toBeTruthy();
  const wall = await volumes(f.model, WebIFC.IFCWALL);
  for (const w of walls) expect.soft(wall(w)).toBeCloseTo(wanted(f, w), 2);
});

it('revize 12-24 RV-64: ostrov ve stropu napojeném na střechu je díra i v IFC', async () => {
  const f = fixture();
  const box = (x0: number, y0: number, x1: number, y1: number) => {
    const c = [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)];
    c.forEach((a, i) => f.line(a, c[(i + 1) % 4]!));
  };
  box(0, 0, 10000, 8000);
  box(4000, 3000, 6000, 5000);
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 2000) });
  const typeId = 'slab-type-ceiling-attic';
  const slab = { storeyId: f.storeyId, typeId, roomId, topOffset: 2000, slabFunction: 'ceiling' };
  const [slabId = ''] = f.run('slab.create', slab);
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
    shape: 'gable',
    slope: 45,
    overhang: 0,
    refOffset: 0,
  });
  f.run('slab.joinRoof', { slabId, roofId });
  const slabs = await volumes(f.model, WebIFC.IFCSLAB);
  const want = ceilingMeasures(f.model, f.model.elements[slabId] as Slab)!.volume / 1e9;
  expect(slabs(slabId)).toBeCloseTo(want, 2);
});

it('revize 12-24 RV-75: okno v obloukové stěně ubere ve výkazu výseč, stejně jako v IFC', async () => {
  for (const referenceLine of ['face', 'axis', 'opp-face']) {
    const f = fixture();
    const [w = ''] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Obvodová zateplená 465'),
      path: { kind: 'arc', start: vec(6000, 0), end: vec(0, 0), bulge: 1 },
      referenceLine,
    });
    f.run('opening.create', { wallId: w, offset: 1500, width: 1500, height: 1500, sill: 900 });
    const wall = await volumes(f.model, WebIFC.IFCWALL);
    const want = wanted(f, w);
    expect.soft(Math.abs(wall(w) - want) / want, referenceLine).toBeLessThan(0.005);
  }
});

it('revize 12-24 RV-41: vyloučený strop nenechá ve stěně díru, vyloučená stěna neořízne strop', async () => {
  const { f, walls, slab } = house();
  const other = f.line(vec(9000, 0), vec(9000, 4000));
  const [g] = f.run('group.create', { memberIds: [slab, other], name: 'Strop' });
  f.run('group.exclude', { groupId: g, memberIds: [slab] });
  const wall = await volumes(f.model, WebIFC.IFCWALL);
  const full = removeElements(f.model, [slab]);
  for (const w of walls) expect.soft(wall(w)).toBeCloseTo(wallQuantities(full, f.wall(w), 0).volume, 2);
});

it('revize 12-24 RV-74: štěrk desky v IFC i ve výkazu končí u líce pasu jako ve 3D', async () => {
  const m = buildSample(FOUNDATION, sequentialIds());
  const slab = Object.values(m.elements).find(
    (e): e is Slab => e.category === 'slab' && footingSlabCuts(m, e).length > 0,
  )!;
  const layers = m.compositions[m.slabTypes[slab.typeId]!.compositionId]!.layers;
  // Ručně: každá vrstva = plocha desky × tloušťka, štěrk bez půdorysu pasů ve své výšce (pasy bez průniků).
  const cut = foundation(m)
    .flatMap((x) => x.bodies)
    .reduce((v, b) => {
      let z = slabLevels(m, slab).bottom;
      return layers.reduce((w, l) => {
        const [z0, z1] = [z, (z += l.thickness)];
        const h = Math.min(b.z1, z1) - Math.max(b.z0, z0);
        return h > 0 && l.function !== 'core' ? w + polygonsArea(b.shape) * h : w;
      }, v);
    }, 0);
  expect(cut / 1e9).toBeGreaterThan(1);
  const want = (slabArea(slab) * slabLevels(m, slab).thickness - cut) / 1e9;
  const slabs = await volumes(m, WebIFC.IFCSLAB);
  expect.soft(slabs(slab.id)).toBeCloseTo(want, 2);
  const def = {
    ...Object.values(m.schedules).find((d) => d.source === 'slabs')!,
    itemize: true,
    groupBy: [],
  };
  const rows = SLABS_SOURCE.rows(m, def).map((r) => Number(r['volume']));
  expect.soft(rows.some((v) => Math.abs(v - want) < 0.01)).toBe(true);
});

/** Strop do T pod valbou se spodním lícem `bottom` mm nad okapem; `shaft` = šachta v místnosti. */
function ceilingT(bottom: number, shaft = false) {
  const f = fixture();
  const outline = [
    ...[vec(0, 0), vec(5000, 0), vec(5000, -5000), vec(11000, -5000)],
    ...[vec(11000, 0), vec(16000, 0), vec(16000, 8000), vec(0, 8000)],
  ];
  const [roofId] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 45 },
    ...{ overhang: 0, refOffset: 0, outline },
  });
  const [slab = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: 'slab-type-ceiling-attic', outline, slabFunction: 'ceiling' },
    topOffset: bottom + 214,
  });
  f.run('slab.joinRoof', { slabId: slab, roofId });
  const s = f.model.elements[slab] as Slab;
  const hole = [vec(7000, 3500), vec(9000, 3500), vec(9000, 4500), vec(7000, 4500)];
  const m = shaft ? putElements(f.model, [{ ...s, holes: [hole] }]) : f.model;
  return { m, slab, want: ceilingMeasures(m, m.elements[slab] as Slab)!.volume / 1e9 };
}

it.each([2000, 3000])(
  'revize 12-24 RV-71: strop do T pod valbou (spodní líc %i mm nad okapem) má v IFC objem výkazu',
  async (bottom) => {
    const { m, slab, want } = ceilingT(bottom);
    expect(want).toBeGreaterThan(4);
    const slabs = await volumes(m, WebIFC.IFCSLAB);
    expect(Math.abs(slabs(slab) - want) / want).toBeLessThan(0.005);
  },
);

it('revize 12-24 RV-71: šachta přes dílky stropu nemá v IFC uvnitř plochy – vrstva je jedna síť', async () => {
  const { m, slab, want } = ceilingT(3000, true);
  const slabs = await volumes(m, WebIFC.IFCSLAB);
  expect(Math.abs(slabs(slab) - want) / want).toBeLessThan(0.005);
  expect(exportIfc(m).match(/=IFCTRIANGULATEDFACESET\(/gi)).toHaveLength(3);
});

it('fronta R1225-2: deska přes hranici soklu a hlavního pásu má v IFC stejný objem jako ve výkazu', async () => {
  const f = fixture();
  f.line(vec(0, 0), vec(6000, 0), { typeId: plinthType(f), height: height3000(f) });
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
  const rect = { a: vec(1000, -2000), b: vec(5000, 2000) };
  const [slab = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset: 400 });
  // 4 m × (4 m × 260 mm − sokl 160 × 150 mm − hlavní pás 100 × 170 mm)
  expect((await volumes(f.model, WebIFC.IFCSLAB))(slab)).toBeCloseTo(3.996, 4);
});
