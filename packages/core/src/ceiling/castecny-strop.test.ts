// Výška podhledu v místnosti, kterou strop kryje jen zčásti (kontrola vydání 5, postřeh 3; STAV-podhledy 81): kde nad
// místem nic není, platí úroveň podlaží nad. Místnost 7,2 × 5,0 m, podlaží 3 000, strop nad x < 5 000 se spodkem 2 800.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { roomGeometry } from '../room/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { heightRange } from './check-height.ts';
import { solvedCeiling } from './solve.ts';
import { box, flat } from './testing.ts';

const P = 'STAV-podhledy 81 / strop jen nad částí';

function partial(outline: Vec2[] = box(-300, -300, 5000, 5300)) {
  const t = flat();
  const { storeyId } = t.f;
  const old = Object.values(t.f.model.elements).find((e) => e.category === 'slab') as Slab;
  t.f.run('selection.delete', { slabIds: [old.id] });
  t.f.run('slab.create', { storeyId, typeId: old.typeId, topOffset: old.topOffset, outline });
  const put = (at: { roomId: Id } | { points: Vec2[] }, clearHeight: number) =>
    t.f.editor.execute('ceiling.create', { ...('roomId' in at ? at : { ...at, storeyId }), clearHeight });
  const own = (r: ReturnType<typeof put>) => {
    if (!r.ok) throw new Error(r.error.message);
    return t.f.model.ceilings[r.created?.[0] as Id]!;
  };
  return { ...t, put, own };
}

describe(P, () => {
  it(`${P}: podhled vedle stropu jde až 30 mm pod podlaží, pod stropem dál 30 mm pod něj`, () => {
    const t = partial();
    const beside = { points: box(5200, 200, 7000, 4800) };
    expect(t.put(beside, 2971)).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining('2 970') },
    });
    const c = t.own(t.put(beside, 2900));
    expect(heightRange(t.f.model, c)?.max).toBe(2970);
    const s = solvedCeiling(t.f.model, c.id)!;
    expect(s.regions.map((r) => [r.bottom, polygonsArea(r.polygons) / 1e6])).toEqual([[2900, 1.8 * 4.6]]);
    expect(s.top).toBe(3000);
    const under = { points: box(200, 200, 4800, 4800) };
    expect(t.put(under, 2771)).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining('2 770') },
    });
    expect(t.put(under, 2770).ok).toBe(true);
  });

  it(`${P}: podhled celé místnosti výš než strop zůstane jen vedle něj a objem jde po částech`, () => {
    const t = partial();
    const c = t.own(t.put({ roomId: t.room().id }, 2900));
    const s = solvedCeiling(t.f.model, c.id)!;
    expect(s.regions.map((r) => polygonsArea(r.polygons) / 1e6)).toEqual([11]);
    // 5,0 × 5,0 × 2,8 + 2,2 × 5,0 × 2,9
    expect(roomGeometry(t.f.model, t.room()).volume / 1e9).toBeCloseTo(70 + 31.9, 6);
  });

  it(`${P}: otvor ve stropě ani spára u stěny mez nezvednou`, () => {
    const gap = partial(box(80, 80, 7120, 4920));
    const c = gap.own(gap.put({ roomId: gap.room().id }, 2700));
    expect(heightRange(gap.f.model, c)?.max).toBe(2770);
    const t = flat();
    const slabId = Object.values(t.f.model.elements).find((e) => e.category === 'slab')!.id;
    t.f.run('slabOpening.create', {
      ...{ storeyId: t.f.storeyId, slabIds: [slabId], outline: box(1000, 1000, 2000, 4000) },
    });
    const [id = ''] = t.f.run('ceiling.create', { roomId: t.room().id, clearHeight: 2700 });
    expect(heightRange(t.f.model, t.f.model.ceilings[id]!)?.max).toBe(2770);
  });
});
