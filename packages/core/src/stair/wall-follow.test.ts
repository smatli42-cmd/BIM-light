// Vazba konzolového schodiště na stěnu po smazání stěny a po kopii (fronta 24-1, 07-2; základ 24).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const K = 'katalog-schodiste 17';

function cantilever() {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const wallId = f.line(vec(-500, 650), vec(6000, 650));
  const [typeId = ''] = f.run('stairType.create', { from: 'konzolove' });
  const [id = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
    typeId,
  });
  return Object.assign(f, { id, wallId });
}

describe(`${K}: konzolové schodiště a stěna (fronta 24-1, 07-2)`, () => {
  it(`${K}: smazání stěny zruší vazbu wallId (žádný odkaz na neexistující stěnu)`, () => {
    const f = cantilever();
    expect(f.model.stairs[f.id]!.wallId).toBe(f.wallId);
    f.run('selection.delete', { wallIds: [f.wallId] });
    expect(f.model.stairs[f.id]!.wallId).toBeNull();
  });

  it(`${K}: kopie daleko od stěny se na stěnu originálu neváže; kopie u stěny ano`, () => {
    const f = cantilever();
    const [far] = f.run('selection.copy', { stairIds: [f.id], vector: { x: 0, y: -5000, z: 0 } });
    expect(f.model.stairs[far!]!.wallId).toBeNull();
    const [near] = f.run('selection.copy', { stairIds: [f.id], vector: { x: 300, y: 0, z: 0 } });
    expect(f.model.stairs[near!]!.wallId).toBe(f.wallId);
  });
});
