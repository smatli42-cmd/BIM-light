// Migrace 77 → 78 (rozhodnutí uživatele 2026-12-08, skladba × úprava povrchu): materiály knihovny úprav
// přejdou do kategorie Povrchové úpravy, vlastní materiály zůstanou, spoje se nezmění, přibude výpis.
import { describe, expect, it } from 'vitest';
import { COVERING_MATERIALS } from '../covering/library.ts';
import { sequentialIds } from '../ids/global-id.ts';
import { createEmptyProject } from '../model/create.ts';
import { DEFAULT_SCHEDULES, ROOM_FINISHES_SCHEDULE } from '../schedule/defaults.ts';
import { projectV77toV78 } from './migrate-v77.ts';
import { FINISH_CATEGORY, MATERIAL_CATEGORIES } from './types.ts';

const cov = (itemId: string) => ({ libraryId: 'bim-light-coverings', itemId, version: 1 });

describe('STAV-povrchy / migrace 77 → 78: kategorie Povrchové úpravy', () => {
  it('materiál z knihovny úprav změní kategorii, vlastní materiál a jiné knihovny zůstanou', () => {
    const out = projectV77toV78({
      materials: {
        a: { name: 'Malba bílá', category: 'Omítky', source: cov('mat-cov-paint-white') },
        b: { name: 'Moje malba', category: 'Omítky' },
        c: {
          name: 'Omítka',
          category: 'Omítky',
          source: { libraryId: 'bim-light-basic', itemId: 'plaster' },
        },
      },
    })['materials'] as Record<string, Record<string, unknown>>;
    expect(out['a']?.['category']).toBe('Povrchové úpravy');
    expect(out['b']?.['category']).toBe('Omítky');
    expect(out['c']?.['category']).toBe('Omítky');
  });

  it('nová kategorie dostane úroveň priority Omítek projektu (spoje se nezmění)', () => {
    const out = projectV77toV78({
      joinPriorities: { levels: [], categoryLevels: { Omítky: 'moje-uroven' }, policy: '' },
    });
    expect(out['joinPriorities']).toMatchObject({
      categoryLevels: { Omítky: 'moje-uroven', 'Povrchové úpravy': 'moje-uroven' },
    });
  });

  it('doplní výpis povrchových úprav, existující výkaz stejného id nepřepíše', () => {
    const out = projectV77toV78({ schedules: {} })['schedules'] as Record<string, unknown>;
    expect(out[ROOM_FINISHES_SCHEDULE.id]).toEqual(ROOM_FINISHES_SCHEDULE);
    const mine = { id: ROOM_FINISHES_SCHEDULE.id, name: 'Můj' };
    const kept = projectV77toV78({ schedules: { [mine.id]: mine } })['schedules'] as Record<string, unknown>;
    expect(kept[mine.id]).toBe(mine);
  });
});

describe('STAV-povrchy / skladba × úprava 1: kategorie materiálu Povrchové úpravy', () => {
  it('kategorií je deset, Povrchové úpravy hned za Omítkami', () => {
    expect(MATERIAL_CATEGORIES).toHaveLength(10);
    expect(MATERIAL_CATEGORIES.indexOf(FINISH_CATEGORY)).toBe(MATERIAL_CATEGORIES.indexOf('Omítky') + 1);
  });

  it('materiály knihovny úprav jsou v nové kategorii; malby a štuková omítka bez šrafy', () => {
    expect(COVERING_MATERIALS.every((m) => m.category === FINISH_CATEGORY)).toBe(true);
    const byName = (n: string) => COVERING_MATERIALS.find((m) => m.name === n);
    expect(byName('Omítka štuková')?.hatchId).toBe('hatch.bez-srafy');
    expect(byName('Malba bílá')?.hatchId).toBe('hatch.bez-srafy');
  });

  it('nový projekt: jádrová Omítka zůstává ve skladbě (Omítky), úprava má vlastní Omítku štukovou', () => {
    const m = createEmptyProject(sequentialIds());
    const mats = Object.values(m.materials);
    expect(mats.find((x) => x.name === 'Omítka')?.category).toBe('Omítky');
    const stucco = mats.find((x) => x.name === 'Omítka štuková');
    expect(stucco?.category).toBe(FINISH_CATEGORY);
    const type = Object.values(m.coveringTypes).find((t) => t.kind === 'plaster');
    expect(type?.materialId).toBe(stucco?.id);
    expect(m.joinPriorities.categoryLevels[FINISH_CATEGORY]).toBe(m.joinPriorities.categoryLevels['Omítky']);
    expect(Object.keys(m.schedules)).toEqual(DEFAULT_SCHEDULES.map((s) => s.id));
  });
});
