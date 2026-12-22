// Mezipaměť geometrie schodiště (fronta R1204-11): výběr a pohyb myši se ptají opakovaně – stejný stav modelu
// se počítá jednou, změna jiného prvku nepřepočítá kostru stupňů, změna schodiště, typu nebo výšky ano.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { stairGeometry, type StairGeometry } from './geometry.ts';

const P = 'základy 4 / geometrie schodiště s mezipamětí (fronta R1204-11)';

describe(P, () => {
  it(`${P}: opakovaný dotaz nepočítá, cizí změna nechá kostru, vlastní změna ji přepočítá`, () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [id] = f.run('stair.createPreset', { storeyId: f.storeyId, shape: 'L-winders', origin: vec(0, 0) });
    const geo = (m: Model = f.model): StairGeometry => {
      const g = stairGeometry(m, m.stairs[id as string]!);
      if (typeof g === 'string') throw new Error(g);
      return g;
    };
    const first = geo();
    expect(geo()).toBe(first);
    f.line(vec(9000, 0), vec(9000, 3000));
    const other = geo();
    expect(other).not.toBe(first);
    expect(other.skeleton).toBe(first.skeleton);
    // Skladba podlah se počítá z desek nového modelu.
    expect(other.floors).not.toBe(first.floors);
    f.run('storey.update', { storeyId: f.storeyId, height: 2800 });
    expect(geo().steps.height).toBe(2800);
    const typeId = f.model.stairs[id as string]!.typeId;
    f.run('stairType.update', { typeId, riserMax: 150 });
    expect(geo().steps.riser).toBeLessThanOrEqual(150);
    f.run('stair.setDivision', { stairId: id, risers: 20 });
    expect(geo().steps.risers).toBe(20);
  });
});
