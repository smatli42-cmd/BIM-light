// Povrchy koupelny s předstěnou (docs/navrh-zarizovaci-predmety.md kap. 5 a 8, Z4; akceptační list Z4, body 6 a 7):
// stěna za předstěnou je dál jedna plocha, spáry přes ni pokračují, polička a boky se obkládají a počítají.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { surfacePoint } from '../covering/frame.ts';
import { polygonsArea } from '../covering/polygon.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { roomTiling } from '../covering/tiles.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import { roomInfo } from '../room/queries.ts';
import { findWall } from '../wall/queries.ts';

const T = 'navrh-zarizovaci-predmety 5';

/** Koupelna 3 000 × 2 000 s obkladem do 2 100, soklem nikde; předstěna 900–2 400, hloubka 200. */
function bath(o: object = {}) {
  const c = mockupBath();
  const tile = 'cov-tiling-300x600';
  c.ai.call('covering.setZones', {
    roomId: c.roomId,
    zones: [
      { typeId: tile, top: 2100 },
      { typeId: 'cov-paint-white', top: null },
    ],
  });
  const before = c.ai.model();
  const front = must(
    c.ai.call<string[]>('wallFront.create', { wallId: c.top, from: 900, to: 2400, ...o })[0],
  );
  const room = must(c.ai.model().rooms[c.roomId]);
  return { ...c, tile, before, front, room };
}
type Bath = ReturnType<typeof bath>;
const area = (list: readonly { area: number }[]) => Math.round(list.reduce((s, x) => s + x.area, 0));
const surfaces = (c: Bath, wallId: string) =>
  roomSurfaces(c.ai.model(), c.room).filter((s) => s.wallId === wallId);

describe(`${T}: stěna za předstěnou`, () => {
  it(`${T}: zůstane jedním úsekem 3 000 a ubude jí zakrytých 1 500 × 1 200`, () => {
    const c = bath();
    const now = surfaces(c, c.top).filter((s) => s.place === 'wall');
    const was = roomSurfaces(c.before, must(c.before.rooms[c.roomId])).filter(
      (s) => s.wallId === c.top && s.place === 'wall',
    );
    expect(now.map((s) => [s.id, s.run, s.faceLength])).toEqual(was.map((s) => [s.id, s.run, s.faceLength]));
    expect(area(was) - area(now)).toBe(1500 * 1200);
  });

  it(`${T}: předstěna v rohu ubere boční stěně 200 × 1 200, žádný líc se nerozdělí`, () => {
    const c = bath({ to: 3000 });
    const right = (m = c.ai.model()) =>
      roomSurfaces(m, must(m.rooms[c.roomId])).filter((s) => s.wallId === c.right && s.place === 'wall');
    expect(right().map((s) => s.id)).toEqual(right(c.before).map((s) => s.id));
    expect(area(right(c.before)) - area(right())).toBe(200 * 1200);
  });

  it(`${T}: líc předstěny, boky a polička mají úpravu stěny a počítají se`, () => {
    const c = bath();
    const own = surfaces(c, c.front);
    const by = (f: (s: (typeof own)[number]) => boolean) => area(own.filter(f));
    expect(by((s) => s.place === 'wall' && s.side === 'ref')).toBe(1500 * 1200);
    expect(by((s) => s.place === 'wall' && s.side !== 'ref')).toBe(2 * 200 * 1200);
    expect(by((s) => s.place === 'jamb')).toBe(1500 * 200);
    expect(new Set(own.map((s) => s.typeId))).toEqual(new Set([c.tile]));
    const shelf = must(own.find((s) => s.place === 'jamb'));
    const ys = must(shelf.polygons[0]).outer.map((q) => surfacePoint(shelf.frame, q));
    expect([...new Set(ys.map((q) => Math.round(q.y)))].sort()).toEqual([1800, 2000]);
    expect(new Set(ys.map((q) => Math.round(q.z)))).toEqual(new Set([1200]));
    const tiled = roomTiling(c.ai.model(), c.room).filter((t) => t.surface.wallId === c.front);
    expect(Math.round(tiled.reduce((s, t) => s + polygonsArea(t.polygons), 0))).toBe(area(own));
  });

  it(`${T}: povrch zadaný stěně platí i na předstěně, dokud ta nemá svůj`, () => {
    const c = bath();
    const m0 = c.ai.model();
    const id = c.front;
    const f = must(must(findWall(m0, id)).front);
    const key = (w: string, side: string) =>
      c.ai.model().rooms[c.roomId]?.coverings?.wallOverrides?.[`${w}:${side}`]?.map((z) => z.typeId);
    const set = (wallId: string, side: string, typeId: string) =>
      c.ai.call('covering.setZones', { roomId: c.roomId, wallId, side, zones: [{ typeId, top: null }] });
    set(f.wallId, f.face, 'cov-paint-white');
    expect(key(id, 'ref')).toEqual(['cov-paint-white']);
    set(id, 'ref', 'cov-tiling-300x600');
    expect(key(f.wallId, f.face)).toEqual(['cov-paint-white']);
    c.ai.call('covering.setZones', { roomId: c.roomId, wallId: f.wallId, side: f.face, zones: null });
    expect(key(id, 'ref')).toEqual(['cov-tiling-300x600']);
  });

  it(`${T}: předstěna ke stropu poličku nemá`, () => {
    const c = bath({ height: null });
    expect(surfaces(c, c.front).some((s) => s.place === 'jamb')).toBe(false);
  });
});

describe(`${T}: okno za předstěnou (Z4-1)`, () => {
  it(`${T}: okno 600 × 600 s parapetem 900, vložené za předstěnu 1 200, má ostění jen nad ní`, () => {
    const c = bath();
    const { path } = must(findWall(c.ai.model(), c.top));
    const jambs = (sill: number) => {
      const [id] = c.ai.call<string[]>('opening.create', {
        ...{ wallId: c.top, offset: Math.abs(1500 - path.start.x), width: 600, height: 600, sill },
      });
      const list = surfaces(c, c.top).filter((s) => s.place === 'jamb' && s.openingId === id);
      c.ai.call('selection.delete', { openingIds: [id] });
      return list;
    };
    const [free, low] = [jambs(1300), jambs(900)];
    const part = (l: typeof low, p: string) => area(l.filter((s) => s.jambPart === p));
    expect(part(free, 'left')).toBeGreaterThan(0);
    expect(part(low, 'left') / part(free, 'left')).toBeCloseTo(0.5, 3);
    expect(part(low, 'right') / part(free, 'right')).toBeCloseTo(0.5, 3);
    // Spodní plocha ostění navazuje na poličku ve výšce 1 200.
    const sill = must(low.find((s) => s.jambPart === 'sill'));
    expect(Math.round(surfacePoint(sill.frame, { x: 0, y: 0 }).z)).toBe(1200);
    expect(jambs(500)).toEqual([]);
  });

  it.each([
    ['obloukem', 'okno-oblouk', {}, 0],
    ['šikminou', 'okno-1k', { reveals: { interior: { kind: 'splay', width: 100 } } }, 100],
  ])(`${T}: okno s %s vložené za předstěnu má ostění taky jen nad ní`, (_, template, shape, splay) => {
    const c = bath();
    const { path } = must(findWall(c.ai.model(), c.top));
    const jambs = (sill: number) => {
      const [id = ''] = c.ai.call<string[]>('window.place', {
        ...{ wallId: c.top, template, offset: Math.abs(1500 - path.start.x), sill },
      });
      const typeId = c.ai.model().openings[id]?.fill?.typeId;
      c.ai.call('windowType.update', { typeId, width: 600, height: 900, ...shape });
      const list = surfaces(c, c.top).filter((s) => s.place === 'jamb' && s.openingId === id);
      c.ai.call('selection.delete', { openingIds: [id] });
      return list;
    };
    const [free, low, hidden] = [jambs(1200), jambs(900), jambs(250)];
    const part = (l: typeof low, p: string) => area(l.filter((s) => s.jambPart === p));
    const zs = (l: typeof low) =>
      l.flatMap((s) => s.polygons.flatMap((p) => p.outer.map((q) => Math.round(surfacePoint(s.frame, q).z))));
    expect(Math.min(...zs(low))).toBe(1200);
    // Boky jsou o 300 mm kratší, spodní plocha ve výšce poličky je stejná jako u okna s parapetem na ní.
    // Ostění je hluboké 125 mm, šikmé se o 100 mm rozevírá.
    expect(Math.abs(part(free, 'left') - part(low, 'left') - 300 * Math.hypot(125, splay))).toBeLessThan(1);
    expect(part(low, 'right')).toBe(part(low, 'left'));
    expect(part(low, 'head')).toBe(part(free, 'head'));
    expect(new Set(zs(low.filter((s) => s.jambPart === 'sill')))).toEqual(new Set([1200]));
    expect(part(low, 'sill')).toBe(part(free, 'sill'));
    expect(hidden).toEqual([]);
  });
});

describe(`${T}: spáry`, () => {
  /** Svislé spáry v půdorysném x a vodorovné ve výšce, na lícech stěny `id`. */
  const phase = (c: Bath, id: string) => {
    const all = roomTiling(c.ai.model(), c.room).filter(
      (t) =>
        t.surface.wallId === id &&
        t.surface.place === 'wall' &&
        t.surface.side !== 'start' &&
        t.surface.side !== 'end',
    );
    const t = must(all[0]);
    const p = surfacePoint(t.surface.frame, t.layout.origin);
    const [w, h] = [t.tile.width + t.tile.joint, t.tile.height + t.tile.joint];
    const mod = (v: number, n: number) => (Math.round((((v % n) + n) % n) * 10) / 10) % Math.round(n);
    return [mod(p.x, w), mod(p.z, h)];
  };

  it(`${T}: spáry předstěny pokračují ze stěny za ní`, () => {
    const c = bath();
    expect(phase(c, c.front)).toEqual(phase(c, c.top));
  });

  it(`${T}: tažením jdou spáry stěny i předstěny spolu, ať se chytí kterákoli`, () => {
    const c = bath();
    c.ai.call('covering.setOrigin', {
      roomId: c.roomId,
      place: 'wall',
      wallId: c.top,
      side: must(c.ai.model().elements[c.front] as { front?: { face: string } }).front?.face,
      offset: { x: 70, y: 40 },
    });
    c.room = must(c.ai.model().rooms[c.roomId]);
    expect(phase(c, c.front)).toEqual(phase(c, c.top));
  });
});

describe(`${T}: předstěna přes celou stěnu a v rohu`, () => {
  it(`${T}: přes celou stěnu začíná spárořez od podlahy na předstěně a stěna nad ní navazuje`, () => {
    const c = bath({ from: 0, to: 3000 });
    const tiled = roomTiling(c.ai.model(), c.room);
    const [front, wall] = [c.front, c.top].map((id) =>
      must(tiled.find((t) => t.surface.wallId === id && t.surface.place === 'wall')),
    );
    expect(must(wall).originKey).toBe(must(front).originKey);
    expect(must(wall).originKey?.startsWith(c.front)).toBe(true);
  });

  it(`${T}: nízká předstěna v rohu nechá vidět vyšší za sebou`, () => {
    const c = bath({ from: 0, to: 3000 });
    const [low] = c.ai.call<string[]>('wallFront.create', {
      wallId: c.right,
      height: 900,
      from: 0,
      to: 1000,
    });
    const own = surfaces(c, c.front).filter((s) => s.place === 'wall' && s.side === 'ref');
    expect(area(own)).toBe(3000 * 1200 - 200 * 900);
    expect(area(surfaces(c, must(low)).filter((s) => s.side === 'ref' && s.place === 'wall'))).toBe(
      1000 * 900,
    );
  });
});

describe(`${T}: místnost`, () => {
  it(`${T}: plocha 5,70 m², strop celých 6,00 m² a objem bez tělesa předstěny`, () => {
    const c = bath();
    const [was, now] = [roomInfo(c.before, must(c.before.rooms[c.roomId])), roomInfo(c.ai.model(), c.room)];
    expect([was.area, now.area]).toEqual([6e6, 5.7e6]);
    expect(now.height).toBe(was.height);
    expect(Math.round(was.volume - now.volume)).toBe(1500 * 200 * 1200);
    const ceiling = roomSurfaces(c.ai.model(), c.room).filter((s) => s.place === 'ceiling');
    expect(area(ceiling)).toBe(6e6);
  });

  it(`${T}: předstěna ke stropu ubere i strop`, () => {
    const c = bath({ height: null });
    const ceiling = roomSurfaces(c.ai.model(), c.room).filter((s) => s.place === 'ceiling');
    expect(area(ceiling)).toBe(5.7e6);
  });
});
