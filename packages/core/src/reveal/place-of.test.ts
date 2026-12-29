// Rychlé vyřazení bodů daleko od otvoru při skrývání hran ve 3D nesmí vyřadit žádný bod otvoru.
import { describe, expect, it } from 'vitest';
import { setup } from '../testing/reveal-fixture.ts';
import { planPoint } from '../window/place.ts';
import { aroundOpening } from './place-of.ts';

describe('základ 19: okolí otvoru', () => {
  it('základ 19: rohy otvoru i jeho omítka v okolí leží, místo o šest metrů dál ne; u oblouku se nevyřazuje nic', () => {
    const p = setup().place();
    const near = aroundOpening(p);
    for (const x of [-300, 0, p.width / 2, p.width, p.width + 300])
      for (const v of [-100, 0, p.thickness, p.thickness + 100]) {
        const q = planPoint(p, x, v);
        expect(near(q.x, q.y), `${x}, ${v}`).toBe(true);
      }
    const far = planPoint(p, p.width + 6000, 0);
    expect(near(far.x, far.y)).toBe(false);
    const { start, end } = p.wall.path;
    const arc = { ...p, wall: { ...p.wall, path: { kind: 'arc' as const, start, end, bulge: 0.3 } } };
    expect(aroundOpening(arc)(far.x, far.y)).toBe(true);
  });
});
