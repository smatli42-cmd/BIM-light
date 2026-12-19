// Poloha úchytky (STAV-nabytek E4e náhled 3, připomínka uživatele 2026-12-13 / 3): svisle / vodorovně, nahoře /
// uprostřed / dole, odsazení od boční a horní / dolní hrany; bez nastavení dnešní pravidlo.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardBox } from './frame.ts';
import { cabinetHandles } from './handles.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek E4e náhled 3 / poloha madla';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 800,
    depth: 600,
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  f.run('cabinet.setSpace', {
    cabinetId: cid,
    path: [0],
    front: 'door',
    hinge: 'right',
    handle: { template: 'handleBar' },
  });
  f.run('cabinet.setSpace', {
    cabinetId: cid,
    path: [1],
    front: 'drawers',
    drawers: 2,
    handle: { template: 'handleBar' },
  });
  const c = () => f.model.cabinets[cid] as Cabinet;
  const door = () => {
    const h = cabinetHandles(c(), f.model).find(
      (x) => c().boards.find((b) => b.id === x.frontId)?.role !== 'drawerFront',
    )!;
    return { h: h.box!, k: boardBox(c().boards.find((b) => b.id === h.frontId)!) };
  };
  return { f, id: cid, c, door };
}

describe(P, () => {
  it(`${P}: dvířka – vodorovně nahoře 50 mm od hrany, na střed šířky`, () => {
    const { f, id, door } = cab();
    f.run('cabinet.setHandle', { cabinetId: id, path: [0], orient: 'horizontal', place: 'top', edge: 50 });
    const { h, k } = door();
    expect(h.dx).toBeGreaterThan(h.dz);
    expect(h.z + h.dz).toBe(k.z + k.dz - 50);
    expect(h.x + h.dx / 2).toBeCloseTo(k.x + k.dx / 2, 6); // Jiná rozteč (cabinet.setSpace) polohu nechá.
    f.run('cabinet.setSpace', {
      cabinetId: id,
      path: [0],
      handle: { template: 'handleBar', params: { length: 256 } },
    });
    expect(door().h.z + door().h.dz).toBe(k.z + k.dz - 50);
  });

  it(`${P}: dvířka – svisle dole, osa 70 mm od hrany; null vrátí výchozí`, () => {
    const { f, id, door } = cab();
    const before = door().h;
    f.run('cabinet.setHandle', { cabinetId: id, path: [0], place: 'bottom', side: 70 });
    const { h, k } = door();
    expect(h.dz).toBeGreaterThan(h.dx);
    expect(h.z).toBe(k.z + 60);
    expect(h.x + h.dx / 2).toBe(k.x + 70);
    f.run('cabinet.setHandle', { cabinetId: id, path: [0], place: null, side: null });
    expect(door().h).toEqual(before);
  });

  it(`${P}: zásuvky – svislé madlo uprostřed; bez madla příkaz odmítne`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setHandle', { cabinetId: id, path: [1], orient: 'vertical' });
    const fronts = c().boards.filter((b) => b.role === 'drawerFront');
    for (const h of cabinetHandles(c(), f.model).filter((x) => fronts.some((b) => b.id === x.frontId))) {
      const k = boardBox(fronts.find((b) => b.id === h.frontId)!);
      expect(h.box!.dz).toBeGreaterThan(h.box!.dx);
      expect(h.box!.z + h.box!.dz / 2).toBeCloseTo(k.z + k.dz / 2, 6);
    }
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], handle: { template: 'push' } });
    const r = f.editor.execute('cabinet.setHandle', { cabinetId: id, path: [1], place: 'top' });
    expect(r.ok ? '' : r.error.message).toMatch(/nemá madlo ani knoflík/);
  });
});
