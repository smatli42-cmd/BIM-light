// Souběh terénu a základů: pohled Jen základy (navrh-zaklady T1) terén schová, jinak jsou základy v zemi vidět
// jen řezem. Terén množství základů nemění.
import { expect, it } from 'vitest';
import { foundationSummary } from '../footing/index.ts';
import { bareHouse } from '../testing/foundation-house.ts';
import { terrainShown } from './view-3d.ts';

it('navrh-zaklady T1 / Jen základy: terén se ve 3D schová a po vypnutí vrátí, objem betonu se nezmění', () => {
  const h = bareHouse();
  h.run('foundation.createUnderWalls', { bottom: -1300 });
  const before = foundationSummary(h.model);
  h.run('terrain.create', {
    grid: { x0: -741_620, y0: -1_044_020, step: 10, cols: 5, rows: 5, elevations: Array.from({ length: 25 }, () => 249.7), fetched: '2026-12-23' }, // prettier-ignore
    georef: { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 },
  });
  const viewId = Object.keys(h.model.views3d)[0]!;
  const shown = () => terrainShown(h.model, h.model.views3d[viewId]!);
  expect(foundationSummary(h.model)).toEqual(before);
  expect(shown()).toBe(true);
  h.run('view.isolateTemporary', { viewId, elementIds: before.elementIds });
  expect(shown()).toBe(false);
  h.run('view.resetTemporary', { viewId });
  expect(shown()).toBe(true);
});
