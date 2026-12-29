import { describe, expect, it } from 'vitest';
import { maxOf, minOf, pushAll } from './index.ts';

const LONG = Array.from({ length: 300_000 }, (_, i) => (i * 7919) % 300_007);

describe('revize 12-29: seznam, který roste s modelem', () => {
  it('nejmenší, největší a připojení zvládnou 300 000 prvků', () => {
    expect(() => Math.min(...LONG)).toThrow(RangeError);
    expect([minOf(LONG), maxOf(LONG)]).toEqual([0, 300_006]);
    const all = [-1];
    pushAll(all, LONG);
    expect(all).toHaveLength(300_001);
    expect(all.at(-1)).toBe(LONG.at(-1));
  });

  it('prázdný seznam vrátí výchozí hodnotu', () => {
    expect([minOf([]), maxOf([])]).toEqual([Infinity, -Infinity]);
    expect([minOf([5], 2), maxOf([5], 12)]).toEqual([2, 12]);
  });
});
