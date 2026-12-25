// Rozvinutý pas (docs/navrh-zaklady.md 3.6, maketa N5): stejné úrovně, plochy a odskoky jako tělesa základů.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { draggedDrop, foundation, snapAlong, totalQuantities, unrolledFooting } from './index.ts';

const N = 'navrh-zaklady 3.6';
const model = buildSample(findSample('zaklady-odskoky')!, sequentialIds());
const east = foundation(model).find((s) => s.segments.length === 3)!;
const u = unrolledFooting(model, east.footing.id)!;

describe(`${N}: rozvinutý pas`, () => {
  it(`${N}: má úseky, odskoky a plochy, které sedí s výkazem`, () => {
    expect(u).toMatchObject({ length: 8830, top: -300, module: 250 });
    expect(u.segments.map((x) => [x.from, x.to, x.bottom])).toEqual([
      [0, 1600, -1300],
      [1600, 5200, -1800],
      [5200, 8830, -2300],
    ]);
    expect(u.steps.map((x) => [x.at, x.low, x.high])).toEqual([
      [1600, -1800, -1300],
      [5200, -2300, -1800],
    ]);
    const main = u.parts.find((p) => p.main)!;
    expect(main.shape).toHaveLength(1);
    // Rohy se sousedy se v objemu dělí, podélná plocha je celá: 500 × (8 830 + 2 × 600).
    expect(polygonsArea(main.shape)).toBeCloseTo(500 * (8830 + 1200), 0);
    expect(totalQuantities([east]).concrete).toBeLessThan((polygonsArea(main.shape) * 600) / 1e9 + 1e-6);
    const blocks = u.parts.find((p) => !p.main)!;
    expect(new Set(blocks.rows.map(([a]) => a.y))).toEqual(new Set([-550, -800, -1050, -1300, -1550]));
  });

  it(`${N}: tažení chytá střed, prostupy a odskoky, jinak po 10 mm; výška jde po modulu`, () => {
    expect(snapAlong(u, 1604, 5, { free: false, width: 250 })).toEqual({ at: 1600, label: 'odskok' });
    // Odskok se na jiný odskok nechytá, dva na jednom místě stát nesmí.
    expect(snapAlong(u, 1604, 5, { free: false })).toEqual({ at: 1600, label: null });
    expect(snapAlong(u, 4400, 40, { free: false }).label).toBe('střed pasu');
    expect(snapAlong(u, 4400.4, 40, { free: true })).toEqual({ at: 4400, label: null });
    expect(draggedDrop(u, u.steps[0]!, -140)).toBe(750);
    expect(draggedDrop(u, u.steps[0]!, 100)).toBe(500);
  });
});
