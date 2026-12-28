// Kolo 7 K7-4: kóta terénu zkopírovaná se stěnou v témže podlaží drží roh kopie, ne původní stěny.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

describe('kolo 7 K7-4: kopie kóty terénu v témže podlaží', () => {
  it.each([
    ['selection.copy', { vector: vec(0, 5000) }],
    ['selection.transform', { mirror: { a: vec(0, 5000), b: vec(1000, 5000) }, copy: true }],
  ])('K7-4: %s – kopie je navázaná na kopii stěny', (name, extra) => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [d = ''] = f.run('planLevelDim.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      marker: 'circle',
      rt: -150,
      ut: -150,
    });
    expect(f.model.planLevelDims[d]?.anchor?.wallId).toBe(w);
    const made = f.run(name, { wallIds: [w], planLevelDimIds: [d], ...extra });
    const copy = made.find((id) => f.model.planLevelDims[id])!;
    const wall = made.find((id) => f.model.elements[id])!;
    expect(f.model.planLevelDims[copy]?.anchor?.wallId).toBe(wall);
  });
});
