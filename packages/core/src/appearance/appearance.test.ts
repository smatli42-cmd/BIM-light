// Knihovna povrchů (navrh-povrchove-srafy 4.2, 4.6; pokyn uživatele 2026-12-11): čistě grafická, ve stromu
// kategorií, volné zdroje (CC0 textury, RAL), v každém projektu a přenosná Převzít nastavení.
import { describe, expect, it } from 'vitest';
import { libraryHatch } from '../hatch/registry.ts';
import { errors, project, projectFile } from '../standards/testing.ts';
import { fixture } from '../testing/fixture.ts';
import { allAppearances, findAppearance, withAppearance } from './project.ts';
import { APPEARANCE_LIBRARY } from './registry.ts';
import { APPEARANCE_CATEGORIES } from './types.ts';

const P = 'navrh-povrchove-srafy 4.6';

describe(`${P}: knihovna povrchů`, () => {
  it(`${P}: 40–60 povrchů výběru (bez Materiály a úpravy – Rozhodl Code 27) s jedinečným českým názvem; každá kategorie kromě Vlastní má aspoň dva`, () => {
    const picks = APPEARANCE_LIBRARY.filter((a) => a.category !== 'materialy');
    expect(picks.length).toBeGreaterThanOrEqual(40);
    expect(picks.length).toBeLessThanOrEqual(60);
    expect(new Set(APPEARANCE_LIBRARY.map((a) => a.name)).size).toBe(APPEARANCE_LIBRARY.length);
    for (const c of APPEARANCE_CATEGORIES.filter((x) => x.key !== 'vlastni'))
      expect(APPEARANCE_LIBRARY.filter((a) => a.category === c.key).length, c.label).toBeGreaterThanOrEqual(
        2,
      );
  });

  it(`${P} (pokyn uživatele: jen grafika): povrch nemá šrafu řezu ani fyzikální vlastnosti; šrafa je modelová`, () => {
    for (const a of APPEARANCE_LIBRARY) {
      expect(Object.keys(a).filter((k) => ['lambda', 'density', 'cutHatchId', 'mu'].includes(k))).toEqual([]);
      if (a.hatchId) expect(libraryHatch(a.hatchId)?.units, a.id).toBe('model');
    }
  });

  it(`${P} (repo je veřejné): textury jen odkazem na CC0 z ambientCG nebo Poly Haven`, () => {
    const tex = APPEARANCE_LIBRARY.flatMap((a) => (a.texture ? [a.texture] : []));
    expect(tex.length).toBeGreaterThan(5);
    for (const t of tex) {
      expect(t.license).toBe('CC0');
      expect(t.url).toMatch(/^https:\/\/(ambientcg\.com|polyhaven\.com)\/a\/[A-Za-z0-9_]+$/);
    }
  });

  it(`${P}: nový projekt vidí celou knihovnu, v souboru má jen kopie použitých povrchů`, () => {
    const f = fixture();
    expect(allAppearances(f.model.display).length).toBeGreaterThanOrEqual(APPEARANCE_LIBRARY.length);
    expect(findAppearance(f.model.display, 'povrch.cihla-cervena')?.name).toMatch(/Lícová cihla/);
    const d = withAppearance(f.model.display, 'povrch.zamkova-dlazba');
    expect(d?.appearances?.['povrch.zamkova-dlazba']?.source?.libraryId).toBe('bim-light-appearances');
    expect(d?.hatches['hatch.zamkova-200']).toBeDefined();
    expect(withAppearance(f.model.display, 'povrch.neni')).toBeNull();
  });

  it('Rozhodl Code 16: materiály knihovny odkazují na povrchy knihovny (obklad, terasa, krytiny)', () => {
    const f = fixture();
    f.run('material.load', { keys: ['cladding-wood', 'decking'] });
    const looks = Object.values(f.model.materials).flatMap((m) => (m.appearanceId ? [m.appearanceId] : []));
    expect(looks).toEqual(expect.arrayContaining(['povrch.modrin-prkna-svisle', 'povrch.terasa-modrin']));
    for (const id of looks) expect(f.model.display.appearances?.[id], id).toBeDefined();
  });

  it(`${P}: Převzít nastavení › Povrchy přenese vlastní povrch i jeho vlastní šrafu`, () => {
    const src = project(1);
    const [hatch] = src.run('hatch.create', {
      name: 'Šindel 400',
      units: 'model',
      module: { width: 400, height: 150, joint: 0, bond: 'half' },
    });
    src.run('appearance.create', { name: 'Šindel modřínový', color: '#a07040', hatchId: hatch });
    const t = project(2);
    t.run('project.applyStandards', {
      source: projectFile(src),
      parts: { appearances: ['Šindel modřínový'] },
    });
    const look = Object.values(t.model.display.appearances ?? {}).find((a) => a.name === 'Šindel modřínový');
    expect(look?.category).toBe('vlastni');
    expect(t.model.display.hatches[look?.hatchId ?? '']?.module?.width).toBe(400);
    expect(errors(t.model)).toEqual([]);
  });
});
