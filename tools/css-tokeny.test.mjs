// Hlídač tokenů vzhledu (návrh revize rozhraní 5.2, etapa R0): mimo theme.css žádná pevná barva ani
// velikost písma, zaoblení jen tokeny. Dnešní porušení v tools/css-tokeny.json smí jen ubývat (R1 a dál).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countCss, countTokens, countTsx } from './css-tokeny.mjs';

/** Strop celkového počtu výjimek – SMÍ SE JEN SNIŽOVAT. */
const MAX_TOTAL = 15;
const stored = JSON.parse(readFileSync('tools/css-tokeny.json', 'utf8'));
const flat = (o) =>
  Object.entries(o).flatMap(([f, kinds]) => Object.entries(kinds).map(([k, n]) => [`${f} › ${k}`, n]));

describe('návrh revize rozhraní 5.2: vzhled ovládání jen z proměnných v theme.css', () => {
  it('návrh revize rozhraní 5.2: pozná pevnou barvu, písmo a zaoblení mimo tokeny', () => {
    expect(countCss('a { color: #fff; background: rgb(0 0 0 / 20%); }')).toEqual({ barva: 2 });
    expect(countCss('a { color: var(--ink); font-size: var(--fs-sm); font: inherit; }')).toEqual({});
    expect(countCss('a { font-size: 1.2rem; font: 600 12px sans-serif; }')).toEqual({ pismo: 2 });
    expect(
      countCss('a { border-radius: var(--r-sm) var(--r-sm) 0 0; border-top-left-radius: 50%; }'),
    ).toEqual({});
    expect(countCss('a { border-radius: 4px; } /* #fff v komentáři */ b:hover { color: red; }')).toEqual({
      zaobleni: 1,
    });
    expect(countTsx(`<i style={{ color: '#f00', fontSize: 12 }} /><b style={{ background: c }} />`)).toEqual({
      barva: 1,
      pismo: 1,
    });
    expect(countTsx(`<i style={{ border: '1px solid #f00', fontSize: 'var(--fs)' }} />`)).toEqual({
      barva: 1,
    });
  });

  it('návrh revize rozhraní 5.2: počty sedí se seznamem výjimek (víc = chyba, míň = sniž čísla)', () => {
    const now = Object.fromEntries(flat(countTokens()));
    const was = Object.fromEntries(flat(stored));
    const keys = [...new Set([...Object.keys(now), ...Object.keys(was)])].sort();
    expect(
      keys.filter((k) => (now[k] ?? 0) > (was[k] ?? 0)).map((k) => `${k}: ${was[k] ?? 0} → ${now[k]}`),
      'Přibyla pevná barva, velikost písma nebo zaoblení. Použij proměnnou z apps/web/src/styles/theme.css ' +
        '(--fs-*, --r-*, barvy), případně ji tam doplň pro oba motivy.',
    ).toEqual([]);
    expect(
      keys.filter((k) => (now[k] ?? 0) < (was[k] ?? 0)).map((k) => `${k}: ${was[k]} → ${now[k] ?? 0}`),
      'Ubylo – výborně. Zapiš nový stav: node tools/css-tokeny.mjs > tools/css-tokeny.json ' +
        '(a sniž MAX_TOTAL v tools/css-tokeny.test.mjs).',
    ).toEqual([]);
  });

  it('návrh revize rozhraní 5.2: výjimek nepřibývá a seznam nemá mrtvé řádky', () => {
    const total = flat(stored).reduce((a, [, n]) => a + n, 0);
    expect(total).toBeLessThanOrEqual(MAX_TOTAL);
    expect(Object.keys(stored).filter((f) => !existsSync(f))).toEqual([]);
    expect(flat(stored).every(([, n]) => Number.isInteger(n) && n > 0)).toBe(true);
  });

  it('fronta 66-3: pořadí vrstev aplikace je jen v theme.css; pevné číslo smí být do 7 (uvnitř panelu)', () => {
    const dir = 'apps/web/src/styles';
    // Soubory nábytku přejdou na --z-popup při jeho příští úpravě.
    const waiting = ['cabinet-atyp.css', 'cabinet-e4.css'];
    const bad = readdirSync(dir)
      .filter((f) => f.endsWith('.css') && f !== 'theme.css' && !waiting.includes(f))
      .flatMap((f) =>
        [...readFileSync(`${dir}/${f}`, 'utf8').matchAll(/z-index:\s*(-?\d+)/g)]
          .filter((m) => Number(m[1]) > 7)
          .map((m) => `${f}: ${m[1]}`),
      );
    expect(bad, 'Použij --z-… z apps/web/src/styles/theme.css, případně tam vrstvu doplň.').toEqual([]);
  });
});
