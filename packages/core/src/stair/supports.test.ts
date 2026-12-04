// Sloupek pod podestou a patky ocelového schodiště (katalog-schodiste 9b, etapa S5a; rozhodnutí S1 17).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { stairAllSolids } from './solids-all.ts';
import { stairChecks } from './checks.ts';

const K = 'katalog-schodiste 9b';

function steel() {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [typeId] = f.run('stairType.create', { from: 'bocni-schodnice' });
  const [id = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'L-landing',
    origin: vec(0, 0),
    direction: 90,
    turn: 'right',
    typeId,
    width: 900,
  });
  return Object.assign(f, { id });
}

const stairOf = (f: ReturnType<typeof steel>) => f.model.stairs[f.id]!;
const keys = (f: ReturnType<typeof steel>) => stairAllSolids(f.model, stairOf(f)).map((x) => x.key);
const zs = (f: ReturnType<typeof steel>, key: string) =>
  stairAllSolids(f.model, stairOf(f))
    .filter((x) => x.key.startsWith(key))
    .flatMap((x) => x.faces.flat().map((p) => p.z));

describe(`${K}: sloupek pod podestou (S5a)`, () => {
  it(`${K}: stair.addSupport bez bodu – sloupek pod vnějším rohem podesty, od terénu ke spodku rámu podesty`, () => {
    const f = steel();
    f.run('stair.addSupport', { stairId: f.id, footing: false });
    const s = stairOf(f);
    const g = stairGeometry(f.model, s);
    if (typeof g === 'string') throw new Error(g);
    const l = g.layout.landings[0]!;
    // Vnější roh: nejdál od konců ramen; osa 100 mm od obou hran podesty.
    const p = s.supports[0]!.point;
    const near = l.outline.filter((q) => Math.abs(q.x - p.x) <= 101 && Math.abs(q.y - p.y) <= 101);
    expect(near).toHaveLength(1);
    // Jekl 100/100/5 = čtyři stěny profilu; spodek na nástupu, vršek na spodku rámu (pochozí 40 + rám 150).
    expect(keys(f).filter((k) => /^support:1:\d$/.test(k))).toHaveLength(4);
    expect(Math.min(...zs(f, 'support:1:'))).toBeCloseTo(0, 6);
    expect(Math.max(...zs(f, 'support:1:'))).toBeCloseTo(l.z - 40 - 150, 6);
  });

  it(`${K}: patka sloupku a patka pod nástupem – betonové bloky, horní líc = spodek sloupku / nástup`, () => {
    const f = steel();
    f.run('stair.addSupport', { stairId: f.id, bottomOffset: 200, footing: true });
    f.run('stair.update', { stairId: f.id, startFooting: { length: 1100, width: 500, height: 150 } });
    expect(keys(f)).toEqual(expect.arrayContaining(['support:1:footing', 'footing:start']));
    expect(Math.max(...zs(f, 'support:1:footing'))).toBeCloseTo(-200, 6);
    expect(Math.min(...zs(f, 'support:1:footing'))).toBeCloseTo(-1000, 6);
    expect(Math.max(...zs(f, 'footing:start'))).toBeCloseTo(0, 6);
    expect(Math.min(...zs(f, 'footing:start'))).toBeCloseTo(-150, 6);
    const concrete = Object.values(f.model.materials).find((m) => m.source?.itemId === 'concrete')!.id;
    const block = stairAllSolids(f.model, stairOf(f)).find((x) => x.key === 'footing:start')!;
    expect(block.materialId).toBe(concrete);
    // Napříč ramenem 1100 (ramenem jde +y → x), ve směru výstupu 500 od 100 mm před první podstupnicí.
    const pts = block.faces.flat();
    expect(Math.max(...pts.map((q) => q.x)) - Math.min(...pts.map((q) => q.x))).toBeCloseTo(1100, 6);
    expect(Math.min(...pts.map((q) => q.y))).toBeCloseTo(-100, 6);
    expect(Math.max(...pts.map((q) => q.y))).toBeCloseTo(400, 6);
  });

  it(`${K}: profil z typů trámů (IPE 160) a úchop – posun sloupku, smazání`, () => {
    const f = steel();
    const [ipe] = f.run('beamType.create', {
      name: 'IPE 160',
      width: 82,
      height: 160,
      profile: { kind: 'ipe', tw: 5, tf: 7.4 },
    });
    f.run('stair.addSupport', { stairId: f.id, beamTypeId: ipe, footing: false });
    expect(keys(f).filter((k) => /^support:1:\d$/.test(k))).toHaveLength(3);
    const p = stairOf(f).supports[0]!.point;
    f.run('stair.updateSupport', { stairId: f.id, index: 0, point: { x: p.x + 50, y: p.y } });
    expect(stairOf(f).supports[0]!.point).toEqual({ x: p.x + 50, y: p.y });
    f.run('stair.deleteSupport', { stairId: f.id, index: 0 });
    expect(stairOf(f).supports).toEqual([]);
    expect(f.editor.execute('stair.deleteSupport', { stairId: f.id, index: 0 }).ok).toBe(false);
  });

  it(`${K}: typ trámu použitý sloupkem nejde smazat (kontrola rozdílu S5a)`, () => {
    const f = steel();
    const [ipe = ''] = f.run('beamType.create', { name: 'IPE 160', width: 82, height: 160 });
    f.run('stair.addSupport', { stairId: f.id, beamTypeId: ipe });
    expect(f.editor.execute('beamType.delete', { typeId: ipe }).ok).toBe(false);
    f.run('stair.deleteSupport', { stairId: f.id, index: 0 });
    expect(f.editor.execute('beamType.delete', { typeId: ipe }).ok).toBe(true);
  });

  it(`${K}: sloupek mimo schodiště nemá těleso a kontrola ho hlásí`, () => {
    const f = steel();
    f.run('stair.addSupport', { stairId: f.id, point: { x: 5000, y: -5000 }, footing: false });
    expect(keys(f).some((k) => k.startsWith('support:1:'))).toBe(false);
    const g = stairGeometry(f.model, stairOf(f));
    if (typeof g === 'string') throw new Error(g);
    expect(stairChecks(f.model, stairOf(f), g).find((c) => c.key === 'support')?.ok).toBe(false);
  });

  it(`${K}: přesun a zrcadlení schodiště posune i sloupek (díl schodiště jde s ním)`, () => {
    const f = steel();
    f.run('stair.addSupport', { stairId: f.id });
    const p = stairOf(f).supports[0]!.point;
    f.run('selection.move', { stairIds: [f.id], vector: { x: 1000, y: 500, z: 0 } });
    expect(stairOf(f).supports[0]!.point).toEqual({ x: p.x + 1000, y: p.y + 500 });
    const [copy] = f.run('selection.copy', { stairIds: [f.id], vector: { x: 3000, y: 0, z: 0 } });
    expect(f.model.stairs[copy!]!.supports[0]!.point).toEqual({ x: p.x + 4000, y: p.y + 500 });
  });
});

describe(`${K}: scéna schodiste-ocelove`, () => {
  it(`${K}: scéna má dvě ocelová schodiště se sloupkem, patkami a zábradlím`, () => {
    const m = buildSample(findSample('schodiste-ocelove')!, sequentialIds());
    const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9000) });
    const stairs = allStairs(ed.model);
    expect(stairs).toHaveLength(2);
    for (const s of stairs) {
      const k = stairAllSolids(ed.model, s).map((x) => x.key);
      expect(k).toEqual(expect.arrayContaining(['support:1:1', 'support:1:footing', 'footing:start']));
    }
    expect(Object.keys(ed.model.railings)).toHaveLength(4);
  });
});
