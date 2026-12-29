// Doplněno podle schválných chyb (revize 29. 12. 2026): míry a údaje výrobního seznamu, které nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetParts } from './parts.ts';
import type { Board, Cabinet } from './types.ts';

/** Skříň 600 × 900 × 560 se třemi zásuvkami daných poměrů. */
function drawers(overlay: 'full' | 'inset') {
  const f = fixture();
  const [id = ''] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 900, depth: 560 },
    ...{ plinth: 100, shelves: 0, doors: 1 },
  });
  const set = (p: object) => f.run('cabinet.setSpace', { cabinetId: id, path: [], ...p });
  set({ front: 'drawers', drawerHeights: [2, 1, 1], overlay });
  const c = () => f.model.cabinets[id as Id] as Cabinet;
  const by = (test: (b: Board) => boolean) => c().boards.filter(test);
  return { f, c, set, by };
}

describe('STAV-nabytek A2: korpus zásuvky a její čelo', () => {
  it.each(['full', 'inset'] as const)(
    'STAV-nabytek A2: čelo %s – bočnice začíná hned za čelem a zásuvka se vejde do své světlosti',
    (overlay) => {
      const { by } = drawers(overlay);
      const fronts = by((b) => b.role === 'drawerFront').sort((a, b) => a.z - b.z);
      const sides = by((b) => b.name.endsWith('bočnice levá')).sort((a, b) => a.z - b.z);
      const [floor, ceiling] = by((b) => b.role === 'carcass' && b.orientation === 'flat').sort(
        (a, b) => a.z - b.z,
      );
      if (!floor || !ceiling) throw new Error('korpus nemá dno a strop');
      expect([fronts.length, sides.length]).toEqual([3, 3]);
      fronts.forEach((front, i) => {
        const side = sides[i] as Board;
        expect(side.y).toBeCloseTo(front.y + front.thickness, 6);
        // 10 mm nad spodkem a 30 mm pod vrškem čela, v krajních zásuvkách ode dna a od stropu korpusu;
        // do 3 mm se liší o spáru mezi čely.
        const low = Math.max(front.z, floor.z + floor.thickness);
        const high = Math.min(front.z + front.width, ceiling.z);
        expect(Math.abs(side.z - (low + 10))).toBeLessThan(3.1);
        expect(Math.abs(side.z + side.width - (high - 30))).toBeLessThan(3.1);
        expect(side.z + side.width).toBeLessThan(ceiling.z - 25);
      });
    },
  );

  it('STAV-nabytek A2: změna jiné vlastnosti přihrádky výšky zásuvek nesrovná, zrušení poměrů ano', () => {
    const { by, set } = drawers('full');
    const heights = () =>
      by((b) => b.role === 'drawerFront')
        .sort((a, b) => a.z - b.z)
        .map((b) => Math.round(b.width));
    const own = heights();
    expect(own[0]).toBeGreaterThan(1.8 * (own[1] ?? 0));
    set({ overlay: 'half' });
    expect(heights()[0]).toBeGreaterThan(1.8 * (heights()[1] ?? 0));
    set({ drawerHeights: null });
    const same = heights();
    expect(same).toHaveLength(3);
    expect(Math.max(...same) - Math.min(...same)).toBeLessThan(25);
  });
});

describe('STAV-nabytek A1: údaje seznamu dílců', () => {
  it('STAV-nabytek A1: každý dílec má v seznamu název svého materiálu', () => {
    const { f, c } = drawers('full');
    const rows = cabinetParts(f.model, c());
    expect(rows.length).toBeGreaterThan(5);
    for (const r of rows) {
      const name = f.model.materials[r.materialId ?? '']?.name;
      expect(name, r.name).toBeTruthy();
      expect(r.material, r.name).toBe(name);
    }
  });
});
