// Předstěna (docs/navrh-zarizovaci-predmety.md, Z4; akceptační list STAV-zarizovaci-predmety Z4): vložení, předměty na
// ní a chování se stěnou za ní.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import { roomInfo } from '../room/queries.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { findWall } from '../wall/queries.ts';
import { frontDepth, isWallFront, wallPredefinedType } from './place.ts';

const T = 'navrh-zarizovaci-predmety 4';

/** Koupelna makety s kusem 600 v pravém rohu (místo pro pračku), u horní stěny zbude 1 500. */
function bath() {
  const c = mockupBath();
  const kus = must(
    c.ai.call<string[]>('item.place', {
      ...{ template: 'dresser', params: { width: 600, depth: 600, height: 850 } },
      ...{ storeyId: c.storeyId, point: { x: 2700, y: 2000 }, rotation: 0 },
    })[0],
  );
  return { ...c, kus };
}

type Bath = ReturnType<typeof bath>;
const wall = (c: Bath, id: string) => must(findWall(c.ai.model(), id));
const front = (c: Bath, o: object = {}) =>
  must(c.ai.call<string[]>('wallFront.create', { wallId: c.top, ...o })[0]);
/** Rozsah předstěny v půdorysu (mm). */
const xs = (c: Bath, id: string) => {
  const { path } = wall(c, id);
  return [path.start.x, path.end.x].map(Math.round).sort((a, b) => a - b);
};
const at = (c: Bath, id: string) => {
  const it = must(c.ai.model().items[id]);
  return { x: Math.round(it.point.x), y: Math.round(it.point.y), z: Math.round(it.elevation) };
};
const host = (c: Bath, id: string) => {
  const mt = c.ai.model().items[id]?.mount;
  return mt && 'host' in mt && 'wall' in mt.host ? mt.host.wall : null;
};
const area = (c: Bath) => roomInfo(c.ai.model(), must(c.ai.model().rooms[c.roomId]));

describe(`${T}: předstěna vyplní mezeru`, () => {
  it(`${T}: bez měr vyplní 1 500 mezi sprchou a kusem vpravo, hloubka 200, výška 1 200, záda na stěně`, () => {
    const c = bath();
    const id = front(c);
    expect(xs(c, id)).toEqual([900, 2400]);
    expect(frontDepth(c.ai.model(), wall(c, id))).toBe(200);
    const h = wallHeight(c.ai.model(), wall(c, id));
    expect(h.top - h.bottom).toBe(1200);
    expect(isWallFront(wall(c, id)) && wall(c, id).front).toEqual({
      wallId: c.top,
      face: expect.any(String),
    });
    expect(Math.round(wall(c, id).path.start.y)).toBe(2000);
    expect(wallPredefinedType(wall(c, id))).toBe('PLUMBINGWALL');
    expect(area(c).area).toBeCloseTo(5.7e6, 0);
  });

  it(`${T}: kraje v mm a výška ke stropu; mimo stěnu nebo bez místa ji příkaz odmítne`, () => {
    const c = bath();
    const id = front(c, { from: 1000, to: 2200, height: null, depth: 160 });
    expect(xs(c, id)).toEqual([1000, 2200]);
    expect(frontDepth(c.ai.model(), wall(c, id))).toBe(160);
    const h = wallHeight(c.ai.model(), wall(c, id));
    expect(h.top).toBe(wallHeight(c.ai.model(), wall(c, c.top)).top);
    expect(() => front(c, { from: 1000, to: 3500 })).toThrow(/přesahuje/);
    expect(() => c.ai.call('wallFront.create', { wallId: id })).toThrow(/jiné předstěně/);
  });
});

describe(`${T}: předměty na předstěně`, () => {
  it(`${T}: WC a umyvadlo ze stěny přejdou na líc předstěny, osa a výška zůstanou`, () => {
    const c = bath();
    const [wc, basin] = [at(c, c.wc), at(c, c.basin)];
    const id = front(c);
    expect([host(c, c.wc), host(c, c.basin), host(c, c.shower) === id]).toEqual([id, id, false]);
    expect(at(c, c.wc)).toEqual({ ...wc, y: wc.y - 200 });
    expect(at(c, c.basin)).toEqual({ ...basin, y: basin.y - 200 });
  });

  it(`${T}: nové WC se k předstěně postaví s osou 450 od jejího kraje`, () => {
    const c = bath();
    c.ai.call('selection.delete', { itemIds: [c.wc, c.basin] });
    const id = front(c);
    const wc = c.ai.call<string[]>('item.place', {
      template: 'wcWall',
      along: { wall: id, from: 'left', axis: 450 },
    });
    expect(at(c, must(wc[0])).x).toBe(1350);
    expect(host(c, must(wc[0]))).toBe(id);
  });

  it(`${T}: jiná hloubka nechá záda na stěně a předměty jdou s lícem; po smazání se vrátí na stěnu`, () => {
    const c = bath();
    const before = at(c, c.wc);
    const id = front(c);
    c.ai.call('wallFront.update', { wallId: id, depth: 150 });
    expect(Math.round(wall(c, id).path.start.y)).toBe(2000);
    expect(at(c, c.wc).y).toBe(before.y - 150);
    c.ai.call('selection.delete', { wallIds: [id] });
    expect(at(c, c.wc)).toEqual(before);
    expect(host(c, c.wc)).toBe(c.top);
    expect(checkIntegrity(c.ai.model())).toEqual([]);
  });
});

describe(`${T}: předstěna jde se stěnou za ní`, () => {
  it(`${T}: posun stěny posune předstěnu i předměty`, () => {
    const c = bath();
    const id = front(c);
    const wc = at(c, c.wc);
    c.ai.call('wall.move', { wallIds: [c.top], vector: { x: 0, y: 300 } });
    expect(Math.round(wall(c, id).path.start.y)).toBe(2300);
    expect(at(c, c.wc).y).toBe(wc.y + 300);
  });

  it(`${T}: posunutá předstěna zůstane zády na stěně, podél ní se pohne`, () => {
    const c = bath();
    const id = front(c, { from: 1000, to: 2200 });
    c.ai.call('wall.move', { wallIds: [id], vector: { x: 100, y: -120 } });
    expect(xs(c, id)).toEqual([1100, 2300]);
    expect(Math.round(wall(c, id).path.start.y)).toBe(2000);
  });

  it(`${T}: kopie místnosti má předstěnu u své stěny a po smazání stěny zůstane jako samostatná`, () => {
    const c = bath();
    const id = front(c);
    const ids = Object.keys(c.ai.model().elements);
    c.ai.call('selection.copy', { wallIds: ids, vector: { x: 9000, y: 0 } });
    const copy = must(
      Object.values(c.ai.model().elements).find(
        (e) => !ids.includes(e.id) && e.category === 'wall' && 'front' in e,
      ),
    );
    const own = wall(c, copy.id).front;
    expect(own && !ids.includes(own.wallId)).toBe(true);
    expect(xs(c, copy.id)).toEqual([9900, 11400]);
    c.ai.call('selection.delete', { wallIds: [c.top] });
    expect(findWall(c.ai.model(), id)?.front).toBeUndefined();
    expect(checkIntegrity(c.ai.model())).toEqual([]);
  });

  it(`${T}: po rozdělení stěny patří předstěna k té části, která je za ní`, () => {
    const c = bath();
    const id = front(c);
    c.ai.call('wall.split', { wallId: c.top, point: { x: 600, y: 2000 } });
    const own = must(wall(c, id).front);
    const p = wall(c, own.wallId).path;
    expect(Math.max(p.start.x, p.end.x)).toBeGreaterThan(2400);
    expect(xs(c, id)).toEqual([900, 2400]);
  });
});

it('navrh-zarizovaci-predmety 7: projekt bez předstěny její typ nemá', () => {
  const m = bath().ai.model();
  expect(Object.values(m.wallTypes).some((t) => t.name.startsWith('Předstěna'))).toBe(false);
});
