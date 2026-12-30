// Paleta C podle schválené makety (navrh-revize-rozhrani R3): stejné sbalení jako v maketě okna a všechny
// nástroje dosavadních palet na svém místě – hlavní okno, výkres, razítko a Editor 2D.
import { describe, expect, it } from 'vitest';
import { EDITOR_PALETTE } from '../editor2d/palette.ts';
import { D2_GROUPS, D2_SELECT } from '../editor2d/PaletteB.tsx';
import { PALETTE } from '../layout/tool-defs.ts';
import { STAMP_GROUPS } from '../sheet/StampPalette.tsx';
import { TOOLS } from '../sheet/title-block-tools.ts';
import { MODEL_SET, SHEET_SET } from './main-sets.ts';
import { flatTools, menuTools, paletteLayout, paletteLevels, setTools } from './pal-model.ts';

const P = 'navrh-revize-rozhrani R3 / paleta C podle makety';

describe('paleta C', () => {
  it(`${P}: v nízkém okně se zespodu slučují příbuzné nástroje (1366 × 768, 1366 × 650, 1920 × 1000)`, () => {
    // Výška palety v rem (1 rem = 12 px) pod lištami: 1366 × 768 ≈ 48, 1366 × 650 ≈ 38, 1920 × 1000 ≈ 67 (lišty 189 px).
    // Základy a terén (makety N1 a PR1) přidaly do Modelovat dva řádky: v 1366 × 768 se sloučí i příbuzné v Modelovat,
    // v 1366 × 650 se Kreslit 2D sbalí do jednoho tlačítka a v 1920 × 1000 má příbuzné pod jednou ikonou. Prostup základem (Z3) je v rodině čtvrtý, řádek navíc má jen plně rozvinutá paleta.
    // Zařizovací předměty (2026-12-29) přidaly řádek: Modelovat se rozvine od 58 a vše od 78 rem (dřív 55 a 75); tři okna výše beze změny.
    expect(paletteLevels(MODEL_SET.groups, 48)).toEqual([1, 1, 1]);
    expect(paletteLevels(MODEL_SET.groups, 58)).toEqual([0, 1, 1]);
    expect(paletteLevels(MODEL_SET.groups, 38)).toEqual([1, 1, 2]);
    expect(paletteLevels(MODEL_SET.groups, 67)).toEqual([0, 0, 1]);
    expect(paletteLevels(MODEL_SET.groups, 78)).toEqual([0, 0, 0]);
  });

  it('revize 2026-12-30 / jiný počítač: v okně zvětšeného notebooku přibudou sloupce, nástroje nevyjedou z okna', () => {
    const at = (avail: number) =>
      paletteLayout(MODEL_SET.groups, paletteLevels(MODEL_SET.groups, avail), avail);
    // 1366 × 768 a výš beze změny: dva sloupce s nadpisy.
    for (const avail of [38, 48, 67]) expect(at(avail)).toEqual({ cols: 2, heads: true });
    // 1536 × 864 na 125 % ≈ 30 rem, 1366 × 768 na 125 % ≈ 24 rem, na 150 % ≈ 18 rem.
    expect(at(30)).toEqual({ cols: 3, heads: true });
    expect(at(24)).toEqual({ cols: 4, heads: false });
    expect(at(18).heads).toBe(false);
  });

  it(`${P}: hlavní paleta má všechny nástroje dosavadní palety včetně rodin kreslení 2D`, () => {
    const has = new Set(setTools(MODEL_SET).map((t) => t.tool));
    const old = PALETTE.flat().flatMap((d) => (d.flyout ? (d.also ?? []) : [d.tool]));
    expect(old.filter((t) => !has.has(t))).toEqual([]);
  });

  it(`${P}: Nábytek je v paletě (Nový kus nábytku, Předmět, Elektro, Knihovna nábytku…)`, () => {
    const model = MODEL_SET.groups[0]!;
    const furniture = model.tools.find((t) => t.label === 'Nábytek');
    expect(furniture?.family?.map((t) => t.label)).toEqual(['Nový kus nábytku', 'Předmět', 'Elektro']);
    expect(menuTools(model).some((t) => t.action === 'furniture-lib')).toBe(true);
  });

  it(`${P}: výkres má Výběr, Na výkres a Kreslit 2D`, () => {
    expect(SHEET_SET.groups.map((g) => g.name)).toEqual(['Na výkres', 'Kreslit 2D']);
    const sheet = flatTools(SHEET_SET.groups[0]!).map((t) => t.action ?? t.tool);
    expect(sheet).toEqual(['place-view', 'place-table', 'draftDimAligned', 'draftText', 'draftLabel']);
  });

  it(`${P}: razítko má všechny nástroje dosavadní lišty pod stejnými klíči`, () => {
    const ids = new Set(['title-block-tool-select', ...STAMP_GROUPS.flatMap(flatTools).map((t) => t.id)]);
    expect(TOOLS.map((t) => `title-block-tool-${t.key}`).filter((id) => !ids.has(id))).toEqual([]);
  });

  it(`${P}: Editor 2D má všechny nástroje dosavadní palety pod stejnými klíči`, () => {
    const ids = new Set([D2_SELECT.id, ...D2_GROUPS.flatMap(flatTools).map((t) => t.id)]);
    const old = EDITOR_PALETTE.flatMap((g) => g.items).map((it) => `editor2d-tool-${it.id}`);
    expect(old.filter((id) => !ids.has(id))).toEqual([]);
  });
});
