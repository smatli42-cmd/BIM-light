import { describe, expect, it } from 'vitest';
import { fitPattern, lineDashMm, patternLength } from './fit.ts';
import { LINE_ELEMENT_MM, LINE_TYPE_LIBRARY, LINE_TYPES, lineTypeDef } from './library.ts';
import { LINE_TYPE_GROUPS, lineTypeShortName } from './groups.ts';
import { defaultLineMeanings } from '../style/items/meanings.ts';

const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);

describe('typy čar (katalog-typu-car)', () => {
  it('ISO 128-20 / prvky: čárka 12d, mezera 3d, dlouhá 24d, krátká 6d, tečka 1d, velká mezera 18d (d = 0,5 mm)', () => {
    const d = 0.5;
    expect(LINE_ELEMENT_MM).toEqual({
      dash: 12 * d,
      gap: 3 * d,
      longDash: 24 * d,
      shortDash: 6 * d,
      dot: 1 * d,
      space: 18 * d,
    });
  });

  it('ISO 128-20 / typ 02: čárkovaná = čárka, mezera; typ 04 čerchovaná; typ 05 dvojčerchovaná; typ 07 tečkovaná', () => {
    expect(LINE_TYPE_LIBRARY.dashed.pattern).toEqual([6, 1.5]);
    expect(LINE_TYPE_LIBRARY['dash-dot'].pattern).toEqual([12, 1.5, 0.5, 1.5]);
    expect(LINE_TYPE_LIBRARY['dash-double-dot'].pattern).toEqual([12, 1.5, 0.5, 1.5, 0.5, 1.5]);
    expect(LINE_TYPE_LIBRARY.dotted.pattern).toEqual([0.5, 1.5]);
    expect(LINE_TYPE_LIBRARY.solid.pattern).toEqual([]);
  });

  it('katalog-typu-car / knihovna: každý typ má název, číslo ISO, použití a sudý vzor začínající čárkou', () => {
    for (const id of LINE_TYPES) {
      const t = LINE_TYPE_LIBRARY[id];
      expect(t.id).toBe(id);
      expect(t.name.length).toBeGreaterThan(2);
      expect(t.use.length).toBeGreaterThan(5);
      expect(t.pattern.length % 2).toBe(0);
      expect(t.pattern.every((v) => v > 0)).toBe(true);
    }
  });

  it('katalog-typu-car / data: původní čtyři ids zůstávají (projekty bez migrace), neznámé id = plná', () => {
    expect(LINE_TYPES.slice(0, 4)).toEqual(['solid', 'dashed', 'dotted', 'dash-dot']);
    expect(lineTypeDef('neznámá').id).toBe('solid');
  });

  it('ISO 128-20 / kap. 4: čára začíná i končí čárkou – délka = n × vzor + čárka', () => {
    for (const L of [20, 37.3, 100, 251]) {
      const dash = lineDashMm('dash-dot', L);
      const n = Math.round((L - dash[0]!) / sum(dash));
      expect(n * sum(dash) + dash[0]!).toBeCloseTo(L, 6);
    }
  });

  it('ISO 128-20 / kap. 4: vzor se přizpůsobí délce nejvýš o polovinu, poměr prvků zůstává', () => {
    const p = LINE_TYPE_LIBRARY.dashed.pattern;
    const f = fitPattern(p, 50);
    expect(f[0]! / f[1]!).toBeCloseTo(p[0]! / p[1]!, 9);
    expect(f[0]! / p[0]!).toBeGreaterThan(0.5);
    expect(f[0]! / p[0]!).toBeLessThan(2);
  });

  it('ISO 128-20 / krátké čáry: kratší než polovina čárky + vzoru = plná', () => {
    expect(lineDashMm('dash-dot', 5)).toEqual([]);
    expect(lineDashMm('dashed', 6)).toEqual([]);
    expect(lineDashMm('dashed', 8)).toHaveLength(2);
    expect(lineDashMm('solid', 100)).toEqual([]);
    expect(lineDashMm('dashed', 0)).toEqual([]);
  });

  it('základ 29 / čárkování na papíře: vzor nezávisí na měřítku (čára 100 mm na papíře = stejné čárky)', () => {
    // Stejná čára na papíře v 1:50 (5 m) a 1:200 (20 m): stejné pole v mm na papíře.
    expect(lineDashMm('dashed', 5000 / 50)).toEqual(lineDashMm('dashed', 20000 / 200));
    expect(patternLength('dashed')).toBe(7.5);
  });

  it('ČSN 01 3420 / použití: nad řezem dvojčerchovaně (opraveno 2026-12-06), osa a stopa řezu čerchovaně, skryté čárkovaně (U1)', () => {
    // Od NZ1 jsou použití typů čar data projektu (významy čar, style/items/meanings.ts) – tovární hodnoty.
    const use = defaultLineMeanings();
    expect(use.above.lineType).toBe('dash-double-dot-fine');
    expect(use.hidden.lineType).toBe('dashed');
    expect(use.axis.lineType).toBe('dash-dot');
    expect(use.sectionPlane.lineType).toBe('dash-dot');
  });
});

describe('STAV-okna-dvere RC 50 (připomínka uživatele 2026-12-12 – dvojčerchovaná moc velká)', () => {
  it('STAV-okna-dvere RC 50: dvojčerchovaná drobná – stejné pořadí čárka, tečka, tečka; perioda pětina dvojčerchované', () => {
    const fine = LINE_TYPE_LIBRARY['dash-double-dot-fine'].pattern;
    const full = LINE_TYPE_LIBRARY['dash-double-dot'].pattern;
    expect(fine).toHaveLength(full.length);
    const sum = (p: readonly number[]) => p.reduce((a, b) => a + b, 0);
    expect(sum(fine)).toBeLessThan(sum(full) / 3);
    expect((fine[0] ?? 0) > (fine[2] ?? 0) && fine[2] === fine[4]).toBe(true);
    expect(defaultLineMeanings().above.lineType).toBe('dash-double-dot-fine');
  });
});

describe('STAV-editor-2d / ED2b 5: pořádek v typech čar (základní typ ISO + varianty)', () => {
  it('každý typ čáry je právě v jedné skupině; základní typy jsou ISO 01, 02, 04, 05, 07', () => {
    const all = LINE_TYPE_GROUPS.flatMap((g) => [g.base, ...g.variants]);
    expect([...all].sort()).toEqual([...LINE_TYPES].sort());
    expect(new Set(all).size).toBe(all.length);
    expect(LINE_TYPE_GROUPS.map((g) => LINE_TYPE_LIBRARY[g.base].iso)).toEqual([
      '01',
      '02',
      '04',
      '05',
      '07',
    ]);
  });

  it('varianta má krátký název bez základního slova, samostatný typ normy s číslem ISO', () => {
    expect(lineTypeShortName('dashed')).toBe('čárkovaná');
    expect(lineTypeShortName('dashed-short')).toBe('krátká');
    expect(lineTypeShortName('dashed-spaced')).toBe('řídká · ISO 03');
    expect(lineTypeShortName('long-short-dash')).toBe('s čárkou · ISO 08');
  });
});
