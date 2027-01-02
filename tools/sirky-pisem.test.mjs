// Šířky písma výkresu v tabulkách sedí se souborem písma, kterým se kreslí okno, výkres i PDF
// (docs/STAV-styly-tabulek.md 18). Ostatní písma v repu nejsou, jejich tabulku měří tools/sirky-pisem.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PdfFont } from '../packages/core/src/pdf/font/font.ts';
import { tableTextWidth } from '../packages/core/src/table-style/measure.ts';

const T = 'STAV-styly-tabulek 18';
const font = new PdfFont(new Uint8Array(readFileSync('apps/web/src/assets/fonts/osifont.ttf')));
/** Obtah tučného písma bez vlastního řezu (pdf/text.ts). */
const FAKE_BOLD = 1 / 56;
const real = (text, bold) => (font.shape(text).width / (font.capRatio + (bold ? FAKE_BOLD : 0))) * 2.5;
const part = { font: 'osifont', size: 2.5, bold: false, italic: false, upper: false, spacing: 0 };
const SAMPLES = [
  ...['Plocha [m²]', 'dřevěná třívrstvá', 'WC', '1 250,50', 'Illit ď ť ľ', '900 × 1970', 'ŽLUŤOUČKÝ KŮŇ'],
  ...['Průchod [mm]', 'klika–klika, rozeta', 'Ø 125 (½“)'],
];

describe(T, () => {
  it(`${T}: osifont je nejvýš o 3 % širší než ve skutečnosti a nikdy užší`, () => {
    for (const bold of [false, true])
      for (const text of SAMPLES) {
        const ratio = tableTextWidth({ ...part, bold }, text) / real(text, bold);
        expect(ratio, text).toBeGreaterThan(1);
        expect(ratio, text).toBeLessThan(1.03);
      }
    expect(real('Plocha [m²]', true)).toBeCloseTo(15.37, 1);
  });
});
