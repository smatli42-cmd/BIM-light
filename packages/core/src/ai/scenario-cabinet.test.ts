// AI scénář – nábytek na míru N1 (docs/navrh-nabytek-na-miru.md): jen JSON voláními skříň zády ke stěně
// místnosti z pomůcky korpus, kontrola dílců dotazem cabinet.list, změna materiálu dvířek (role), úprava
// jednoho dílce, nové rozměry pomůckou a smazání.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Board {
  id: string;
  role: string;
  name: string;
  hinge?: string;
  material: string | null;
  thickness: number;
}
interface CabRow {
  id: string;
  mark: string;
  angle: number;
  size: { width: number; height: number; depth: number };
  boards: Board[];
  roles: Record<string, { material: string | null }>;
}

const P = 'navrh-nabytek N1';

describe(`AI scénář: ${P} / skříň na míru`, () => {
  it(`${P} / skříň ke stěně z korpusu, role a dílec, nové rozměry, smazání`, () => {
    const c = start();
    const [left] = room(c);
    const [id] = c.ai.call<string[]>('cabinet.create', {
      wallId: left,
      point: { x: 200, y: 2000 },
      width: 820,
      height: 1500,
      depth: 280,
      plinth: 80,
      shelves: 2,
      doors: 2,
      mark: 'A14',
    });
    let [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.mark).toBe('A14');
    expect(cab?.size).toEqual({ width: 820, height: 1500, depth: 280 });
    expect(cab?.boards.filter((b) => b.role === 'door').map((b) => b.hinge)).toEqual(['left', 'right']);
    expect(cab?.roles['door']?.material).toBe('LTD dub dekor');

    // Dvířka bílá (materiál role), jedna police fixní.
    const white = must(cab?.roles['carcass']?.material);
    const mats = c.ai.call<{ id: string; name: string }[]>('material.list');
    const whiteId = must(mats.find((m) => m.name === white)).id;
    c.ai.call('cabinet.setRole', { cabinetId: id, role: 'door', materialId: whiteId, decor: 'bílá' });
    const shelf = must(cab?.boards.find((b) => b.name === 'police 1'));
    c.ai.call('cabinet.setBoard', { cabinetId: id, boardId: shelf.id, role: 'shelfFixed' });
    [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.boards.find((b) => b.role === 'door')?.material).toBe(white);
    expect(cab?.boards.find((b) => b.id === shelf.id)?.role).toBe('shelfFixed');

    // Širší skříň s jednokřídlými dvířky pomůckou korpus.
    c.ai.call('cabinet.setCorpus', { cabinetId: id, width: 600, doors: 1, hinge: 'right' });
    [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.size.width).toBe(600);
    expect(cab?.boards.filter((b) => b.role === 'door').map((b) => b.hinge)).toEqual(['right']);

    c.ai.call('selection.delete', { cabinetIds: [id] });
    expect(c.ai.call<CabRow[]>('cabinet.list')).toEqual([]);
  });
});
