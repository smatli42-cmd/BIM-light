// Otisk částí modelu: stejné části = stejný objekt. Kolik paměti drží, měří packages/mcp/src/pamet-otisku.test.ts.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { partsStamp } from './remember.ts';

describe('základy 35: paměť výpočtů nábytku', () => {
  it('základy 35: stejné části dají stejný otisk, jiné stěny nový jen u skříně', () => {
    const a = fixture().model;
    const moved = { ...a, items: {} };
    const walls = { ...moved, elements: {} };
    const [own, roof] = [partsStamp(a, 'own'), partsStamp(a, 'roof')];
    expect(partsStamp(moved, 'own')).toBe(own);
    expect(partsStamp(moved, 'roof')).toBe(roof);
    expect(partsStamp(walls, 'own')).toBe(own);
    expect(partsStamp(walls, 'roof')).not.toBe(roof);
  });
});
