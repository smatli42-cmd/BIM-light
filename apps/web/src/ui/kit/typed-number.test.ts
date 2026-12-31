// Číslo z pole panelu (kontrola panelu 2026-12-29).
import { describe, expect, it } from 'vitest';
import { onNumberRefused, shownNumber, typedNumber } from './typed-number.ts';

describe('pravidla-interakce / kontrola panelu: číslo napsané do pole', () => {
  const said: string[] = [];
  onNumberRefused((text) => said.push(text));
  const why = (text: string, rule?: 'positive') => {
    said.length = 0;
    return [typedNumber(text, rule), said[0]?.replace(' Zůstala původní hodnota.', '')];
  };

  it('čárka, tečka, mezery i dlouhé minus platí', () => {
    expect(['12,5', '12.5', '1 250', '−5', ' 7 '].map((x) => why(x))).toEqual([
      [12.5, undefined],
      [12.5, undefined],
      [1250, undefined],
      [-5, undefined],
      [7, undefined],
    ]);
  });

  it('text, nedopsaný výraz, prázdno, obří číslo a nekladná míra se odmítnou s důvodem', () => {
    expect(why('abc')).toEqual([Number.NaN, '„abc“ není číslo.']);
    expect(why('10+')).toEqual([Number.NaN, '„10+“ není číslo.']);
    expect(why(' ')).toEqual([Number.NaN, 'Pole nejde nechat prázdné.']);
    expect(why('99999999')).toEqual([Number.NaN, '„99999999“ je příliš velké číslo.']);
    expect(why('0', 'positive')).toEqual([Number.NaN, 'Hodnota musí být větší než 0.']);
  });

  it('návrhy 12-30 / A9: pole vezme výpočet, co nejde spočítat, odmítne a meze platí pro výsledek', () => {
    expect(
      ['1200+300', '3000/4', '2*(600+18)', '2,5*1000', '4600-300-300', '-300'].map((x) => why(x)[0]),
    ).toEqual([1500, 750, 1236, 2500, 4000, -300]);
    expect(why('10/0')).toEqual([Number.NaN, '„10/0“ není číslo.']);
    said.length = 0;
    expect(typedNumber('60+60', { min: 0, max: 90 })).toBeNaN();
    expect(said[0]).toContain('Hodnota musí být od 0 do 90.');
  });

  it('spočítaná míra se ukáže na setiny, malé číslo na čtyři místa', () => {
    expect([965.4862258953169, 123.5, -200, 0.035].map(shownNumber)).toEqual([
      '965,49',
      '123,5',
      '-200',
      '0,035',
    ]);
  });
});
