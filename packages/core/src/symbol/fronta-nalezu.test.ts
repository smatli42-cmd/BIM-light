// Nález z fronty (docs/fronta-nalezu-2.md, 27. 12. 2026): kopie značky do pohledu, kde už je.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

const N = 'fronta-nalezu-2 Z1-3';

describe(N, () => {
  it(`${N}: kopie značky na vlastní podlaží nevznikne podruhé, na jiné ano`, () => {
    const f = fixture();
    const [up] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 }) as string[];
    const [blockId] = f.run('block.create', { name: 'Strom', purpose: 'symbol', units: 'model' }) as string[];
    const shape = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 500, y: 0 } };
    f.run('draft.create', { blockId, shape });
    const [id] = f.run('symbol.place', { blockId, storeyId: f.storeyId, at: { x: 0, y: 0 } }) as string[];
    const copy = (owners: object[]) => f.run('symbol.copyTo', { ids: [id], owners });
    expect(() => copy([{ storeyId: f.storeyId }])).toThrow(/už je/);
    expect(copy([{ storeyId: f.storeyId }, { storeyId: up }])).toHaveLength(1);
    expect(Object.keys(f.model.symbols)).toHaveLength(2);
  });
});
