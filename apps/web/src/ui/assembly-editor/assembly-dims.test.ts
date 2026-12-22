// Řetěz šířek editoru sestavy (maketa A5d) u soklu na nožkách a linky do L (navrh-nozky 6 / 8).
import { buildSample, findSample, assemblyView, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { widthPts } from './assembly-dims.tsx';

const pts = (sample: string, name: string) => {
  const m = buildSample(findSample(sample)!, sequentialIds());
  const a = Object.values(m.furnitureAssemblies).find((x) => x.name === name)!;
  const p = widthPts(assemblyView(m, a));
  return p.slice(1).map((x, i) => x - p[i]!);
};

it('navrh-nozky 6 / 8: řetěz kót bere šířky skříněk na nožkách, ne délky soklu mezi myčkou', () => {
  expect(pts('nozky', 'Linka na nožkách')).toEqual([600, 600, 636, 900, 864]);
  expect(pts('nozky-2', 'Linka do L')).toEqual([900, 636, 900, 1100]);
  expect(pts('nozky-2', 'Ostrůvek')).toEqual([900, 900]);
});
