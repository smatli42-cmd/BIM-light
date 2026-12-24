// Revize 2026-12-24 (RD-52): obloukové rameno s jedinou výškou (podesta těsně pod horním podlažím).
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { outputProblems } from '../testing/stress/checks.ts';
import { stairGeometry } from './geometry.ts';

const FOOTPRINT = [
  { kind: 'flight', left: [vec(300, 300), vec(300, 2700)], right: [vec(1300, 300), vec(1300, 2700)] },
  { kind: 'landing', outline: [vec(300, 2700), vec(1300, 2700), vec(1300, 3700), vec(300, 3700)] },
  {
    kind: 'flight',
    left: [vec(1300, 3700), vec(1300, 3700)],
    right: [vec(1300, 2700), vec(1300, 2700)],
    arc: { center: vec(1300, 2100), sweep: -90 },
  },
];

it.each([200, 1400, 2800])(
  'revize 2026-12-24 RD-52: podesta ve výšce %i mm – schodiště jde spočítat (dřív příkaz spadl)',
  (level) => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [stairId = ''] = f.run('stair.create', { storeyId: f.storeyId, footprint: FOOTPRINT });
    f.run('stair.setDivision', { stairId, landingLevels: [{ landing: 1, level }] });
    const stair = f.model.stairs[stairId];
    const g = stair && stairGeometry(f.model, stair);
    if (!g || typeof g === 'string') throw new Error(String(g));
    expect(g.center.length).toBeGreaterThan(2);
    expect(g.center.filter((p) => !Number.isFinite(p.x + p.y))).toEqual([]);
    expect(g.steps.risers).toBe(18);
  },
);

it('revize 2026-12-24 RD-52: rameno s jedinou výškou se zábradlím se nakreslí u všech konstrukcí', () => {
  for (const from of ['zb-170-290', 'schodnicove', 'konzolove', 'bocni-schodnice'])
    for (const level of [200, 2800]) {
      const f = fixture();
      f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
      const [typeId] = f.run('stairType.create', { from });
      const base = { storeyId: f.storeyId, typeId, footprint: FOOTPRINT, railings: 'both' };
      const [stairId = ''] = f.run('stair.create', base);
      f.run('stair.setDivision', { stairId, landingLevels: [{ landing: 1, level }] });
      expect(outputProblems(f.model, []), `${from} ${level}`).toEqual([]);
    }
});
