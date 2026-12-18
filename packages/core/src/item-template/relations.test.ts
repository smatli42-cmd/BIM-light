// Míry a vztahy šablony PS1 (docs/navrh-p2b-sablony.md 4.1, 4.3, 5.2, akceptace PS1 v kap. 10).
import { describe, expect, it } from 'vitest';
import { formatIssue } from './formula/ast.ts';
import { MAX_PARAMS } from './formula/limits.ts';
import { resolveMeasures, validateParams, type ParamDef } from './measures.ts';
import { evaluateRelations, orderDerived, type DerivedDef } from './relations.ts';

const S = 'navrh-p2b-sablony';
const mm = (key: string, d: number, min?: number, max?: number, step?: number): ParamDef => ({
  key,
  label: key,
  unit: 'mm',
  default: d,
  ...(min !== undefined && { min }),
  ...(max !== undefined && { max }),
  ...(step !== undefined && { step }),
});

/** Míry a vztahy stolku z návrhu 4.3. */
const STOLEK: ParamDef[] = [
  mm('šířka', 1200, 600, 2000, 10),
  mm('hloubka', 600, 400, 1000),
  mm('výška', 420, 300, 600),
  mm('deska', 40, 18, 60),
  mm('noha', 50, 30, 80),
  { key: 'police', label: 'Police', unit: 'ano/ne', default: 1 },
];
const STOLEK_CHECK = [{ formula: 'z_police + 2*deska < výška', message: 'Police musí být pod deskou.' }];

describe(`${S} / 4.1 míry`, () => {
  it(`${S} / 4.1: česká jména bez mezer, vyhrazená slova a dvojí jméno jsou chyba`, () => {
    expect(validateParams(STOLEK)).toEqual([]);
    expect(validateParams([mm('výška_sedu', 450)])).toEqual([]);
    const bad = validateParams([mm('výška sedu', 1), mm('2noha', 1), mm('if', 1), mm('x', 1), mm('x', 2)]);
    expect(bad.map(formatIssue)).toEqual([
      'params[0].key: jméno „výška sedu“ nesmí obsahovat mezeru (použijte podtržítko)',
      'params[1].key: jméno „2noha“ smí mít jen písmena, číslice a podtržítko a nesmí začínat číslicí',
      'params[2].key: jméno „if“ je vyhrazené slovo jazyka vzorců',
      'params[4].key: míra „x“ je v šabloně dvakrát',
    ]);
  });

  it(`${S} / 4.1: rozsah, krok, jednotky a volby se kontrolují v definici`, () => {
    const bad = validateParams([
      mm('a', 5000, 600, 2000),
      mm('b', 10, 20, 5),
      mm('c', 10, undefined, undefined, 0),
      { key: 'd', label: 'd', unit: 'ano/ne', default: 2 },
      { key: 'e', label: 'e', unit: 'ks', default: 2.5 },
      { key: 'f', label: 'f', unit: 'mm', default: 'kulatý', options: ['hranatý'] },
      { key: 'g', label: '', unit: 'm' as never, default: 1 },
      { key: 'h', label: 'h', unit: 'mm', default: 5, options: ['5'] },
    ]);
    expect(bad.map((i) => i.path)).toEqual([
      'params[0].default',
      'params[1].min',
      'params[1].default',
      'params[2].step',
      'params[3].default',
      'params[4].default',
      'params[5].default',
      'params[6].label',
      'params[6].unit',
      'params[7].default',
    ]);
    const many = Array.from({ length: MAX_PARAMS + 1 }, (_, i) => mm(`m${i}`, 1));
    expect(validateParams(many)[0]!.message).toBe('šablona má 61 měr, nejvýš 60');
  });

  it(`${S} / 4.4: hodnota mimo rozsah se ořízne a nahlásí, krok přichytí`, () => {
    const r = resolveMeasures(STOLEK, { šířka: 2504, výška: 250, police: true, noha: 45 });
    expect(r.values.get('šířka')).toBe(2000);
    expect(r.values.get('výška')).toBe(300);
    expect(r.values.get('police')).toBe(1);
    expect(r.values.get('hloubka')).toBe(600);
    expect(r.adjusted).toEqual([
      { key: 'šířka', from: 2504, to: 2000 },
      { key: 'výška', from: 250, to: 300 },
    ]);
    expect(resolveMeasures(STOLEK, { šířka: 1234 }).values.get('šířka')).toBe(1230);
    expect(r.issues).toEqual([]);
  });

  it(`${S} / 4.1: desetinný krok nehlásí úpravu hodnoty, která na kroku leží`, () => {
    const r = resolveMeasures([mm('t', 0.2, 0, 1, 0.1)], { t: 0.3 });
    expect(r.values.get('t')).toBe(0.3);
    expect(r.adjusted).toEqual([]);
  });

  it(`${S} / 4.1: neznámá míra a neplatná volba v hodnotách se nahlásí s návrhem`, () => {
    const typ: ParamDef = {
      key: 'typ',
      label: 'Typ',
      unit: 'mm',
      default: 'kulatý',
      options: ['kulatý', 'hranatý'],
    };
    const r = resolveMeasures([...STOLEK, typ], { sirka: 1000, typ: 'kulaty' });
    expect(r.values.get('typ')).toBe('kulatý');
    expect(r.issues.map(formatIssue)).toEqual([
      'values.typ: neplatná volba „kulaty“ – myslel jste „kulatý“? (volby: kulatý, hranatý)',
      'values.sirka: neznámá míra „sirka“ – myslel jste „šířka“?',
    ]);
  });
});

describe(`${S} / 5.2 vztahy`, () => {
  it(`${S} / 4.3: stolek – vztah z_police a kontrola police pod deskou`, () => {
    const derived: DerivedDef[] = [{ key: 'z_police', formula: '150' }];
    const ok = evaluateRelations(STOLEK, derived, STOLEK_CHECK);
    expect(ok.issues).toEqual([]);
    expect(ok.values.get('z_police')).toBe(150);
    expect(ok.failed).toEqual([]);
    const high = [{ key: 'z_police', formula: '250' }];
    const low = evaluateRelations(STOLEK, high, STOLEK_CHECK, { výška: 300 });
    expect(low.failed).toEqual([{ index: 0, message: 'Police musí být pod deskou.' }]);
  });

  it(`${S} / 5.2: vztahy se seřadí podle závislostí`, () => {
    const derived: DerivedDef[] = [
      { key: 'c', formula: 'b * 2' },
      { key: 'b', formula: 'a_ + 1' },
      { key: 'a_', formula: 'šířka / 2' },
    ];
    expect(orderDerived(STOLEK, derived)).toEqual({ order: ['a_', 'b', 'c'], issues: [] });
    expect(evaluateRelations(STOLEK, derived, []).values.get('c')).toBe(1202);
  });

  it(`${S} / 10 PS1: kruh a = b + 1, b = a − 1 → chyba s výpisem kruhu`, () => {
    const derived: DerivedDef[] = [
      { key: 'a', formula: 'b + 1' },
      { key: 'b', formula: 'a − 1' },
      { key: 'c', formula: 'a * 2' },
      { key: 'd', formula: 'šířka' },
    ];
    const r = orderDerived(STOLEK, derived);
    expect(r.issues.map(formatIssue)).toEqual(['derived.a: kruh mezi vztahy: a → b → a']);
    expect(r.order).toEqual(['d']);
    const self = orderDerived(STOLEK, [{ key: 'x', formula: 'x + 1' }]);
    expect(self.issues[0]!.message).toBe('kruh mezi vztahy: x → x');
  });

  it(`${S} / 5.2: chyba ve vztahu s cestou; závislý vztah nehlásí zavádějící chybu`, () => {
    const r = evaluateRelations(
      STOLEK,
      [
        { key: 'půl', formula: 'šířkaa / 2' },
        { key: 'nula', formula: 'deska / (noha - noha)' },
        { key: 'dál', formula: 'nula + 1' },
        { key: 'noha', formula: '1' },
      ],
      [{ formula: 'hloubkaa > 0', message: 'x' }],
    );
    expect(r.issues.map(formatIssue)).toEqual([
      'derived.půl: neznámá míra „šířkaa“ – myslel jste „šířka“? (znak 1)',
      'derived.noha: jméno „noha“ už má jiná míra nebo vztah',
      'derived.nula: dělení nulou (znak 1)',
      'derived.dál: nelze spočítat – závisí na chybném vztahu „nula“',
      'checks[0].formula: neznámá míra „hloubkaa“ – myslel jste „hloubka“? (znak 1)',
    ]);
  });

  it(`${S} / 5.1: překlep ve volbě ve vzorci se nahlásí místo tichého „ne“`, () => {
    const typ: ParamDef = {
      key: 'typ',
      label: 'Typ',
      unit: 'mm',
      default: 'kulatý',
      options: ['kulatý', 'hranatý'],
    };
    const r = evaluateRelations(
      [typ, ...STOLEK],
      [{ key: 'r', formula: 'if(typ = "kulaty", šířka / 2, 0)' }],
      [{ formula: 'deska = "tenká"', message: 'x' }],
    );
    expect(r.issues.map(formatIssue)).toEqual([
      'derived.r: míra „typ“ nemá volbu „kulaty“ – myslel jste „kulatý“? (volby: kulatý, hranatý) (znak 10)',
      'checks[0].formula: míra „deska“ nemá volby, nelze ji porovnat s textem (znak 1)',
    ]);
  });
});
