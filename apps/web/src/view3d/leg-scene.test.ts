// Nožky v přírůstkové 3D scéně (navrh-nozky S8): kde nožka stojí, závisí i na společném soklu – změna mimo
// skříň ji musí překreslit, jinak by ve 3D zůstala na starém místě.
import { buildSample, createCoreRegistry, Editor, findSample, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { freshList, scene3d } from '../testing/scene-3d.ts';

it('navrh-nozky 6 / 4: změna vratek společného soklu posune nožky i ve 3D, stejně jako scéna od nuly', () => {
  const m = buildSample(findSample('nozky-2')!, sequentialIds());
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
  const a = Object.values(m.furnitureAssemblies).find((x) => x.name === 'Linka do L')!;
  const part = Object.values(m.cabinets).find((c) => c.shared?.assemblyId === a.id)!;
  const s = scene3d();
  s.show(e.model);
  for (const returns of ['none', 'auto']) {
    const before = s.list();
    const r = e.execute('assembly.updateSharedPart', { id: part.id, returns });
    if (!r.ok) throw new Error(r.error.message);
    s.show(e.model);
    expect(s.list()).not.toEqual(before);
    expect(s.list()).toEqual(freshList(e.model));
  }
});
