// Zlaté snímky: co platí pro celou sadu. Ukázky samotné jsou po dílech v golden-drawings-<k>.test.mjs,
// popis a zápis nových otisků v golden-drawings.mjs.
import { readdirSync, rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../packages/core/src/index.ts';
import { ALL_STYLES_IN_SECTIONS, DIR, fileOf, HOW, WRITE } from './golden-drawings.mjs';

describe('návrh nastavení zobrazení 5 / hlídač 5: zlaté snímky kresby ukázek', () => {
  it('zlaté snímky: ukázky s řezy ve všech stylech existují', () => {
    const keys = SAMPLES.map((s) => s.key);
    expect(ALL_STYLES_IN_SECTIONS.filter((k) => !keys.includes(k))).toEqual([]);
  });

  it('zlaté snímky: nejsou soubory otisků ukázek, které už neexistují', () => {
    const keys = new Set(SAMPLES.map((s) => s.key));
    const orphans = readdirSync(DIR)
      .map((f) => f.replace(/\.json$/, ''))
      .filter((k) => !keys.has(k));
    if (WRITE) return orphans.forEach((k) => rmSync(fileOf(k)));
    expect(orphans, HOW).toEqual([]);
  });
});
