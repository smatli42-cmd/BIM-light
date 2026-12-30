// Dělení ploch podle zákonů geometrie (revize 30. 12. 2026, schválné chyby ve výpočtu): díly dohromady dají celou
// plochu a šikmá čára ji dělí v poměru, který jde spočítat ručně – z dílů se počítají m² obkladů a maleb.
import { describe, expect, it } from 'vitest';
import { tileArea, type CellRect } from './cells.ts';
import { divideGrid, divideTarget, type DividerSpec, type Target } from './divide.ts';
import { isRect, partRects, runLayout, type RunLayout } from './layout.ts';
import type { RunExtent } from './segments.ts';
import type { FreePoint, SurfaceDivision } from './types.ts';

const T = 'navrh-deleni-ploch / plochy dílů';
/** Líc 3 000 × 2 600 mimo počátek: obklad do 2 000, malba ke stropu. */
const EXT: RunExtent = {
  uo: 700,
  length: 3000,
  vb: 0,
  vt: 2600,
  bands: [
    { index: 0, typeId: 'obklad', v0: 0, v1: 2000 },
    { index: 1, typeId: 'malba', v0: 2000, v1: 2600 },
  ],
};
const EMPTY: SurfaceDivision = { dividers: [], parts: [] };
const layout = (d: SurfaceDivision) => runLayout(d, 0, EXT);
const owned = (l: RunLayout, owner: string | null, zone = 0): Target => ({
  run: 0,
  owner,
  cells: l.grid.cells.flatMap((c, k) => (l.owner[k] === owner && (owner || c.zone === zone) ? [k] : [])),
});
const at = (u: number, v: number): FreePoint => ({ u: { from: 'start', d: u }, v: { from: 'floor', d: v } });
const free = (a: FreePoint, b: FreePoint): DividerSpec => ({
  dir: 'free',
  at: { from: 'start', d: 0 },
  pts: [a, b],
});
const cut = (d: SurfaceDivision, owner: string | null, spec: DividerSpec): SurfaceDivision => {
  const r = divideTarget(d, [EXT], owned(layout(d), owner), spec);
  if (typeof r === 'string') throw new Error(r);
  return r.division;
};
const sum = (rs: readonly CellRect[]) => rs.reduce((a, r) => a + tileArea(r), 0);
const areas = (d: SurfaceDivision) =>
  d.parts.map((p) => Math.round(sum(partRects(layout(d), p.id)))).sort((a, b) => a - b);
const whole = (d: SurfaceDivision) => sum(layout(d).grid.cells.flatMap((c) => c.rects));

describe(T, () => {
  it(`${T}: úhlopříčka obkladu dá dvě stejné poloviny, malba nad ní zůstane celá`, () => {
    const d = cut(EMPTY, null, free(at(0, 0), at(3000, 2000)));
    expect(areas(d)).toEqual([3e6, 3e6]);
    expect(whole(d)).toBeCloseTo(3000 * 2600, 0);
    for (const p of d.parts) expect(isRect(partRects(layout(d), p.id))).toBe(false);
  });

  it(`${T}: dvě šikmé čáry a svislá – každý díl podle vzorce lichoběžníku`, () => {
    // Od (0, 500) do (3000, 1500): pod čarou lichoběžník 3 000 × (500 + 1 500) / 2 = 3,0 m².
    let d = cut(EMPTY, null, free(at(0, 500), at(3000, 1500)));
    expect(areas(d)).toEqual([3e6, 3e6]);
    const low = d.parts.find((p) => partRects(layout(d), p.id).some((r) => r.v0 < 1))!.id;
    // Svislá v 1 200: vlevo pod čarou 1 200 × (500 + 900) / 2 = 0,84 m², vpravo 1 800 × (900 + 1 500) / 2 = 2,16 m².
    d = cut(d, low, { dir: 'v', at: { from: 'start', d: 1200 } });
    expect(areas(d)).toEqual([840_000, 2_160_000, 3_000_000]);
    const up = d.parts.find((p) => partRects(layout(d), p.id).some((r) => r.v1 > 1999))!.id;
    // Druhá šikmá v horním dílu od (0, 1 500) do (3 000, 2 000): mezi čarami 3 000 × (1 000 + 500) / 2 = 2,25 m².
    d = cut(d, up, free(at(0, 1500), at(3000, 2000)));
    expect(areas(d)).toEqual([750_000, 840_000, 2_160_000, 2_250_000]);
    expect(whole(d)).toBeCloseTo(3000 * 2600, 0);
  });

  it(`${T}: libovolně vedené čáry – dělený díl se rozpadne beze zbytku a ostatní zůstanou, jak byly`, () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const one = (d: SurfaceDivision, id: string) => sum(partRects(layout(d), id));
    let made = 0;
    let refused = 0;
    for (let t = 0; t < 150; t++) {
      let d = EMPTY;
      for (let step = 0; step < 5; step++) {
        const id = d.parts[Math.floor(rnd() * d.parts.length)]?.id ?? null;
        const k = Math.floor(rnd() * 3);
        const r = divideTarget(
          d,
          [EXT],
          owned(layout(d), id),
          k === 0
            ? { dir: 'v', at: { from: 'start', d: 100 + rnd() * 2800 } }
            : k === 1
              ? { dir: 'h', at: { from: 'floor', d: 100 + rnd() * 1800 } }
              : free(at(rnd() * 3000, rnd() * 2000), at(rnd() * 3000, rnd() * 2000)),
        );
        if (typeof r === 'string') {
          if (r.includes('spojila')) refused++;
          continue;
        }
        const next = r.division;
        const pieces = new Set([...(id ? [id] : []), ...r.created.slice(1)]);
        // Šikmá čára končí na okraji s přesností 0,5 mm, u dlouhého dílu to dělá desítky cm².
        expect(
          Math.abs([...pieces].reduce((a, p) => a + one(next, p), 0) - (id ? one(d, id) : 6e6)),
        ).toBeLessThan(2000);
        expect(pieces.size).toBeGreaterThan(1);
        for (const p of pieces) expect(one(next, p)).toBeGreaterThan(0);
        for (const p of d.parts)
          if (p.id !== id) expect(Math.abs(one(next, p.id) - one(d, p.id))).toBeLessThan(2000);
        d = next;
        made++;
      }
    }
    expect(made).toBeGreaterThan(400);
    expect(refused).toBeLessThan(10);
  });

  it(`${T}: mřížka 3 × 2 dá šest stejných obdélníků`, () => {
    const r = divideGrid(EMPTY, [EXT], owned(layout(EMPTY), null), 3, 2);
    if (typeof r === 'string') throw new Error(r);
    expect(areas(r.division)).toEqual(Array(6).fill(1e6));
    const l = layout(r.division);
    for (const p of r.division.parts) expect(isRect(partRects(l, p.id))).toBe(true);
    // Čára v místě, kde už jedna je, a čára mimo plochu se odmítnou.
    const again = (d: number) =>
      divideTarget(r.division, [EXT], owned(l, 'p1'), { dir: 'v', at: { from: 'start', d } });
    expect(again(1000)).toMatch(/neprochází|nerozdělí|mimo/);
    expect(again(3500)).toMatch(/neprochází|nerozdělí|mimo/);
  });
});
