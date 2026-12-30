// Doplněno podle schválných chyb (revize 29. 12. 2026): míry a údaje výrobního seznamu, které nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetParts } from './parts.ts';
import { boardMaterialId } from './materials.ts';
import { shelfSpans } from './spans.ts';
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

describe('STAV-nabytek 83: sokl skříně', () => {
  /** Skříň se dvěma přihrádkami nad sebou (0 = horní), každá se svými dvířky. */
  function twoDoors(lower: 'full' | 'inset', upper: 'full' | 'inset') {
    const { f, c, by } = drawers('full');
    const cabinetId = c().id;
    f.run('cabinet.setSpace', { cabinetId, path: [], front: 'none' });
    f.run('cabinet.splitSpace', { cabinetId, path: [], dir: 'rows', count: 2 });
    const at = (path: number) => ({ cabinetId, path: [path], front: 'door' });
    f.run('cabinet.setSpace', { ...at(1), overlay: lower });
    f.run('cabinet.setSpace', { ...at(0), overlay: upper });
    f.run('cabinet.setCorpus', { cabinetId, plinthStyle: 'flush' });
    expect(by((b) => b.role === 'door')).toHaveLength(2);
    const [plinth] = by((b) => b.role === 'plinth');
    const low = by((b) => b.role === 'door').sort((a, b) => a.z - b.z)[0];
    const side = by((b) => b.role === 'carcass' && b.orientation === 'side')[0];
    if (!plinth || !low || !side) throw new Error('chybí sokl, dvířka nebo bok');
    return { plinth, low, side };
  }

  it('STAV-nabytek 83: předsazený sokl lícuje jen s čelem nad soklem, naložené čelo výš ho neposune', () => {
    const inset = twoDoors('inset', 'full');
    expect(inset.plinth.y).toBeCloseTo(inset.side.y, 6);
    const full = twoDoors('full', 'inset');
    expect(full.plinth.y).toBeCloseTo(full.low.y, 6);
    expect(full.plinth.y).toBeLessThan(full.side.y - 10);
  });

  it('navrh-linka-spotrebice 7: poznámku o výřezu podle návodu myčky má jen sokl myčky', () => {
    const { f, c } = drawers('full');
    const plinth = cabinetParts(f.model, c()).filter((r) => r.role === 'plinth');
    expect(plinth.map((r) => r.note)).toEqual(['']);
  });
});

describe('STAV-nabytek A4: doporučené rozpětí police podle materiálu', () => {
  it.each([
    ['LTD bílá', 'dtd', 800],
    ['LTD dekor buk', 'dtd', 800],
    ['Buk masiv', 'solid', 900],
    ['MDF lakovaná', 'mdf', 750],
  ])('STAV-nabytek A4: %s – limit řádku %s, %i mm', (name, material, limit) => {
    const f = fixture();
    const size = { width: 1000, height: 900, depth: 400, shelves: 1, doors: 0 };
    const [id = ''] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size });
    const c = f.model.cabinets[id as Id] as Cabinet;
    const shelf = c.boards.find((b) => b.role === 'shelfAdjustable') as Board;
    const materialId = boardMaterialId(c, shelf) ?? '';
    const own = f.model.materials[materialId];
    if (!own) throw new Error('police nemá materiál');
    const m = { ...f.model, materials: { ...f.model.materials, [materialId]: { ...own, name } } };
    const span = shelfSpans(m, c).find((x) => x.boardId === shelf.id);
    expect([span?.material, span?.limit]).toEqual([material, limit]);
    // Dno, strop ani boky korpusu se jako police nehodnotí.
    expect(shelfSpans(m, c).map((x) => x.boardId)).toEqual([shelf.id]);
    // Police mezi boky 1 000 mm je širší než každý z limitů.
    expect(span?.ok).toBe(false);
  });
});

describe('výrobní seznam: každý dílec právě jednou', () => {
  it('revize 30. 12. 2026: ukázky nábytku – pozice jdou po sobě a desky v řádcích dají všechny desky skříně', () => {
    let mixed = 0;
    for (const key of ['a3d', 'atyp-a1', 'atyp-a2', 'nabytek', 'kuchyn', 'linka']) {
      const sample = findSample(key);
      if (!sample) throw new Error(`ukázka ${key} chybí`);
      const m = buildSample(sample, sequentialIds());
      for (const c of Object.values(m.cabinets ?? {})) {
        const rows = cabinetParts(m, c);
        expect(rows.map((r) => r.position)).toEqual(rows.map((_, i) => i + 1));
        const listed = rows.flatMap((r) => r.boardIds).filter((id) => c.boards.some((b) => b.id === id));
        expect(new Set(listed)).toEqual(new Set(c.boards.map((b) => b.id)));
        expect(listed).toHaveLength(c.boards.length);
        if (rows.length > c.boards.length || c.bentBoards?.length) mixed++;
      }
    }
    expect(mixed).toBeGreaterThan(0);
  });
});
