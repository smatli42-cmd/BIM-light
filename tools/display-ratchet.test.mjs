// Ráčna nastavení zobrazení (návrh nastavení zobrazení 2026-12-08, etapa NZ1; základy 5, 11, 32): počet míst,
// kde generátor kresby sám volí pero nebo typ čáry nebo větví podle podrobnosti, smí jen klesat. Seznam
// dnešních míst je tools/display-ratchet.json; mimo něj je to chyba ESLintu (eslint.config.js).
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countRatchet } from './display-ratchet-count.mjs';
import { readRatchet } from './display-ratchet.mjs';

/** Strop celkového počtu – SMÍ SE JEN SNIŽOVAT (etapy NZ3–NZ6 převádějí generátory na položky kresby). */
const MAX_TOTAL = 40;

describe('návrh nastavení zobrazení / ráčna: generátory nevolí pero, typ čáry ani podrobnost samy', () => {
  const stored = readRatchet();

  it('návrh nastavení zobrazení / ráčna: počty v generátorech sedí se seznamem (víc = chyba, míň = sniž číslo)', async () => {
    const now = await countRatchet();
    const files = [...new Set([...Object.keys(stored), ...Object.keys(now)])].sort();
    const grown = files.filter((f) => (now[f] ?? 0) > (stored[f] ?? 0));
    const shrunk = files.filter((f) => (now[f] ?? 0) < (stored[f] ?? 0));
    expect(
      grown.map((f) => `${f}: ${stored[f] ?? 0} → ${now[f]}`),
      'Přibylo pevné pero, typ čáry nebo podmínka na podrobnost v generátoru. Přidej položku do katalogu ' +
        '(<druh>/draw-items.ts) a ptej se g.item(…) – docs/STAV-zobrazeni.md.',
    ).toEqual([]);
    expect(
      shrunk.map((f) => `${f}: ${stored[f]} → ${now[f] ?? 0}`),
      'Ubylo – výborně. Zapiš nový stav: node tools/display-ratchet-count.mjs > tools/display-ratchet.json ' +
        '(a sniž MAX_TOTAL v tools/display-ratchet.test.mjs).',
    ).toEqual([]);
  }, 180_000);

  it('návrh nastavení zobrazení / ráčna: celkový počet nepřekročí strop a seznam nemá mrtvé řádky', () => {
    const total = Object.values(stored).reduce((a, b) => a + b, 0);
    expect(total).toBeLessThanOrEqual(MAX_TOTAL);
    expect(Object.keys(stored).filter((f) => !existsSync(f))).toEqual([]);
    expect(Object.values(stored).every((n) => Number.isInteger(n) && n > 0)).toBe(true);
  });
});
