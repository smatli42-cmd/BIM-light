// Jazyk vzorců PS1 (docs/navrh-p2b-sablony.md 5.1–5.2, akceptace PS1 v kap. 10).
import { describe, expect, it } from 'vitest';
import { FormulaError, formatIssue, issueOf, type FormulaValue } from './ast.ts';
import { evaluateFormula, evaluateNumber } from './evaluate.ts';
import { MAX_FORMULA_DEPTH, MAX_FORMULA_LENGTH } from './limits.ts';
import { nameFromLabel, nameProblem } from './names.ts';
import { parseFormula } from './parser.ts';

const S = 'navrh-p2b-sablony';
const scope = (o: Record<string, FormulaValue>) => new Map(Object.entries(o));
const val = (f: string, o: Record<string, FormulaValue> = {}) => evaluateFormula(f, scope(o));
const err = (f: string, o: Record<string, FormulaValue> = {}) => {
  const v = val(f, o);
  expect(v).toBeInstanceOf(FormulaError);
  return v as FormulaError;
};

describe(`${S} / 5.1 jazyk`, () => {
  it(`${S} / 10 PS1: 2 + 3*4 = 14 (přednost operátorů)`, () => {
    expect(val('2 + 3*4')).toBe(14);
    expect(val('(2 + 3) * 4')).toBe(20);
    expect(val('10 - 4 - 3')).toBe(3);
    expect(val('12 / 3 / 2')).toBe(2);
  });

  it(`${S} / 5.1: mocnina zprava, unární minus slabší než mocnina, desetinná tečka`, () => {
    expect(val('2^3^2')).toBe(512);
    expect(val('-2^2')).toBe(-4);
    expect(val('2 * -3')).toBe(-6);
    expect(val('1.5 + .5')).toBe(2);
    expect(val('5 − 2')).toBe(3);
  });

  it(`${S} / 10 PS1: if(police, 150, 0) podle míry ano/ne`, () => {
    expect(val('if(police, 150, 0)', { police: 1 })).toBe(150);
    expect(val('if(police, 150, 0)', { police: 0 })).toBe(0);
    expect(val('IF(police, 150, 0)', { police: 1 })).toBe(150);
  });

  it(`${S} / 5.1: porovnání a spojky česky i anglicky, ano/ne = 1/0`, () => {
    const o = { šířka: 1200, výška: 420 };
    expect(val('šířka > 1000 a výška < 500', o)).toBe(1);
    expect(val('šířka > 1000 and výška > 500', o)).toBe(0);
    expect(val('šířka < 1000 nebo výška <= 420', o)).toBe(1);
    expect(val('ne šířka = 1200', o)).toBe(0);
    expect(val('NOT (šířka <> 1200) OR 0', o)).toBe(1);
    expect(val('šířka >= 1200 a šířka != 1300 a výška == 420', o)).toBe(1);
  });

  it(`${S} / 10 PS1: krátké jméno „a“ je míra, spojkou jen mezi výrazy`, () => {
    expect(val('a + 1', { a: 2 })).toBe(3);
    expect(val('a a b', { a: 1, b: 0 })).toBe(0);
  });

  it(`${S} / 5.1: funkce min, max, clamp, round, floor, ceil, roundTo, abs, sqrt`, () => {
    expect(val('min(3, 1, 2) + max(4, 9)')).toBe(10);
    expect(val('clamp(2500, 600, 2000)')).toBe(2000);
    expect(val('round(2.5) + floor(2.9) + ceil(2.1)')).toBe(3 + 2 + 3);
    expect(val('roundTo(1234, 10)')).toBe(1230);
    expect(val('abs(-5) + sqrt(16)')).toBe(9);
  });

  it(`${S} / 5.1: úhly ve stupních, pi`, () => {
    expect(val('sin(30)')).toBeCloseTo(0.5);
    expect(val('cos(60)')).toBeCloseTo(0.5);
    expect(val('tan(45)')).toBeCloseTo(1);
    expect(val('atan(1)')).toBeCloseTo(45);
    expect(val('pi')).toBeCloseTo(Math.PI);
  });

  it(`${S} / 5.1: text jen jako volba míry (typ = "kulatý")`, () => {
    expect(val('typ = "kulatý"', { typ: 'kulatý' })).toBe(1);
    expect(val('typ <> „kulatý“', { typ: 'hranatý' })).toBe(1);
    expect(err('typ + 1', { typ: 'kulatý' }).message).toContain('lze jen porovnat');
    expect(err('šířka = "x"', { šířka: 1 }).message).toBe('nelze porovnat číslo s textem');
  });
});

describe(`${S} / 5.2 chyby a limity`, () => {
  it(`${S} / 10 PS1: šířkaa → „myslel jste šířka“ s cestou a místem`, () => {
    const e = err('2 * šířkaa', { šířka: 1200, hloubka: 600 });
    expect(e.message).toBe('neznámá míra „šířkaa“ – myslel jste „šířka“?');
    expect(formatIssue(issueOf('parts[2].dx', e))).toBe(
      'parts[2].dx: neznámá míra „šířkaa“ – myslel jste „šířka“? (znak 5)',
    );
    expect(err('sirka', { šířka: 1 }).message).toContain('myslel jste „šířka“');
    expect(err('xyz', { šířka: 1 }).message).toBe('neznámá míra „xyz“');
  });

  it(`${S} / 10 PS1: dělení nulou a odmocnina záporného čísla → chyba, ne pád ani NaN`, () => {
    expect(err('1 / (a - a)', { a: 5 }).message).toBe('dělení nulou');
    expect(err('sqrt(-1)').message).toContain('odmocnina ze záporného čísla');
    expect(err('10^400').message).toBe('výsledek není konečné číslo');
    expect(err('tan(90)').message).toContain('není definován');
    expect(err('roundTo(5, 0)').message).toContain('kladný');
  });

  it(`${S} / 10 PS1: vzorec delší než 500 znaků → chyba`, () => {
    const ok = 'min(' + Array(247).fill(1).join(',') + ')';
    expect(ok.length).toBeLessThanOrEqual(MAX_FORMULA_LENGTH);
    expect(typeof val(ok)).toBe('number');
    const long = '1'.repeat(MAX_FORMULA_LENGTH + 1);
    expect(err(long).message).toBe('vzorec je delší než 500 znaků (501)');
  });

  it(`${S} / 5.2: hloubka stromu nejvýš 32`, () => {
    const nest = (n: number) => '('.repeat(n) + '1' + ')'.repeat(n);
    expect(val(nest(MAX_FORMULA_DEPTH - 1))).toBe(1);
    expect(err(nest(MAX_FORMULA_DEPTH + 1)).message).toContain('příliš vnořený');
    const chain = (n: number) => '1' + '+1'.repeat(n - 1);
    expect(val(chain(MAX_FORMULA_DEPTH))).toBe(MAX_FORMULA_DEPTH);
    expect(err(chain(MAX_FORMULA_DEPTH + 2)).message).toContain('příliš vnořený');
  });

  it(`${S} / 5.1: porovnání v závorce řetězením není`, () => {
    expect(val('(1 < 2) = 1')).toBe(1);
    expect(val('(3 > 0) <> (2 > 0)')).toBe(0);
    expect(val('1 < 2 a 2 < 3')).toBe(1);
  });

  it(`${S} / 5.1: rovnost čísel s tolerancí (0.1 + 0.2 = 0.3)`, () => {
    expect(val('0.1 + 0.2 = 0.3')).toBe(1);
    expect(val('0.1 + 0.2 <> 0.3')).toBe(0);
  });

  it(`${S} / 5.2: syntaktické chyby česky s místem`, () => {
    const at = (f: string) => {
      const e = parseFormula(f) as FormulaError;
      return [e.message, e.span.start + 1];
    };
    expect(at('2 +')).toEqual(['vzorec končí příliš brzy', 4]);
    expect(at('(2 + 3')).toEqual(['čekal jsem „)“, ale je tu konec vzorce', 7]);
    expect(at('2 3')).toEqual(['nečekané „3“ za koncem výrazu', 3]);
    expect(at('2 # 3')).toEqual(['nečekaný znak „#“', 3]);
    expect(at('min()')[0]).toBe('funkce min chce aspoň 1 argumentů, dostala 0');
    expect(at('clamp(1, 2)')[0]).toBe('funkce clamp chce 3 argumentů, dostala 2');
    expect(at('1 < 2 < 3')[0]).toContain('nelze řetězit');
    expect(at('"abc')[0]).toContain('neukončený text');
  });

  it(`${S} / 5: eval ani jiné volání ven nejde – neznámá funkce s návrhem`, () => {
    expect((parseFormula('eval("1")') as FormulaError).message).toBe('neznámá funkce „eval“');
    expect((parseFormula('mx(1, 2)') as FormulaError).message).toBe(
      'neznámá funkce „mx“ – myslel jste „max“?',
    );
    expect(parseFormula('constructor')).toMatchObject({ kind: 'name' });
    expect(err('constructor').message).toBe('neznámá míra „constructor“');
    for (const f of ['__proto__(1)', 'constructor(1)', 'toString(1)', 'hasOwnProperty(1)']) {
      expect((parseFormula(f) as FormulaError).message).toContain('neznámá funkce');
    }
  });

  it(`${S} / 5.2: strom v mezipaměti podle textu, číslo je vzorec`, () => {
    expect(parseFormula('šířka / 2')).toBe(parseFormula('šířka / 2'));
    expect(evaluateNumber(150)).toBe(150);
    expect(evaluateNumber('typ', scope({ typ: 'a' }))).toBeInstanceOf(FormulaError);
  });
});

describe('navrh-p2b-sablony PS6: jméno míry z názvu', () => {
  it('navrh-p2b-sablony PS6: závorky, číslice na začátku, vyhrazené a obsazené jméno', () => {
    expect(nameFromLabel('Odsazení (nohy)', [])).toBe('odsazení_nohy');
    expect(nameFromLabel('2. police', [])).toBe('m_2_police');
    expect(nameFromLabel('N', [])).toBe('m_n');
    expect(nameFromLabel('Noha', ['noha', 'noha_2'])).toBe('noha_3');
    expect(nameProblem(nameFromLabel('***', []))).toBeUndefined();
  });
});
