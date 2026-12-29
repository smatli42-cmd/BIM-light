// Zkušební stavby 2026-12-29, nález 3-6: krov vytvořený až po vikýři neměl krokve ve střeše vikýře; objevily se teprve
// po další změně střechy (61 → 69 krokví bez zásahu do krovu).
import { expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';

function rafters(order: readonly ('dormer' | 'frame')[]) {
  const newId = sequentialIds();
  const e = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(e.model.storeys)[0];
  const typeId = Object.values(e.model.roofTypes)[0]?.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } };
  const r = e.execute('roof.create', { storeyId, typeId, rect, shape: 'hip', slope: 40, refOffset: 1000 });
  const roofId = r.ok ? r.created[0] : '';
  const front = { eaveDistance: 600, width: 4000, frontHeight: 1500, roofTo: 'slope', slope: 10 };
  const steps = {
    dormer: () => e.execute('dormer.create', { roofId, edge: 0, along: 6000, ...front }),
    frame: () => e.execute('roofFrame.create', { roofId }),
  };
  for (const s of order) expect(steps[s]()).toMatchObject({ ok: true });
  return Object.values(e.model.elements).filter((b) => b.category === 'beam' && b.role === 'rafter').length;
}

it('zkušební stavby 3-6: krokve vikýře vzniknou stejně, ať je dřív krov, nebo vikýř', () => {
  const frameFirst = rafters(['frame', 'dormer']);
  expect(frameFirst).toBeGreaterThan(rafters(['frame']) - 10);
  expect(rafters(['dormer', 'frame'])).toBe(frameFirst);
});
