// Ukázky skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08): scéna skladba-uprava a ukázkový dům.
import { describe, expect, it } from 'vitest';
import { allFinishWarnings, finishWarnings } from '../covering/finish-check.ts';
import { roomFloor } from '../covering/room-finish.ts';
import { sequentialIds } from '../ids/index.ts';
import { slabThickness } from '../slab/geometry.ts';
import { buildSample } from './build.ts';
import { HOUSE } from './house.ts';
import { FINISH_BUILDUP_SCENE } from './scenes-skladba-uprava.ts';
import { coveringShade } from '../covering/look.ts';

describe('STAV-povrchy / skladba × úprava: ukázky', () => {
  it('scéna skladba-uprava: koupelna hlásí omítku a dlažbu dvakrát, pokoj je v pořádku', () => {
    const m = buildSample(FINISH_BUILDUP_SCENE, sequentialIds());
    const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
    const room = Object.values(m.rooms).find((r) => r.name === 'Pokoj')!;
    const codes = new Set(finishWarnings(m, bath).map((w) => w.code));
    expect([...codes].sort()).toEqual(['floor-no-top', 'plaster-twice']);
    expect(finishWarnings(m, room)).toEqual([]);
    expect(coveringShade(m, m.coveringTypes['cov-paint-white']!)).toBe('NCS S 0502-Y');
  });

  it('ukázkový dům: podlahy mají nášlapnou vrstvu, tloušťka skladby zůstala 150, žádné upozornění', () => {
    const m = buildSample(HOUSE, sequentialIds());
    expect(allFinishWarnings(m)).toEqual([]);
    const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
    const floor = roomFloor(m, bath)!;
    expect(m.materials[floor.top!.materialId]?.name).toBe('Dlažba keramická šedá');
    expect(slabThickness(m, floor.slab.typeId)).toBe(150);
    expect(m.schedules['schedule-room-finishes']).toBeDefined();
  });
});
