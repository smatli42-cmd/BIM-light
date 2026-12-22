import { describe, expect, it } from 'vitest';
import { omitIds, putAll } from './update.ts';

const item = (id: string, v = 0) => ({ id, v });

describe('fronta 01-8: zápis víc prvků najednou', () => {
  it('fronta 01-8: nahrazený prvek drží místo, nový jde na konec, u stejného id platí poslední', () => {
    const rec = { a: item('a'), b: item('b') };
    const out = putAll(rec, [item('c', 1), item('a', 2), item('c', 3)]);
    expect(Object.keys(out)).toEqual(['a', 'b', 'c']);
    expect([out['a']?.v, out['c']?.v]).toEqual([2, 3]);
    expect(rec).toEqual({ a: item('a'), b: item('b') });
  });

  it('fronta 01-8: zápis čte původní záznam jednou, ne po každém prvku', () => {
    let copies = 0;
    const rec = new Proxy({ a: item('a') } as Record<string, { id: string; v: number }>, {
      ownKeys: (t) => (copies++, Reflect.ownKeys(t)),
    });
    putAll(
      rec,
      Array.from({ length: 50 }, (_, i) => item(`n${i}`)),
    );
    expect(copies).toBe(1);
  });

  it('fronta 01-8: beze změny se vrátí tentýž záznam', () => {
    const rec = { a: item('a'), b: item('b') };
    expect(putAll(rec, [rec.a])).toBe(rec);
    expect(putAll(rec, [])).toBe(rec);
    expect(omitIds(rec, ['x'])).toBe(rec);
    expect(Object.keys(omitIds(rec, ['a', 'x']))).toEqual(['b']);
  });
});
