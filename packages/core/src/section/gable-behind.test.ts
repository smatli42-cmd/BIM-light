// Štít zčásti za rovinou řezu (ukázka domu s podkrovím, fronta-nalezu-2 DP-12).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';

/** Štít 8 m pod střechou 45° (hřeben v y = 4000), řez rovnoběžný s hřebenem v y = 2000. */
function gableTop(direction: 'left' | 'right'): number {
  const f = fixture();
  const gable = f.line(vec(0, 0), vec(0, 8000));
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 1000 },
    rect: { a: vec(-300, 0), b: vec(10000, 8000) },
  });
  f.run('wall.attachRoof', { wallIds: [gable], roofId });
  const [sectionId = ''] = f.run('section.create', {
    start: vec(-2000, 2000),
    end: vec(12000, 2000),
    direction,
  });
  const ys = drawSection(f.model, sectionId).primitives.flatMap((p) =>
    p.kind === 'line' && p.source.elementId === gable && p.source.role === 'pohledová hrana'
      ? p.points.map((q) => q.y)
      : [],
  );
  return Math.max(...ys);
}

describe('fronta-nalezu-2 / DP-12: řez rovnoběžný s hřebenem', () => {
  // Rovina řezu leží 2 000 mm před hřebenem (sklon 45°): v ní je štít o 2 000 mm nižší než pod hřebenem.
  it('k okapu má štít v pohledu jen výšku v rovině řezu, k hřebeni ho nad řezem zakryje střecha', () => {
    const [a, b] = [gableTop('left'), gableTop('right')];
    expect(Math.abs(a - b)).toBeLessThan(350);
    expect(Math.max(a, b)).toBeLessThan(3500);
    expect(Math.min(a, b)).toBeGreaterThan(2000);
  });
});
