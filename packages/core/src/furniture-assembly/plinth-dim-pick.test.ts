// Nález z fronty (docs/fronta-nalezu-2.md N2-4): kóta v půdorysu se u soklu do L chytá jednotlivých lišt.
import { describe, expect, it } from 'vitest';
import { cabinetFrame, boardBox, toPlan } from '../cabinet/frame.ts';
import { pickOutlineRef } from '../dimension/outline-pick.ts';
import { lineOf, RIGHT, STRAIGHT } from './rows-fixture.ts';

const N = 'fronta-nalezu-2 N2-4';

describe(N, () => {
  it(`${N}: hrana každé lišty soklu do L jde okótovat, ne obálka celého dílu`, () => {
    const l = lineOf('recessed', [...STRAIGHT, RIGHT]);
    const c = l.cab(l.plinth);
    const view = Object.values(l.f.model.views)[0]!;
    const long = c.boards.filter((b) => b.length > 300);
    expect(long.length).toBeGreaterThan(1);
    for (const b of long) {
      const k = boardBox(b);
      const p = toPlan(cabinetFrame(l.f.model, c), k.x + k.dx / 3, k.y + k.dy / 3);
      const hit = pickOutlineRef(l.f.model, view, p, 15);
      expect(hit?.ref).toMatchObject({ outline: 'cabinet', ownerId: c.id, boardId: b.id });
    }
  });
});
