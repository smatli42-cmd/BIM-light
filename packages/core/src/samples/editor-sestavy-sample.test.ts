// Scéna editoru sestavy (A5d akceptační list 2): linka A05 – 4 spodní + 3 horní kusy, sokl, krycí deska, bok.
import { expect, it } from 'vitest';
import { assemblyView } from '../furniture-assembly/assembly-view.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

it('A5d akceptační list 2 / ukázka: linka se 7 kusy a 3 společnými díly v jedné ose, bez chyb', () => {
  const m = buildSample(findSample('editor-sestavy')!, sequentialIds());
  const a = Object.values(m.furnitureAssemblies ?? {})[0]!;
  const v = assemblyView(m, a);
  const r = (n: number) => Math.round(n);
  const pieces = v.pieces.filter((p) => !p.shared).map((p) => [r(p.box.x0), r(p.box.x1)]);
  expect(pieces).toEqual([
    [0, 600],
    [600, 1400],
    [1400, 2000],
    [2000, 2400],
    [0, 600],
    [600, 1400],
    [1400, 2000],
  ]);
  expect(v.pieces.filter((p) => p.shared).map((p) => p.mark)).toHaveLength(3);
  expect(checkIntegrity(m)).toEqual([]);
});
