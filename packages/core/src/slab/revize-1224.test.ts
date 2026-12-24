// Nálezy revize 2026-12-24 u desek, ploch a materiálů (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { elementFaces, faceArea } from '../surface-pattern/faces.ts';
import { fixture } from '../testing/fixture.ts';
import { putElements } from '../model/update.ts';
import { slabArea } from './geometry.ts';
import { followSlabs } from './link.ts';
import { type Slab } from './types.ts';

describe('RV-64', () => {
  it('revize 12-24 RV-64: napojený strop místnosti s ostrovem: výkaz desek ostrov odečte', () => {
    const f = fixture();
    const box = (x0: number, y0: number, x1: number, y1: number) => {
      const c = [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)];
      c.forEach((a, i) => f.line(a, c[(i + 1) % 4]!));
    };
    box(0, 0, 10000, 8000);
    box(4000, 3000, 6000, 5000);
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 2000) });
    const [slabId] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: 'slab-type-ceiling-attic',
      roomId,
      topOffset: 2000,
      slabFunction: 'ceiling',
    });
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      shape: 'gable',
      slope: 45,
      overhang: 0,
      refOffset: 0,
      outline: [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)],
    });
    f.run('slab.joinRoof', { slabId, roofId });
    const r = f.editor.query('schedule.table', { scheduleId: 'schedule-slabs' });
    const row = (r as { data: { rows: { cells: Record<string, number> }[] } }).data.rows[0]!.cells;
    // Podhled 9,7 × 4,25 = 41,25 m² minus ostrov 2 × 2 m; vyjde 41,25.
    expect(row.netArea).toBeCloseTo(37.25, 1);
  });
});

describe('RV-68', () => {
  const L = (...p: [number, number][]) => p.map(([x, y]) => vec(x, y));
  it('revize 12-24 RV-68: deska místnosti: nový obrys mimo ostrov (šachta) zahodí ostrov, plocha je celý obrys', () => {
    const f = fixture();
    const box = (x0: number, y0: number, x1: number, y1: number) => {
      const c = L([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
      c.forEach((a, i) => f.line(a, c[(i + 1) % 4]!));
    };
    box(0, 0, 10000, 8000);
    box(4000, 3000, 6000, 5000);
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 2000) });
    const [slabId] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.slabTypes)[0],
      roomId,
    });
    f.run('slab.setOutline', { slabId, outline: L([500, 500], [3000, 500], [3000, 3000], [500, 3000]) });
    const s = f.model.elements[slabId!] as Slab;
    expect.soft(slabArea(s) / 1e6).toBeCloseTo(6.25, 2);
  });
});

describe('RV-69', () => {
  it('revize 12-24 RV-69: horní líc desky: plocha je bez otvoru v desce', () => {
    const f = fixture();
    const [slabId] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.slabTypes)[0],
      outline: [vec(0, 0), vec(4000, 0), vec(4000, 4000), vec(0, 4000)],
    });
    f.run('slabOpening.create', {
      storeyId: f.storeyId,
      outline: [vec(1000, 1000), vec(3000, 1000), vec(3000, 3000), vec(1000, 3000)],
    });
    const top = elementFaces(f.model, f.model.elements[slabId!]!)[0]!;
    expect(faceArea(top)).toBeCloseTo(12, 2);
  });
});

describe('RV-70', () => {
  const L = (...p: [number, number][]) => p.map(([x, y]) => vec(x, y));
  it('revize 12-24 RV-70: otvor, který se desky jen dotýká hranou, se odmítne na každé straně desky stejně', () => {
    const f = fixture();
    const typeId = Object.keys(f.model.slabTypes)[0];
    f.run('slab.create', {
      storeyId: f.storeyId,
      typeId,
      outline: L([0, 0], [4000, 0], [4000, 4000], [0, 4000]),
    });
    const at = (x: number) =>
      f.editor.execute('slabOpening.create', {
        storeyId: f.storeyId,
        outline: L([x, 500], [x + 1000, 500], [x + 1000, 1500], [x, 1500]),
      }).ok;
    expect({ vpravo: at(4000), vlevo: at(-1000) }).toEqual({ vpravo: false, vlevo: false });
  });
});

describe('RV-63', () => {
  it('revize 12-24 RV-63: smazání materiálu, který drží jen oplechování stěny', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(4000, 0));
    const src = Object.keys(f.model.materials)[0]!;
    const [mat] = f.run('material.duplicate', { materialId: src, name: 'Plech zkušební' });
    f.run('wall.setCoping', { wallIds: [w], coping: { materialId: mat } });
    expect(f.editor.execute('material.delete', { materialId: mat }).ok).toBe(false);
    const id = f.wall(w).coping?.materialId;
    expect(!id || !!f.model.materials[id]).toBe(true);
  });
});

describe('RD-92', () => {
  it('revize 12-24 RD-92: smazaná stěna nezůstane ve vazbě hrany, ani když tvar desky z vazeb spočítat nejde', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(5000, 0), vec(10000, 0));
    const [slabId] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.slabTypes)[0],
      outline: [vec(0, 0), vec(10000, 0), vec(10000, 4000), vec(0, 4000)],
    });
    const link = { wallIds: [a, b], reference: 'axis' as const, offset: 0, side: 1 as const };
    const s = f.model.elements[slabId!] as Slab;
    // Dvě sousední hrany na téže stěně: z vazeb by se roh složil na roh, deska drží poslední tvar.
    const before = putElements(f.model, [{ ...s, edges: [{ link }, { link }, { link }, {}] }]);
    const { [b]: _gone, ...elements } = before.elements;
    const after = followSlabs(before, { ...before, elements });
    const got = after.elements[slabId!] as Slab;
    expect(got.outline).toEqual(s.outline);
    expect(got.edges?.map((e) => e.link?.wallIds ?? [])).toEqual([[a], [a], [a], []]);
  });
});
