import { describe, expect, it } from 'vitest';
import { fitting } from './overflow.ts';

describe('koncepce rozhraní 2 G / připomínka 2026-11-30: přetečení spodní lišty do „Zobrazení ⋯“', () => {
  it('vejde se všechno, když je místa dost', () => {
    expect(fitting([100, 50, 80], 300, 10)).toBe(3);
  });
  it('první položka, která se nevejde, ustoupí i se všemi méně důležitými', () => {
    expect(fitting([100, 200, 20], 250, 10)).toBe(1);
  });
  it('bez místa ustoupí všechno', () => {
    expect(fitting([100], 50, 10)).toBe(0);
  });
});
