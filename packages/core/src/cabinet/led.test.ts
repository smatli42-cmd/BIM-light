// LED pásek na desce nábytku (menu nábytku E7 bod 2): délka podle desky, strany a hrany, kresba, výpis, náraz, zrcadlo.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetClashes } from './clash.ts';
import { fittingBoxes } from './fittings.ts';
import { boardBox } from './frame.ts';
import { cabinetFittings } from './handles.ts';
import { mirroredCabinet } from './mirror.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'maketa-menu-nabytku 5 / E7';

function shelfCab() {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0), width: 900, height: 2000, depth: 350 };
  const [id] = f.run('cabinet.create', at);
  const cabinetId = id as string;
  f.run('cabinet.setSpace', { cabinetId, path: [], front: 'none', shelves: 2 });
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const board = (test: (b: Cabinet['boards'][number]) => boolean) => c().boards.find(test)!;
  const add = (host: string, p: object = {}) =>
    f.run('cabinet.addFitting', { cabinetId, kind: 'led', host, ...p });
  const box = (i = 0) => fittingBoxes(c(), c().fittings![i]!)[0]![0]!;
  return { f, cabinetId, c, board, add, box };
}
const shelf = (t: ReturnType<typeof shelfCab>) => t.board((b) => b.role.startsWith('shelf'));

describe(`${P} 2: LED pásek`, () => {
  it(`${P} 2: pod policí 25 mm od přední hrany v délce police; po změně šířky skříně se přizpůsobí`, () => {
    const t = shelfCab();
    t.add(shelf(t).id);
    const k = boardBox(shelf(t));
    expect(t.box()).toEqual({ x: k.x + 20, y: k.y + 25, z: k.z - 8, dx: k.dx - 40, dy: 17, dz: 8 });
    t.f.run('cabinet.setCorpus', { cabinetId: t.cabinetId, width: 1200 });
    expect(t.box().dx).toBeCloseTo(k.dx - 40 + 300, 6);
    const row = cabinetFittings(t.c(), t.f.model).find((r) => r.kind === 'led')!;
    expect(row).toMatchObject({ count: 1 });
    expect(row.name).toContain(`délka ${Math.round(t.box().dx)} mm`);
    expect(cabinetSolids(t.f.model, t.c()).some((s) => s.boardId === 'fit:k1:0')).toBe(true);
    expect(cabinetClashes(t.f.model)).toEqual([]);
  });

  it(`${P} 2: bok – svisle u přední hrany dovnitř; hrana, odsazení, zapuštění a konce jdou zadat i vrátit`, () => {
    const t = shelfCab();
    const side = t.board((b) => b.gen === 'sideLeft' || (b.role === 'carcass' && b.orientation === 'side'));
    t.f.run('cabinet.setSpace', { cabinetId: t.cabinetId, path: [], shelves: 0 });
    t.add(side.id, { offset: 40, ends: 0 });
    const k = boardBox(side);
    expect(t.box()).toMatchObject({ x: k.x + k.dx, y: k.y + 40, z: k.z, dx: 8, dy: 17, dz: k.dz });
    const set = (p: object) =>
      t.f.run('cabinet.updateFitting', { cabinetId: t.cabinetId, fittingId: 'k1', ...p });
    set({ edge: 'top', recessed: true });
    expect(t.box()).toMatchObject({ dz: 17, dx: 1 });
    set({ edge: null, offset: null, ends: null, recessed: false });
    expect(t.c().fittings).toEqual([{ id: 'k1', kind: 'led', host: side.id }]);
  });

  it(`${P} 2: pole jiného kování a hrana mimo desku se odmítnou`, () => {
    const t = shelfCab();
    const host = shelf(t).id;
    expect(() => t.add(host, { length: 500 })).toThrow(/délku podle desky/);
    expect(() => t.add(host, { edge: 'top' })).toThrow(/jen podél/);
    expect(() =>
      t.f.run('cabinet.addFitting', { cabinetId: t.cabinetId, kind: 'pin', host, ends: 5 }),
    ).toThrow(/nemá/);
  });

  it(`${P} 2: zrcadlo přehodí levou hranu na pravou; v půdorysu je vidět jako zakryté kování`, () => {
    const t = shelfCab();
    t.add(shelf(t).id, { edge: 'left' });
    expect(mirroredCabinet(t.c()).fittings![0]).toMatchObject({ edge: 'right' });
    const drawn = drawView(t.f.model, t.f.viewId).primitives.filter((p) => p.source.role.includes('fit:k1'));
    expect(drawn.length).toBeGreaterThan(0);
  });

  it(`${P} 2: příčka pod policí, do které pásek vede, se nahlásí`, () => {
    const t = shelfCab();
    t.add(t.board((b) => b.gen === 'top').id);
    expect(cabinetClashes(t.f.model)).toEqual([]);
    t.f.run('cabinet.splitSpace', { cabinetId: t.cabinetId, path: [], dir: 'cols', count: 2 });
    expect(cabinetClashes(t.f.model).map((x) => x.message)).toEqual([
      expect.stringMatching(/LED pásek .*naráží/),
    ]);
  });
});
