// Návrh Editor 2D -2, lišta B (ř. „B Posun Kopie Otočit…“, část 4.2 Úpravy): každá úprava ze skupiny B je
// v sadě úprav 2D kresby, kterou nabízí každá plocha (Editor 2D, řez, výkres, razítko). Připomínka uživatele
// 2026-12-16: „při editování 2D prvků nevidím ikony prodloužit a oříznout“.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DRAFT_EDIT_TOOLS } from './toolset.ts';

const T = 'navrh-editor-2d-2 / lišta B';
/** Název v návrhu → začátek popisku nástroje v sadě. */
const NAMES: Record<string, string> = {
  Posun: 'Přesunout',
  Kopie: 'Kopírovat',
  Otočit: 'Otočit',
  Zrcadlit: 'Zrcadlit',
  Měřítko: 'Měřítko',
  Protáhnout: 'Protáhnout',
  Odsadit: 'Odsadit',
  Oříznout: 'Oříznout',
  Prodloužit: 'Prodloužit',
  Zaoblit: 'Zaoblit',
  Zkosit: 'Zkosit',
};

describe(T, () => {
  const doc = readFileSync('docs/navrh-editor-2d-2.md', 'utf8');
  const row = doc.split('\n').find((l) => l.startsWith('├ B')) ?? '';
  const named = row
    .replace(/^├ B\s*/, '')
    .split(/[│\s]+/)
    .filter((w) => w in NAMES);

  it(`${T}: řádek B v návrhu jmenuje úpravy`, () => {
    expect(named.length).toBeGreaterThanOrEqual(11);
  });

  it.each(named)(`${T}: %s je v sadě úprav 2D kresby`, (name) => {
    const label = NAMES[name] ?? name;
    expect(DRAFT_EDIT_TOOLS.some((d) => d.label.startsWith(label) && (d.group ?? 'edit') === 'edit')).toBe(
      true,
    );
  });
});
