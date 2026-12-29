import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { stairFindings } from './checks.ts';
import { allStairs, stairGeometry } from './geometry.ts';

it('navrh-schodiste-ai-2 E14 / revize 12-29: další stupeň není překážka nad hlavou, ani když má stupeň vlastní tvar', () => {
  const m = buildSample(findSample('schodiste-atyp')!, sequentialIds());
  const s = allStairs(m)[0]!;
  const g = stairGeometry(m, s);
  if (typeof g === 'string') throw new Error(g);
  expect(stairFindings(m, s, g).map((f) => f.key)).not.toContain('headroom');
});
