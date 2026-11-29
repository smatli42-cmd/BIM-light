import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { wallHeight } from './resolve.ts';
import { wallTopChoices } from './top-choices.ts';

// Připomínka uživatele 2026-11-29: seznam Vršek s názvy podlaží místo „Podlaží + N“ a „Ke střeše“ vždy,
// když je nad stěnou střecha (i po odpojení).
function setup() {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  f.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
  const w = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
  return { f, w };
}
const labels = (xs: { label: string }[]) => xs.map((x) => x.label);

describe('připomínka uživatele 2026-11-29 / vršek stěny: volby seznamu Vršek', () => {
  it('názvy podlaží nad spodkem stěny, horní úroveň budovy; bez desky a střechy jen podlaží', () => {
    const { f, w } = setup();
    const first = f.model.storeys[f.storeyId]?.name;
    expect(labels(wallTopChoices(f.model, f.wall(w).height, [f.wall(w)]))).toEqual([
      'Nepřipojeno (pevná výška)',
      '2.NP',
      '3.NP',
      'Nad 3.NP (horní úroveň)',
    ]);
    // Spodek pod úrovní podlaží: i vlastní podlaží je nad spodkem.
    f.run('wall.setHeight', {
      wallIds: [w],
      height: { baseOffset: -500, top: { kind: 'height', value: 2000 } },
    });
    expect(labels(wallTopChoices(f.model, f.wall(w).height, [f.wall(w)]))[1]).toBe(first);
  });

  it('volba podlaží = wall.setHeight top storey s N z volby: vršek v úrovni 3.NP', () => {
    const { f, w } = setup();
    const c = wallTopChoices(f.model, f.wall(w).height, [f.wall(w)]).find((x) => x.label === '3.NP');
    if (c?.kind !== 'storey') throw new Error('chybí 3.NP');
    f.run('wall.setHeight', {
      wallIds: [w],
      height: { baseOffset: 0, top: { kind: 'storey', storeys: c.storeys, offset: 0 } },
    });
    expect(wallHeight(f.model, f.wall(w)).top).toBe(6000);
  });

  it('Ke střeše je v seznamu, když je nad stěnou střecha – i po odpojení; nová stěna má K desce i Ke střeše', () => {
    const { f, w } = setup();
    const typeId = Object.values(f.model.roofTypes)[0]!.id;
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId,
      rect: { a: { x: -300, y: -300 }, b: { x: 6300, y: 4000 } },
      shape: 'gable',
      refOffset: 3000,
    });
    const kinds = () => wallTopChoices(f.model, f.wall(w).height, [f.wall(w)]).map((x) => x.kind);
    expect(kinds()).toContain('roof');
    f.run('wall.attachRoof', { wallIds: [w] });
    f.run('wall.detachRoof', { wallIds: [w] });
    const roof = wallTopChoices(f.model, f.wall(w).height, [f.wall(w)]).find((x) => x.kind === 'roof');
    expect(roof).toMatchObject({ roofId, label: 'Ke střeše' });
    const fresh = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 1 } } as const;
    expect(labels(wallTopChoices(f.model, fresh)).slice(-2)).toEqual(['K desce', 'Ke střeše']);
  });
});
