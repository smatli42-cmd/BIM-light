// Revize 29. 12. 2026: předměty, zásuvky a obklad na otočené stěně, u předstěny a v rohu vedle ní.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import type { ElectroElement } from '../electro/types.ts';
import { faceOf } from '../item/mount-types.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { mockupBath } from './test-bath.ts';

function bath() {
  const c = mockupBath();
  const id = (name: string, p: object) => must(c.ai.call<string[]>(name, p)[0]);
  const item = (i: string) => must(c.ai.model().items?.[i]);
  const el = (i: string) => c.ai.model().electroElements[i];
  const host = (i: string) => faceOf(item(i))?.host;
  const front = (from: number, to: number, o: object = {}) =>
    id('wallFront.create', { wallId: c.top, from, to, ...o });
  const socket = (wallId: string, offset: number, o: object = {}) =>
    id('electro.create', { typeId: 'et-socket', wallId, offset, side: 'ref', ...o });
  const sound = () => checkIntegrity(c.ai.model()).filter((i) => i.severity === 'error');
  return { ...c, id, item, el, host, front, socket, sound };
}
type Bath = ReturnType<typeof bath>;
const on = (e: ElectroElement | undefined) => (e?.host.kind === 'wall' ? [e.host.wallId, e.host.side] : e);

describe('základ 4 / otočená stěna: co je na líci, zůstane v místnosti', () => {
  it('základ 4: předmět, zásuvka i obklad přejdou na druhý líc a Zpět vše vrátí', () => {
    const c = bath();
    const e = c.socket(c.top, 2700);
    const key = `${c.top}:ref`;
    c.ai.call('covering.setZones', {
      roomId: c.roomId,
      wallId: c.top,
      side: 'ref',
      zones: [{ typeId: 'cov-plaster', top: null }],
    });
    const old = c.ai.model();
    const cover = old.rooms[c.roomId]?.coverings?.wallOverrides?.[key];
    expect(cover).toBeTruthy();
    c.ai.call('wall.flipSide', { wallIds: [c.top] });
    for (const i of [c.wc, c.basin, c.shower]) {
      expect(c.host(i)).toEqual({ wall: c.top, face: 'opp' });
      expect(c.item(i).rotation).toBe(0);
    }
    expect(c.item(c.wc).point.y).toBeCloseTo(1700);
    expect(on(c.el(e))).toEqual([c.top, 'opp']);
    expect(c.ai.model().rooms[c.roomId]?.coverings?.wallOverrides).toEqual({ [`${c.top}:opp`]: cover });
    expect(c.sound()).toEqual([]);
    c.ai.call('wall.flipSide', { wallIds: [c.top] });
    expect(c.ai.model().items).toEqual(old.items);
    expect(c.ai.model().electroElements).toEqual(old.electroElements);
  });
});

describe('STAV-zarizovaci-predmety 50 / bok předstěny není roh místnosti', () => {
  it.each([
    ['shower', 2100, 450],
    ['bathtubCorner', 1700, 700],
  ])(
    'STAV-zarizovaci-predmety 50: %s v pravém rohu se zrcadlí, i když zleva dosedá na předstěnu',
    (template, to, axis) => {
      const c = bath();
      c.front(900, to);
      const along = { wall: c.top, from: 'right', axis };
      const i = c.id('item.place', { template, along, point: { x: 3000 - axis, y: 1900 } });
      expect(c.item(i).mirrored).toBe(true);
    },
  );
});
