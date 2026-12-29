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

describe('STAV-zarizovaci-predmety 36 / předstěna nese vše, na co dosáhne', () => {
  const radiator = (c: Bath) =>
    c.id('item.place', {
      template: 'towelRadiator',
      along: { wall: c.top, from: 'right', axis: 300 },
      point: { x: 2700, y: 1900 },
    });

  it('STAV-zarizovaci-predmety 36: otopný žebřík vyšší než předstěna přejde na ni a drží', () => {
    const c = bath();
    const r = radiator(c);
    const f = c.front(900, 3000);
    expect(c.host(r)).toEqual({ wall: f, face: 'ref' });
    c.ai.call('wallFront.update', { wallId: f, height: 400 });
    expect(c.host(r)).toEqual({ wall: c.top, face: 'ref' });
    c.ai.call('wallFront.update', { wallId: f, height: 1200 });
    expect(c.host(r)).toEqual({ wall: f, face: 'ref' });
  });

  it('základ 4: sprcha u stěny snížené na 900 zůstane uchycená', () => {
    const c = bath();
    c.ai.call('wall.setHeight', {
      wallIds: [c.top],
      height: { baseOffset: 0, top: { kind: 'height', value: 900 } },
    });
    expect(c.host(c.shower)).toEqual({ wall: c.top, face: 'ref' });
  });

  it('základ 4: tažením zkrácená předstěna vrátí umyvadlo i zásuvku na stěnu, stejně jako příkaz s mírou', () => {
    const c = bath();
    const f = c.front(900, 2400);
    const e = c.socket(f, 1300);
    c.ai.call('wall.moveEndpoint', { wallId: f, end: 'end', point: { x: 1500, y: 2000 } });
    expect(c.host(c.basin)).toEqual({ wall: c.top, face: 'ref' });
    expect(c.item(c.basin).point.y).toBeCloseTo(2000);
    expect(on(c.el(e))).toEqual([c.top, 'ref']);
  });

  it('základ 4: zásuvka přejde na předstěnu a po jejím smazání zpátky na totéž místo', () => {
    const c = bath();
    const [low, high] = [c.socket(c.top, 1650), c.socket(c.top, 1700, { height: 1500 })];
    const was = c.el(low);
    const f = c.front(900, 2400);
    expect(on(c.el(low))).toEqual([f, 'ref']);
    // Zásuvka nad předstěnou zůstane na stěně, dokud předstěna není vyšší.
    expect(on(c.el(high))).toEqual([c.top, 'ref']);
    c.ai.call('wallFront.update', { wallId: f, height: null });
    expect(on(c.el(high))).toEqual([f, 'ref']);
    c.ai.call('wallFront.update', { wallId: f, to: 1600 });
    expect(on(c.el(low))).toEqual([c.top, 'ref']);
    c.ai.call('wallFront.update', { wallId: f, to: 2400 });
    c.ai.call('selection.delete', { wallIds: [f] });
    expect(c.el(low)).toEqual(was);
    expect(on(c.el(high))).toEqual([c.top, 'ref']);
    expect(c.sound()).toEqual([]);
  });
});

describe('STAV-elektro / vlastní rozměry rozvaděče', () => {
  it('STAV-elektro: změna jedné míry rozvaděče nechá ostatní vlastní míry; null vrátí typ', () => {
    const c = bath();
    const e = c.id('electro.create', { typeId: 'et-board-main', wallId: c.right, offset: 500 });
    c.ai.call('electro.update', { elementId: e, board: { width: 400 } });
    c.ai.call('electro.update', { elementId: e, board: { height: 900 } });
    expect(c.el(e)?.board).toEqual({ width: 400, height: 900 });
    c.ai.call('electro.update', { elementId: e, board: null });
    expect(c.el(e)?.board).toBeUndefined();
  });
});
