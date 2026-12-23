// Řezy písma pro export do PDF (zadání exportu PDF 2026-12-22, bod 4).
import { describe, expect, it } from 'vitest';
import { basicCuts } from './font-style.ts';

const styles = (...names: string[]) =>
  basicCuts(names.map((style) => ({ style }))).map((c) => [c.font.style, c.bold, c.italic]);

describe('export PDF: řezy písma', () => {
  it('export PDF 4: Black, Light a Narrow se nevydávají za obyčejný řez', () => {
    expect(styles('Black', 'Narrow', 'Regular', 'Bold Italic', 'tučné')).toEqual([
      ['Regular', false, false],
      ['Bold Italic', true, true],
      ['tučné', true, false],
    ]);
  });
  it('export PDF 4: rodina bez základních řezů vrátí, co má', () => {
    expect(styles('Light')).toEqual([['Light', false, false]]);
  });
});
