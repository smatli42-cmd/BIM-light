// Nález revize 2026-12-24 u oken v obloukové stěně (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { type Path, arcData, vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { stationAt } from './along.ts';

describe('RV-78', () => {
  // Změna referenční čáry obloukové stěny posune střed okna (přímá stěna ne).

  it('revize 12-24 RV-78: změna referenční čáry obloukové stěny nechá střed okna na místě', () => {
    const f = fixture();
    const path = { kind: 'arc', start: vec(0, 0), end: vec(4000, 0), bulge: 1 };
    const [a] = f.run('wall.create', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), path });
    const [o] = f.run('opening.create', { wallId: a, offset: 800, width: 1000 });
    const angle = () => {
      const p = f.wall(a!).path as Extract<Path, { kind: 'arc' }>;
      const op = f.model.openings[o!]!;
      const q = stationAt(p, op.offset + op.width / 2).point;
      const c = arcData(p).center;
      return Math.atan2(q.y - c.y, q.x - c.x);
    };
    const before = angle();
    f.run('wall.setReferenceLine', { wallIds: [a], referenceLine: 'opp-face' });
    // Posun středu na vnějším líci (poloměr 2000 mm).
    expect(Math.abs(angle() - before) * 2000).toBeLessThan(1);
  });
});
