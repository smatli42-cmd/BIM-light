// Skutečné šířky písem v tabulkách (docs/STAV-styly-tabulek.md 18, připomínka uživatele 2027-01-02: „za názvem sloupce
// je ještě hodně místa a text přeskočí na další řádek“). Proti souboru písma je měří tools/sirky-pisem.test.mjs.
// Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { tableTextWidth, wrapTableText } from './measure.ts';
import { must, project, T, texts } from './testing.ts';

const part = (font: string | null, more = {}) => ({
  ...{ font, size: 2.5, bold: false, italic: false, upper: false, spacing: 0 },
  ...more,
});

const SAMPLES = [
  'Plocha [m²]',
  'dřevěná třívrstvá',
  'WC',
  '1 250,50',
  'Illit ď ť ľ',
  '900 × 1970',
  'ŽLUŤOUČKÝ KŮŇ',
];

describe(`${T} 18: šířka textu`, () => {
  it(`${T} 18: písmo výkresu počítá i s širším ISOCPEUR, řezy a velká písmena mají vlastní šířku`, () => {
    for (const text of SAMPLES)
      expect(tableTextWidth(part(null), text)).toBeGreaterThanOrEqual(tableTextWidth(part('osifont'), text));
    expect(tableTextWidth(part('ISOCPEUR'), 'Plocha')).toBe(tableTextWidth(part(null), 'Plocha'));
    const wide = (more: object, name = 'Arial') => tableTextWidth(part(name, more), 'Označení 12');
    expect(wide({ bold: true })).toBeGreaterThan(wide({}));
    expect(wide({ upper: true })).toBeGreaterThan(wide({}));
    expect(wide({ spacing: 0.5 })).toBeCloseTo(wide({}) + 11 * 0.5);
    expect(wide({ italic: true }, 'Times New Roman')).not.toBe(wide({}, 'Times New Roman'));
    // Háček ď a ť písmeno rozšíří, znak mimo seznam šířku má.
    expect(tableTextWidth(part('Calibri'), 'ť')).toBeGreaterThan(tableTextWidth(part('Calibri'), 't'));
    expect(tableTextWidth(part('Arial'), 'Ж')).toBeGreaterThan(1);
  });

  it(`${T} 18: „Plocha [m²]“ se zalomí, až když se opravdu nevejde`, () => {
    const { draw, look } = project();
    const head = () => texts(draw()).filter((t) => /Plocha|m²/.test(t.text) && !/\d/.test(t.text)).length;
    // Tučný osifont 2,5 mm má „Plocha [m²]“ široké 15,37 mm (tools/sirky-pisem.test.mjs), okraj 1,5 mm z obou stran.
    look({ columns: { area: { width: 15.37 + 3 + 0.4 } } });
    expect(head()).toBe(1);
    look({ columns: { area: { width: 15.37 + 3 - 0.1 } } });
    expect(head()).toBe(2);
  });

  it(`${T} 18: ani širší ISOCPEUR nepřeteče přes čáru`, () => {
    const text = 'Keramická dlažba v koupelně, mrazuvzdorná, lepená do tmelu';
    for (const width of [18, 30, 47, 80])
      for (const line of wrapTableText(part(null), text, width, { split: true, slack: 1.2 }))
        expect(tableTextWidth(part(null), line)).toBeLessThanOrEqual(width + 1.2);
  });

  it(`${T} 1: výkaz bez stylu má šířky sloupců jako dosud, s úpravou podle skutečného písma`, () => {
    const { look, places } = project();
    const width = () => places().columns.map((c) => c.x1 - c.x0);
    const plain = width();
    // 0,62 výšky na znak s rezervou 1,25 a okraj 1,5 mm z obou stran.
    expect(plain[2]).toBe(Math.ceil('Plocha [m²]'.length * 2.5 * 0.62 * 1.25 + 3));
    look({ parts: { head: { color: '#1d3768' } } });
    expect(must(width()[2])).toBeLessThan(must(plain[2]));
  });
});
