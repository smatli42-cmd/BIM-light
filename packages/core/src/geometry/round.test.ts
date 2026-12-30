// Stejné číslo ve výkazu i na výkrese (revize 30. 12. 2026): výkaz zaokrouhloval půlku nahoru, razítko místnosti,
// kóta v metrech a odstup v situaci dolů (počítač drží 1,005 o kousek menší).
import { describe, expect, it } from 'vitest';
import { formatDimension, formatLength } from '../dimension/format.ts';
import { areaM2, areaText } from '../room/queries.ts';
import { formatCell } from '../schedule/fields.ts';
import { metres } from '../site-plan/draw-house.ts';
import { DEFAULT_DIMENSION_FORMAT } from '../style/dimension-settings.ts';
import { decimalText, roundDecimals } from './round.ts';

const FIELD = { key: 'a', label: 'Plocha', unit: 'm²', decimals: 2, sum: true, type: 'number' } as never;

describe('katalog kreslení 3 / výkazy: jedno číslo všude stejně', () => {
  it('revize 30. 12. 2026: plocha v razítku a ve výkazu je stejná i na půlce', () => {
    // 2 001 × 5 000 mm = 10,005 m².
    expect(areaText(2001 * 5000)).toBe('10,01 m²');
    for (let width = 1000; width < 6000; width++) {
      const mm2 = width * 5000;
      expect(areaText(mm2)).toBe(`${formatCell(FIELD, mm2 / 1e6)} m²`);
      expect(areaM2(mm2)).toBe(Number(formatCell(FIELD, mm2 / 1e6).replace(',', '.')));
    }
  });

  it('revize 30. 12. 2026: kóta a odstup v metrech na dvě místa zaokrouhlí 1 005 mm na 1,01', () => {
    const f = { ...DEFAULT_DIMENSION_FORMAT, unit: 'm', decimals: 2, trailingZeros: true } as const;
    for (const mm of [1005, 1015, 1025, 2675, 8165]) {
      const want = `${((mm + 5) / 1000).toFixed(2).replace('.', ',')}`;
      expect(formatDimension(mm, f)).toBe(want);
      expect(metres(mm)).toBe(want);
    }
    // Otočená stěna měří o zlomek méně, číslo je přesto stejné.
    expect(formatDimension(1012.5 - 1e-9, { ...f, unit: 'mm', decimals: 0 })).toBe('1 013');
    expect(formatLength(12.25 - 1e-9)).toBe('12,3');
  });

  it('revize 30. 12. 2026: záporná čísla a nula bez znaménka minus u nuly', () => {
    expect(roundDecimals(-1.005, 2)).toBe(-1.01);
    expect(Object.is(roundDecimals(-0.001, 2), 0)).toBe(true);
    expect(decimalText(-0.001, 2)).toBe('0,00');
    expect(formatDimension(-0.01)).toBe('0');
  });
});
