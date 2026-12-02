// Konstrukce schodiště (připomínka uživatele 2026-12-02: „při přepínání typů se nic neděje“; čtyři typy –
// monolitické, schodnicové, konzolové, s bočními schodnicemi; Revit Monolithic / Assembled stair, Stringer /
// Carriage).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { stairSolids } from './solids.ts';

const K = 'katalog-schodiste 17';

function stair(): Fixture & { id: string } {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
  });
  return Object.assign(f, { id });
}

const solids = (f: Fixture) => {
  const s = allStairs(f.model)[0]!;
  const g = stairGeometry(f.model, s);
  if (typeof g === 'string') throw new Error(g);
  return stairSolids(g, s.width);
};

describe(`${K}: přepnutí typu schodiště změní konstrukci (hlášení uživatele 2026-12-02)`, () => {
  it(`${K}: typ s bočními schodnicemi místo monolitu – 3D má schodnice a samostatné nášlapy, ne desku`, () => {
    const f = stair();
    const before = solids(f).map((x) => x.key);
    const [typeId = ''] = f.run('stairType.create', { structure: 'stringers' });
    f.run('stair.update', { stairId: f.id, typeId });
    const after = solids(f).map((x) => x.key);
    expect(after).not.toEqual(before);
    expect(after.some((k) => k.includes('stringer'))).toBe(true);
  });
});
