// Mezivýsledek jako vstup sledovaného výpočtu (memo/read-value.ts): výsledek platí, dokud se hodnota neliší.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { readsHold, trackModel } from '../solids-3d/scene-track.ts';
import { fixture } from '../testing/fixture.ts';
import { readValue } from './read-value.ts';

const P = 'STAV-vykon / mezivýsledek';
const names = (m: Model) => readValue(m, 'names', (x) => Object.values(x.storeys).map((s) => s.name));

describe(P, () => {
  it(`${P}: mimo sledovaný výpočet se jen spočítá`, () => {
    const { model } = fixture();
    expect(names(model)).toEqual(Object.values(model.storeys).map((s) => s.name));
  });

  it(`${P}: jiný objekt se stejnou hodnotou platí, jiná hodnota ne; ostatní čtení výpočtu ve vstupech není`, () => {
    const { model } = fixture();
    const t = trackModel(model);
    expect(names(t.model)).toEqual(names(model));
    expect([...t.reads.keys()]).toEqual(['names']);
    const [id, storey] = Object.entries(model.storeys)[0]!;
    const put = (patch: object): Model => ({
      ...model,
      storeys: { ...model.storeys, [id as Id]: { ...storey, ...patch } },
    });
    expect(readsHold(t.reads, put({ height: 4321 }))).toBe(true);
    expect(readsHold(t.reads, put({ name: 'Jiné' }))).toBe(false);
  });

  it(`${P}: týž klíč se ve výpočtu počítá jednou`, () => {
    const t = trackModel(fixture().model);
    let runs = 0;
    const ask = () => readValue(t.model, 'x', () => ++runs);
    expect([ask(), ask()]).toEqual([1, 1]);
  });
});
