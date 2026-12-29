// Doplněno podle schválných chyb (revize 29. 12. 2026): výměry dvou podhledů vedle sebe, které nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { ceilingQuantitiesQuery } from '../queries/ceiling-quantities.ts';
import { levelAreas } from './quantities.ts';
import { solvedCeilings } from './solve.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P8';

/** Dva podhledy 3 × 3 m vedle sebe, revizní dvířka jen v levém. */
function two() {
  const t = flat();
  const left = t.add({ points: box(0, 0, 3000, 3000), clearHeight: 2650 });
  const right = t.add({ points: box(3500, 0, 6500, 3000), clearHeight: 2650 });
  t.f.run('ceiling.addFixture', { storeyId: t.f.storeyId, kind: 'access', point: { x: 1500, y: 1500 } });
  return { t, left, right };
}

describe(`${P}: dva podhledy vedle sebe`, () => {
  it(`${P}: výřez zařízení zmenší jen podhled, ve kterém zařízení je`, () => {
    const { t, left, right } = two();
    const area = (id: Id) => {
      const s = solvedCeilings(t.f.model).find((x) => x.ceiling.id === id);
      if (!s) throw new Error('podhled se nespočítal');
      return [...levelAreas(t.f.model, s, 0).values()].reduce((a, b) => a + b, 0) / 1e6;
    };
    expect(area(left)).toBeCloseTo(9 - 0.16, 2);
    expect(area(right)).toBeCloseTo(9, 2);
  });

  it(`${P}: výpis jednoho podhledu má jen svoje zařízení`, () => {
    const { t, left, right } = two();
    const fixtures = (ceilingId: Id) =>
      (ceilingQuantitiesQuery.run(t.f.model, { ceilingId }) as { kind: string }[]).filter(
        (r) => r.kind === 'fixture',
      );
    expect(fixtures(left)).toHaveLength(1);
    expect(fixtures(right)).toHaveLength(0);
  });
});
