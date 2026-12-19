// Scéna společných dílů (A5c akceptační list 1, 2, 6): linka se soklem, krycí deskou, bokem a lištou, lavice.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { assemblyList } from '../queries/assemblies.ts';
import { buildSample, findSample } from './index.ts';

it('A5c akceptační list 1, 2, 6 / ukázka: linka se 4 společnými díly, lavice se sedákem a opěrákem, bez chyb', () => {
  const m = buildSample(findSample('spolecne-dily')!, sequentialIds());
  const list = assemblyList.run(m, {}) as { name: string; sharedParts: { kind: string }[] }[];
  const kinds = (n: string) => list.find((a) => a.name === n)?.sharedParts.map((p) => p.kind);
  expect(kinds('Kuchyňská linka')).toEqual(['plinth', 'topCover', 'sideCover', 'strip']);
  expect(kinds('Lavice')).toEqual(['seat', 'backrest']);
  expect(checkIntegrity(m)).toEqual([]);
});
