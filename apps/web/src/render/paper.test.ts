import { describe, expect, it } from 'vitest';
import { SYMBOL_MASK_ROLE, type Primitive } from '@bim-light/core';
import { fillColor, forPaper, inkColor, PAPER_BG } from './paper.ts';

describe('koncepce-rozhrani / 5: barvy výkresu na tmavém podkladu (jen zobrazení)', () => {
  it('na papíře se barvy nemění', () => {
    expect(inkColor('#000000', 'light')).toBe('#000000');
    expect(fillColor('#e8c9bc', 'light')).toBe('#e8c9bc');
  });
  it('černá čára je na tmavém podkladu světlá, světlá barva zůstane', () => {
    const c = inkColor('#000000', 'dark');
    expect(parseInt(c.slice(1, 3), 16)).toBeGreaterThan(200);
    expect(inkColor('#ffd700', 'dark')).toBe('#ffd700');
  });
  it('výplň se na tmavém podkladu ztlumí (je tmavší než původní)', () => {
    const c = fillColor('#ffffff', 'dark');
    expect(parseInt(c.slice(1, 3), 16)).toBeLessThan(160);
  });
  it('navrh-podhledy P6: maska pod výpisem a výškou má na tmavém podkladu barvu papíru', () => {
    const source = { role: SYMBOL_MASK_ROLE };
    const mask: Primitive = { kind: 'fill', polygon: [], color: '#ffffff', transparency: 0, source };
    expect(forPaper(mask, 'dark')).toMatchObject({ color: PAPER_BG.dark });
    expect(forPaper(mask, 'light')).toBe(mask);
  });
  it('zkušební stavby 1-11: plná šipka řezu je na tmavém podkladu světlá jako její čára; plocha materiálu ne', () => {
    const source = { role: 'šipka řezu' };
    const head: Primitive = { kind: 'fill', polygon: [], color: '#000000', transparency: 0, source };
    expect(forPaper(head, 'dark')).toMatchObject({ color: inkColor('#000000', 'dark') });
    expect(forPaper({ ...head, color: '#d9d9d9' }, 'dark')).toMatchObject({
      color: fillColor('#d9d9d9', 'dark'),
    });
    expect(forPaper({ ...head, transparency: 60 }, 'dark')).toMatchObject({
      color: fillColor('#000000', 'dark'),
    });
  });
});
