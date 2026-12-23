// Revize 2026-12-24 (RD-41): vložení stěny s vazbou výšky na neexistující desku příkaz řádně odmítne.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

describe('základy 6: neplatné parametry příkaz odmítne, nespadne', () => {
  it('RD-41: nová stěna s vrškem k neexistující desce a spodkem na jiném podlaží se odmítne', () => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const before = f.model;
    const r = f.editor.execute('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: vec(0, 0), end: vec(3000, 0) },
      height: { baseStoreyId: up, baseOffset: 0, top: { kind: 'slab', slabId: 'neexistuje', offset: 0 } },
    });
    expect(r).toMatchObject({ ok: false, error: { message: 'Deska neexistuje neexistuje' } });
    expect(f.model).toBe(before);
  });

  it('RD-45: oblouk stěny s obřím vzepětím se odmítne, příkaz nespadne', () => {
    const f = fixture();
    const r = f.editor.execute('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(0, 0), end: vec(0, 8000), bulge: 1_000_000 },
    });
    expect(r).toMatchObject({ ok: false, error: { code: 'invalid' } });
  });
});
