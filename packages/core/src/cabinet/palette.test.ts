// Dekor skříně z palety (připomínka uživatele 2026-12-11 / 7, E3): celá skříň / čela / role / dílce,
// materiál z knihovny, barva ve 3D (materiál tělesa), jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardMaterialId } from './materials.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka 7 / E3 materiály';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 800,
    height: 1500,
    depth: 400,
    doors: 2,
    shelves: 1,
  });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const mat = (name: string) => Object.values(f.model.materials).find((m) => m.name === name)?.id;
  return { f, id: id as string, c, mat };
}

describe('E3 – dekor z palety', () => {
  it(`${P}: čela ořech, korpus zůstane bílý; materiál se načte z knihovny; 3D těleso dvířek má ořech`, () => {
    const { f, id, c, mat } = cab();
    expect(mat('LTD ořech dekor')).toBeUndefined();
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-walnut', target: 'fronts' });
    const walnut = mat('LTD ořech dekor');
    expect(walnut).toBeDefined();
    const door = c().boards.find((b) => b.role === 'door')!;
    const side = c().boards.find((b) => b.role === 'carcass')!;
    expect([boardMaterialId(c(), door), boardMaterialId(c(), side)]).toEqual([walnut, mat('LTD bílá')]);
    expect(cabinetSolids(f.model, c()).find((s) => s.boardId === door.id)?.materialId).toBe(walnut);
    expect(c().roles.door.decor).toBe('ořech');
  });

  it(`${P}: dílec vlastní dekor; pak celá skříň antracit zruší vlastní materiál dílců; Zpět`, () => {
    const { f, id, c, mat } = cab();
    const door = c().boards.find((b) => b.role === 'door')!;
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-black', target: 'boards', boardIds: [door.id] });
    expect(
      boardMaterialId(
        c(),
        c().boards.find((b) => b.id === door.id)!,
      ),
    ).toBe(mat('LTD černá'));
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-anthracite', target: 'cabinet' });
    const all = new Set(c().boards.map((b) => boardMaterialId(c(), b)));
    expect([...all]).toEqual([mat('LTD antracit')]);
    f.editor.undo();
    expect(
      boardMaterialId(
        c(),
        c().boards.find((b) => b.id === door.id)!,
      ),
    ).toBe(mat('LTD černá'));
  });

  it(`${P}: kontrola E3 – přebarvený dílec má v seznamu dílců svůj dekor, ne dekor role`, () => {
    const { f, id, c } = cab();
    const door = c().boards.find((b) => b.role === 'door')!;
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-walnut', target: 'boards', boardIds: [door.id] });
    const rows = cabinetParts(f.model, c());
    expect(rows.find((r) => r.boardIds.includes(door.id))?.decor).toBe('ořech');
    expect(rows.find((r) => r.role === 'door' && !r.boardIds.includes(door.id))?.decor).not.toBe('ořech');
  });

  it(`${P}: role bez role a dílce bez výběru příkaz odmítne`, () => {
    const { f, id } = cab();
    expect(() => f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-oak', target: 'role' })).toThrow();
    expect(() => f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-oak', target: 'boards' })).toThrow();
  });

  it(`${P}: hrana ABS následuje dekor (dvířka bílá → ABS … bílá, dílec s vlastním dekorem také)`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-white', target: 'fronts' });
    const rows = () => cabinetParts(f.model, c());
    expect(rows().find((r) => r.role === 'door')?.edge).toBe('ABS 2 mm bílá');
    const door = c().boards.find((b) => b.role === 'door')!;
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-black', target: 'boards', boardIds: [door.id] });
    expect(rows().find((r) => r.boardIds.includes(door.id))?.edge).toBe('ABS 2 mm černá');
  });

  it('revize 2026-12-24 / RN-90: dekor na celou skříň nechá zrcadlo a sklo, roli skla jde přebarvit zvlášť', () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 1000, height: 2000, depth: 600 },
    }) as [string];
    const c = () => f.model.cabinets[id]!;
    const at = { orientation: 'front', y: 10, z: 100, length: 300, width: 900 };
    const [mirror] = f.run('cabinet.addBoard', { cabinetId: id, role: 'mirror', x: 50, ...at });
    const [glass] = f.run('cabinet.addBoard', { cabinetId: id, role: 'glass', x: 400, ...at });
    const roles = () => [c().roles.mirror, c().roles.glass];
    const boards = () => c().boards.filter((b) => b.id === mirror || b.id === glass);
    const before = [roles(), boards()];
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-oak', target: 'cabinet' });
    expect([roles(), boards()]).toEqual(before);
    expect(c().roles.carcass.materialId).toBe(c().roles.door.materialId);
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-oak', target: 'role', role: 'glass' });
    expect(c().roles.glass.materialId).toBe(c().roles.carcass.materialId);
  });
});
