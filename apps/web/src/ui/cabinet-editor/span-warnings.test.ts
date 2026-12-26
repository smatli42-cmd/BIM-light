// Hlášky průhybu nahoře v panelu skříně: police se stejným rozpětím dohromady, ať nezaberou půl panelu.
import { describe, expect, it } from 'vitest';
import { joinSpans } from './FittingProps.tsx';

describe('STAV-nabytek-menu / Z-6: hlášky rozpětí polic', () => {
  it('STAV-nabytek-menu / Z-6: stejná hláška více polic je jednou, jiná zůstane zvlášť', () => {
    const text = 'rozpětí 964 mm, pro DTD 18 doporučeno do 800 mm';
    expect(joinSpans([`Police d7: ${text}`, `Police d8: ${text}`, 'Police d9: rozpětí 1100 mm'])).toEqual([
      `Police d7, d8: ${text}`,
      'Police d9: rozpětí 1100 mm',
    ]);
    expect(joinSpans([])).toEqual([]);
  });
});
