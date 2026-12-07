// Knihovna materiálů po skupinách (rozhodnutí uživatele 2026-12-08, základ 33): data bez chyb, nový projekt
// dostane jen základní sadu v pevném pořadí, katalog sjednotí všechny knihovny materiálů.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { materialCatalog } from './catalog.ts';
import { MATERIAL_LIBRARY, materialLibraryErrors, NEW_PROJECT_KEYS } from './library.ts';
import { lib } from './library/make.ts';

describe('STAV-materialy / knihovna materiálů po skupinách', () => {
  it('knihovna: jedinečné klíče a názvy, šrafy existují, barvy #rrggbb, λ ρ c μ v rozsahu', () => {
    expect(materialLibraryErrors()).toEqual([]);
    expect(MATERIAL_LIBRARY.length).toBeGreaterThan(NEW_PROJECT_KEYS.length);
  });

  it('kontrola knihovny chytí chybný záznam (neznámá šrafa, barva, λ mimo rozsah, stejný název)', () => {
    const bad = [
      lib('a', 'X', 'Zdivo', 'hatch.neni', 'red', [0, 1, 1, 1]),
      lib('b', 'X', 'Zdivo', 'hatch.zdivo', '#ffffff', [null, null, null, null]),
    ];
    const e = materialLibraryErrors(bad).join(' | ');
    expect(e).toMatch(/šrafa hatch\.neni/);
    expect(e).toMatch(/barva red/);
    expect(e).toMatch(/Tepelná vodivost λ 0 mimo rozsah/);
    expect(e).toMatch(/název X se opakuje/);
  });

  it('nový projekt dostane základní sadu v pevném pořadí s orientačními λ, ρ, c, μ a odkazem na původ', () => {
    const mats = Object.values(fixture().model.materials).filter(
      (m) => m.source?.libraryId === 'bim-light-basic',
    );
    expect(mats.map((m) => m.source?.itemId)).toEqual([...NEW_PROJECT_KEYS]);
    const eps = mats.find((m) => m.name === 'Tepelná izolace EPS');
    expect([eps?.lambda, eps?.density, eps?.heatCapacity, eps?.mu]).toEqual([0.039, 20, 1270, 40]);
    expect(mats.find((m) => m.name === 'Ocel')?.mu).toBeNull();
  });

  it('katalog: základní knihovna + úpravy povrchů + střechy + trámy, stejný název jen jednou', () => {
    const cat = materialCatalog();
    expect(new Set(cat.map((e) => e.key)).size).toBe(cat.length);
    expect(new Set(cat.map((e) => e.material.name)).size).toBe(cat.length);
    const libs = new Set(cat.map((e) => e.library));
    expect([...libs]).toEqual(['Základní', 'Úpravy povrchů', 'Střechy', 'Trámy']);
    expect(cat.find((e) => e.material.name === 'Dřevo')?.library).toBe('Základní');
    expect(cat.some((e) => e.material.name === 'Malba béžová')).toBe(true);
  });
});
