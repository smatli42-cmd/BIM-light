// Dvířka u zdvojené desky (připomínka uživatele 2026-12-11 / 8): skříň rozdělená napůl dvojitou deskou =
// dvě skříně v jednom korpusu; čelo každé končí na své desce – naložený na polovině zdvojení (půl spáry),
// polonaložený v půlce své desky, vložený uvnitř se spárou. Nikdy přes obě desky.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet, DoorOverlay } from './types.ts';

const P = 'připomínka uživatele (skříně 2026-12-11 / 8)';

function door(overlay: DoorOverlay) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80 },
  });
  f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', double: true });
  f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door', overlay });
  const c = f.model.cabinets?.[id as string] as Cabinet;
  const [a, b] = c.boards.filter((x) => x.name.includes('zdvojená')).sort((p, q) => p.x - q.x);
  const d = c.boards.find((x) => x.role === 'door')!;
  return { left: a!, right: b!, x1: d.x + d.length };
}

describe('dvířka u zdvojené desky', () => {
  it(`${P}: naložená dvířka levé skříně končí na polovině zdvojení (500 − půl spáry), ne přes obě desky`, () => {
    const { right, x1 } = door('full');
    expect(x1).toBe(500 - 1.5);
    expect(x1).toBeLessThan(right.x);
  });

  it(`${P}: polonaložená končí v půlce své desky, vložená u líce své desky se spárou`, () => {
    const half = door('half');
    expect(half.x1).toBe(half.left.x + half.left.thickness / 2 - 1.5);
    const inset = door('inset');
    expect(inset.x1).toBe(inset.left.x - 3);
  });
});
