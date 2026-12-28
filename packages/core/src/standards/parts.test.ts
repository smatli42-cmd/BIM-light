// Úplnost převzetí nastavení a šablony: nová část modelu, nové pole nastavení zobrazení nebo údaj projektu se musí
// zařadit (část, obecné nastavení, nebo výjimka s důvodem) – jinak by ho Převzít nastavení tiše vynechalo.
import { describe, expect, it } from 'vitest';
import { RECORD_PARTS, SINGLE_PARTS } from '../integrity/names.ts';
import type { Project } from '../model/types.ts';
import { ITEM_PARTS } from '../rules/items.ts';
import type { DisplaySettings } from '../style/types.ts';
import { GLOBAL_ITEMS, NOT_GLOBALS } from './globals.ts';
import { NOT_STANDARDS, STANDARDS_PARTS, STANDARDS_SLOTS } from './parts.ts';

/** Všechna pole typu; chybějící nebo přebývající = chyba překladu. */
const DISPLAY: Record<keyof DisplaySettings, true> = {
  ...{ schemaVersion: true, layers: true, layerCombinations: true, rules: true, overrideCombinations: true },
  ...{ styles: true, penTable: true, baseGraphics: true, lineMeanings: true, categoryGraphics: true },
  ...{ paperSizes: true, farArea: true, hatches: true, sheetGraphics: true, appearances: true },
  ...{ labelTypes: true, labelDefaults: true },
};
const PROJECT: Record<keyof Project, readonly string[]> = {
  ...{ id: ['id'], name: ['name'], georef: ['georef'], templateRef: ['templateRef'] },
  ...{ roomArea: ['roomArea'], roofWindowRules: ['roofWindowRules'], drainageRules: ['drainageRules'] },
  ...{ foundationRules: ['foundationRules'], shelfSpans: ['shelfSpans'] },
  info: ['projectInfo', 'infoFields'],
};
const known = new Set([...GLOBAL_ITEMS.map((g) => g.key), ...Object.keys(NOT_GLOBALS)]);

describe('navrh-sablony-pohledy / část 5.1: části nastavení', () => {
  it('navrh-sablony-pohledy / část 5.1: každá část modelu s definicemi je buď částí převzetí, nebo vyjmenovaná výjimka', () => {
    const defs = RECORD_PARTS.filter((p) => !ITEM_PARTS.includes(p));
    const listed = [
      ...STANDARDS_SLOTS.filter((s) => !s.startsWith('display.')),
      ...Object.keys(NOT_STANDARDS),
    ];
    expect([...listed].sort()).toEqual([...defs].sort());
    expect(new Set(listed).size).toBe(listed.length);
    for (const why of Object.values(NOT_STANDARDS)) expect(why.length).toBeGreaterThan(10);
  });

  it('navrh-sablony-pohledy / část 5.1: každé pole nastavení zobrazení je část se záznamy nebo obecné nastavení', () => {
    const slots = STANDARDS_SLOTS.filter((s) => s.startsWith('display.')).map((s) => s.slice(8));
    expect(Object.keys(DISPLAY).filter((k) => !known.has(k) && !slots.includes(k))).toEqual([]);
  });

  it('pokyn uživatele 2026-12-28 / šablona: každý údaj projektu a jednotlivá část modelu se přebírá, nebo má důvod', () => {
    expect(Object.values(PROJECT).flatMap((keys) => keys.filter((k) => !known.has(k)))).toEqual([]);
    const single = SINGLE_PARTS.filter((p) => p !== 'project' && p !== 'display');
    expect(single.filter((p) => !known.has(p))).toEqual([]);
  });

  it('navrh-sablony-pohledy / část 5.1: klíče částí jsou jedinečné a každá má popisek a výchozí režim', () => {
    const keys = STANDARDS_PARTS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of STANDARDS_PARTS) expect(p.label.length, p.key).toBeGreaterThan(2);
    // Přepsání typu, skladby nebo materiálu mění prvky: výchozí je „jen nové“.
    for (const p of STANDARDS_PARTS.filter((x) => x.group === 'types'))
      expect(p.defaultMode, p.key).toBe('new-only');
  });
});
