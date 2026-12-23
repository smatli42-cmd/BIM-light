// Rameno o jedné výšce mezi podestami (vyrovnávací stupně, nízké podlaží): bez nášlapu, tělesa bez nečísel.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { outputProblems } from '../testing/stress/checks.ts';

const TYPES = ['zb-170-290', 'schodnicove', 'konzolove', 'bocni-schodnice'];
const SHAPES = ['straight-landing', 'L-landing', 'U-landing', 'three-run'];

describe('revize 2026-12-24 / RD-7: schodiště s ramenem o jedné výšce', () => {
  for (const from of TYPES)
    it(`RD-7: ${from} se zábradlím se nakreslí v půdorysu, řezu i 3D bez nečísel`, () => {
      for (const height of [340, 500])
        for (const shape of SHAPES) {
          const f = fixture();
          const [storeyId] = f.run('storey.create', { name: 'Vyrovnání', elevation: 9000, height });
          const [typeId] = f.run('stairType.create', { from });
          f.run('stair.createPreset', { storeyId, shape, typeId, origin: vec(0, 0), railings: 'both' });
          expect(outputProblems(f.model, []), `${shape} ${height}`).toEqual([]);
        }
    });
});
