import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { outlineCandidates, snapOutlines } from './outline-snap.ts';

describe('K3 / přichytávání v půdorysu: osy a konce trámů', () => {
  function two() {
    const f = beamProject();
    f.beam({ role: 'purlin', start: { x: 0, y: 1000, z: 2600 }, end: { x: 6000, y: 1000, z: 2600 } });
    f.beam({ role: 'collar', start: { x: 3000, y: 0, z: 2600 }, end: { x: 3000, y: 4000, z: 2600 } });
    const at = (x: number, y: number) =>
      outlineCandidates(snapOutlines(f.ed.model, f.storeyId), [], { x, y }, 30).map((c) => c.label);
    return at;
  }

  it('K3 / přichycení na průsečík os dvou trámů', () => {
    expect(two()(3005, 1004)).toContain('průsečík os');
  });

  it('K3 / konec osy a bod na ose trámu', () => {
    const at = two();
    expect(at(6005, 1003)).toContain('konec osy');
    expect(at(4500, 1004)).toContain('osa trámu');
  });
});
