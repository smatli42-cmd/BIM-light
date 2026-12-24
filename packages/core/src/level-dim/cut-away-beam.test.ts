// Revize 2026-12-24 (RD-60): výšková kóta na trámu, který jeho zakončení celý odřízlo.
import { expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { levelZ } from './value.ts';

it('revize 2026-12-24 RD-60: odříznutý trám nemá hranu – kóta nemá hodnotu, ne nekonečno', () => {
  const f = beamProject();
  const beam = (start: object, end: object) => f.beam({ role: 'purlin', start, end, vAlign: 'top' });
  const id = beam({ x: 0, y: 0, z: 2600 }, { x: 4000, y: 0, z: 2600 });
  const other = beam({ x: 3000, y: -1000, z: 2600 }, { x: 3000, y: 1000, z: 2600 });
  const level = (edge: 'top' | 'bottom' | 'axis') =>
    levelZ(f.ed.model, { kind: 'edge', elementId: id, edge });
  expect(level('top')).toBe(2600);
  f.run('beam.update', { beamIds: [id], endCut: { kind: 'element', elementId: other } });
  // Příčný trám odejde za začátek: konec trámu „k prvku“ se ořízne až za ním (zakončení samo by příkaz odmítl, RD-61).
  f.run('selection.move', { beamIds: [other], vector: { x: -5000, y: 0 } });
  expect([level('top'), level('bottom')]).toEqual([null, null]);
  expect(level('axis')).not.toBeNull();
});
