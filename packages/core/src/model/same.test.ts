import { describe, expect, it } from 'vitest';
import { keepSame, sameData } from './same.ts';

describe('fronta 21-1: porovnání dat modelu', () => {
  it('fronta 21-1: porovnání dat nehledí na pořadí klíčů, na hodnoty a počet klíčů ano', () => {
    expect(sameData({ a: 1, b: [{ c: 2 }] }, { b: [{ c: 2 }], a: 1 })).toBe(true);
    expect(sameData({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(sameData([1, 2], [2, 1])).toBe(false);
    expect(sameData([], {})).toBe(false);
    expect(sameData(null, {})).toBe(false);
    const old = { a: 1 };
    expect(keepSame(old, { a: 1 })).toBe(old);
    expect(keepSame(old, { a: 2 })).toEqual({ a: 2 });
  });
});
