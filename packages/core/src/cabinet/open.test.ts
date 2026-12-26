// 3D s otevřenými dvířky (navrh-editor-skrine 5, E3): dvířka otočená o 90° ven kolem pantu, úchytka s nimi,
// zásuvka i s korpusem vyjede; ostatní dílce stojí; model se nemění.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { openCabinetSolids } from './open.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-editor-skrine 5 / E3 3D otevřená';
const ys = (s: { faces: readonly (readonly { x: number; y: number }[])[] }) => s.faces.flat().map((p) => p.y);
const xs = (s: { faces: readonly (readonly { x: number; y: number }[])[] }) => s.faces.flat().map((p) => p.x);

describe('E3 – 3D s otevřenými dvířky', () => {
  it(`${P}: dvířka s pantem vlevo stojí po otevření kolmo před levou stranou, zásuvka vyjede, korpus stojí`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 1000,
      height: 2000,
      depth: 600,
    });
    const cid = id as string;
    f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
    f.run('cabinet.setSpace', {
      cabinetId: cid,
      path: [0],
      front: 'door',
      hinge: 'left',
      handle: { template: 'handleBar' },
    });
    f.run('cabinet.setSpace', { cabinetId: cid, path: [1], front: 'drawers', drawers: 2 });
    const c = f.model.cabinets[cid] as Cabinet;
    const closed = new Map(cabinetSolids(f.model, c).map((s) => [s.key, s]));
    const open = new Map(openCabinetSolids(f.model, c).map((s) => [s.key, s]));
    const door = c.boards.find((b) => b.role === 'door')!;
    const d = open.get(`board:${door.id}`)!;
    // Otevřená dvířka: úzká v x (tloušťka), dlouhá ven před skříň (y < 0).
    expect(Math.max(...xs(d)) - Math.min(...xs(d))).toBeLessThan(30);
    expect(Math.min(...ys(d))).toBeLessThan(-400);
    expect(Math.max(...xs(d))).toBeLessThan(40);
    // Úchytka jde s dvířky ven.
    const handle = [...open.values()].filter((s) => s.boardId === `handle:${door.id}`);
    expect(handle.length).toBeGreaterThan(0);
    for (const s of handle) expect(Math.min(...ys(s))).toBeLessThan(-300);
    // Zásuvka i její korpus vyjede stejně, bok korpusu stojí.
    const front = c.boards.find((b) => b.role === 'drawerFront')!;
    const dy =
      Math.min(...ys(open.get(`board:${front.id}`)!)) - Math.min(...ys(closed.get(`board:${front.id}`)!));
    expect(dy).toBeLessThan(-100);
    const box = c.boards.find((b) => b.role === 'drawerBox')!;
    expect(
      Math.min(...ys(open.get(`board:${box.id}`)!)) - Math.min(...ys(closed.get(`board:${box.id}`)!)),
    ).toBeCloseTo(dy, 6);
    const side = c.boards.find((b) => b.role === 'carcass')!;
    expect(open.get(`board:${side.id}`)).toEqual(closed.get(`board:${side.id}`));
  });
});
