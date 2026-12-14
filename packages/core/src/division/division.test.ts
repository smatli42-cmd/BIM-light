import { describe, expect, it } from 'vitest';
import { divideGrid, divideTarget, type Target } from './divide.ts';
import { mergeTargets, rebindDistance, removeDivider, unmergePart } from './edit.ts';
import { partRects, runLayout, type RunLayout } from './layout.ts';
import type { RunExtent } from './segments.ts';
import type { SurfaceDivision } from './types.ts';

/** Líc 3 000 × 2 600: sokl do 100, obklad do 2 100, malba ke stropu. */
const ext = (length = 3000): RunExtent => ({
  length,
  vb: 0,
  vt: 2600,
  bands: [
    { index: 0, typeId: 'sokl', v0: 0, v1: 100 },
    { index: 1, typeId: 'obklad', v0: 100, v1: 2100 },
    { index: 2, typeId: 'malba', v0: 2100, v1: 2600 },
  ],
});
const EMPTY: SurfaceDivision = { dividers: [], parts: [] };

const zoneTarget = (l: RunLayout, zone: number): Target => ({
  run: 0,
  owner: null,
  cells: l.grid.cells.flatMap((c, k) => (c.zone === zone && l.owner[k] === null ? [k] : [])),
});
const partTarget = (l: RunLayout, id: string): Target => ({
  run: 0,
  owner: id,
  cells: l.owner.flatMap((o, k) => (o === id ? [k] : [])),
});
const ok = <T>(r: T | string): T => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};

describe('navrh-deleni-ploch / buňky', () => {
  it('navrh-deleni-ploch / buňky z čar a zón: tři pásy zón, svislá čára přes obklad = čtyři buňky', () => {
    const l0 = runLayout(EMPTY, 0, ext());
    expect(l0.grid.cells.map((c) => c.key).sort()).toEqual(['z0+ z1-', 'z0-', 'z1+']);
    const r = ok(
      divideTarget(EMPTY, [ext()], zoneTarget(l0, 1), { dir: 'v', at: { from: 'start', d: 1000 } }),
    );
    expect(r.division.dividers[0]).toMatchObject({ id: 'd1', ends: ['zone:0', 'zone:1'] });
    const l = runLayout(r.division, 0, ext());
    expect(l.grid.cells).toHaveLength(4);
    expect(r.division.parts.map((p) => [p.id, p.typeId, p.cells])).toEqual([
      ['p1', 'obklad', ['d1- z0+ z1-']],
      ['p2', 'obklad', ['d1+ z0+ z1-']],
    ]);
  });

  it('navrh-deleni-ploch / podpisy stabilní při prodloužení stěny: čára od konce zůstane v koutě', () => {
    const l0 = runLayout(EMPTY, 0, ext());
    const r = ok(divideTarget(EMPTY, [ext()], zoneTarget(l0, 1), { dir: 'v', at: { from: 'end', d: 900 } }));
    const longer = runLayout(r.division, 0, ext(4500));
    expect(longer.grid.cells.map((c) => c.key).sort()).toEqual(
      runLayout(r.division, 0, ext())
        .grid.cells.map((c) => c.key)
        .sort(),
    );
    const box = partRects(longer, 'p2')[0];
    expect(box).toMatchObject({ u0: 3600, u1: 4500, v0: 100, v1: 2100 });
  });
});

describe('navrh-deleni-ploch / příklad uživatele', () => {
  const grid = () => {
    const l0 = runLayout(EMPTY, 0, ext());
    return ok(divideGrid(EMPTY, [ext()], zoneTarget(l0, 1), 2, 2)).division;
  };

  it('navrh-deleni-ploch / 2 × 2 = čtyři díly obkladu, každý jedna buňka', () => {
    const d = grid();
    expect(d.dividers).toHaveLength(2);
    expect(d.parts.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    const l = runLayout(d, 0, ext());
    expect(partRects(l, 'p1')).toEqual([{ u0: 0, u1: 1500, v0: 100, v1: 1100 }]);
    expect(partRects(l, 'p4')).toEqual([{ u0: 1500, u1: 3000, v0: 1100, v1: 2100 }]);
  });

  it('navrh-deleni-ploch / sloučení jen sousedních přes hranu: úhlopříčné díly ne, tři do L ano', () => {
    const d = grid();
    const l = runLayout(d, 0, ext());
    expect(mergeTargets(d, [ext()], [partTarget(l, 'p1'), partTarget(l, 'p4')])).toMatch(/sousedí hranou/);
    const r = ok(
      mergeTargets(
        d,
        [ext()],
        ['p1', 'p2', 'p3'].map((id) => partTarget(l, id)),
      ),
    );
    expect(r.removed.sort()).toEqual(['p2', 'p3']);
    const m = runLayout(r.division, 0, ext());
    expect(partRects(m, 'p1')).toHaveLength(3);
    expect(r.division.parts.map((p) => p.id)).toEqual(['p1', 'p4']);
    // Čára, která dělí L a čtvrtý díl, zůstane; žádná čára nezmizela (obě dělí p1 a p4).
    expect(r.division.dividers).toHaveLength(2);
  });

  it('navrh-deleni-ploch / smazání čáry: větší díl vyhraje, zrušení dílu uklidí čáry', () => {
    const d = grid();
    const r = ok(removeDivider(d, [ext()], 'd1'));
    expect(r.division.dividers.map((x) => x.id)).toEqual(['d2']);
    expect(r.division.parts).toHaveLength(2);
    const u1 = ok(unmergePart(r.division, [ext()], r.division.parts[0]?.id ?? ''));
    const u2 = ok(unmergePart(u1.division, [ext()], u1.division.parts[0]?.id ?? ''));
    expect(u2.division).toEqual(EMPTY);
  });

  it('navrh-ovladani-vykresu-obkladu / panel výběru: změna vazby čáry nechá čáru na místě', () => {
    const v = { id: 'd1', dir: 'v', at: { from: 'start', d: 1200 }, ends: ['edge', 'edge'] } as const;
    expect(rebindDistance(v, ext(), 'end')).toBe(1800);
    expect(rebindDistance({ ...v, at: { from: 'end', d: 1800 } }, ext(), 'start')).toBe(1200);
    const h = { id: 'd2', dir: 'h', at: { from: 'floor', d: 900 }, ends: ['edge', 'edge'] } as const;
    expect(rebindDistance(h, ext(), 'ceiling')).toBe(1700);
  });
});
