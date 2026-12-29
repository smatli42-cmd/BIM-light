// Předstěna (docs/navrh-zarizovaci-predmety.md, Z4; akceptační list STAV-zarizovaci-predmety Z4): vložení, předměty na
// ní a chování se stěnou za ní.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import { roomInfo } from '../room/queries.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { putElements } from '../model/update.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { findWall } from '../wall/queries.ts';
import { electroPlaceAt } from '../electro/place-at.ts';
import { followFronts } from './follow.ts';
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

  it(`${T}: zrcadlená kopie místnosti má předstěnu i předměty na své stěně`, () => {
    const c = bath();
    const id = front(c);
    const m0 = c.ai.model();
    const [walls, items] = [Object.keys(m0.elements), Object.keys(m0.items)];
    c.ai.call('selection.transform', {
      ...{ wallIds: walls, itemIds: items, copy: true },
      ...{ mirror: { a: { x: 5000, y: 0 }, b: { x: 5000, y: 1000 } } },
    });
    const m = c.ai.model();
    const copy = must(Object.keys(m.elements).find((x) => !walls.includes(x) && isWallFront(findWall(m, x))));
    expect(walls).not.toContain(wall(c, copy).front?.wallId);
    expect(xs(c, copy)).toEqual([7600, 9100]);
    const wc = must(
      Object.keys(m.items).find((x) => !items.includes(x) && m.items[x]?.typeId === m.items[c.wc]?.typeId),
    );
    expect(host(c, wc)).toBe(copy);
    expect(at(c, wc)).toEqual({ ...at(c, c.wc), x: 10000 - at(c, c.wc).x });
    expect(xs(c, id)).toEqual([900, 2400]);
  });

  it(`${T}: zrcadlení místnosti na místě nechá předstěnu u její stěny a předměty na ní`, () => {
    const c = bath();
    const id = front(c);
    const wc = at(c, c.wc);
    const m = c.ai.model();
    c.ai.call('selection.transform', {
      ...{ wallIds: Object.keys(m.elements), itemIds: Object.keys(m.items) },
      ...{ mirror: { a: { x: 1500, y: 0 }, b: { x: 1500, y: 1000 } } },
    });
    expect(xs(c, id)).toEqual([600, 2100]);
    expect(host(c, c.wc)).toBe(id);
    expect(at(c, c.wc)).toEqual({ ...wc, x: 3000 - wc.x });
  });

  it(`${T}: přehozená strana stěny za ní nechá předstěnu v místnosti`, () => {
    const c = bath();
    const id = front(c);
    c.ai.call('wall.flipSide', { wallIds: [c.top] });
    const w = wall(c, id);
    expect(xs(c, id)).toEqual([900, 2400]);
    expect(must(w.front).wallId).toBe(c.top);
    const wc = at(c, c.wc);
    expect(host(c, c.wc)).toBe(id);
    expect(wc.y).toBeLessThan(w.path.start.y);
  });

  it(`${T}: okno pod výškou předstěny je soused, vyšší okno ne`, () => {
    const withWindow = (sill: number) => {
      const c = bath();
      const { path } = wall(c, c.top);
      const offset = Math.abs(1800 - path.start.x);
      c.ai.call('opening.create', { wallId: c.top, offset, width: 600, height: 600, sill });
      const [o] = Object.values(c.ai.model().openings).filter((x) => x.hostId === c.top);
      const u = (t: number) => path.start.x + Math.sign(path.end.x - path.start.x) * t;
      const { offset: d, width } = must(o);
      return { span: xs(c, front(c)), hole: [u(d), u(d + width)].map(Math.round).sort((x, y) => x - y) };
    };
    expect(withWindow(1500).span).toEqual([900, 2400]);
    const low = withWindow(900);
    expect(low.span[1]! <= low.hole[0]! || low.span[0]! >= low.hole[1]!).toBe(true);
    expect(low.span).not.toEqual([900, 2400]);
  });

  it(`${T}: zúžená předstěna vrátí předměty na stěnu, rozšířená je zase převezme`, () => {
    const c = bath();
    const id = front(c);
    const basin = at(c, c.basin);
    c.ai.call('wallFront.update', { wallId: id, to: 1600 });
    expect([host(c, c.wc), host(c, c.basin)]).toEqual([id, c.top]);
    expect(at(c, c.basin)).toEqual({ ...basin, y: 2000 });
    c.ai.call('wallFront.update', { wallId: id, to: 2400 });
    expect(host(c, c.basin)).toBe(id);
    expect(at(c, c.basin)).toEqual(basin);
  });

  it(`${T}: změna stěny jinde v domě předstěnu nepřepočítává, změna vedle ní ano`, () => {
    const c = bath();
    const id = front(c);
    const m = c.ai.model();
    const w = wall(c, id);
    // Předstěna schválně 3 mm od líce: přepočet by ji hned dorovnal.
    const off = { ...w.path, start: { ...w.path.start, y: 1997 }, end: { ...w.path.end, y: 1997 } };
    const before = putElements(m, [{ ...w, path: off }]);
    const moved = (y: number) => {
      const o = { ...wall(c, c.right), id: 'jina-stena' };
      const path = { ...o.path, start: { x: 3000, y }, end: { x: 3000, y: y + 2000 } };
      return putElements(before, [{ ...o, path }]);
    };
    const far = moved(20000);
    expect(followFronts(before, far)).toBe(far);
    expect(Math.round(must(findWall(followFronts(before, moved(3000)), id)).path.start.y)).toBe(2000);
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

describe(`${T}: předstěna a okno (Z4-1)`, () => {
  /** Okno 600 × 600 v x 1 500–2 100 horní stěny. */
  const withWindow = (sill: number) => {
    const c = bath();
    const { path } = wall(c, c.top);
    const near = path.start.x < path.end.x ? 1500 : 2100;
    const offset = Math.abs(near - path.start.x);
    c.ai.call('opening.create', { wallId: c.top, offset, width: 600, height: 600, sill });
    return c;
  };

  it(`${T}: kraje přes okno s nízkým parapetem příkaz odmítne a řekne, kde okno je`, () => {
    const c = withWindow(900);
    expect(() => front(c, { from: 900, to: 2400 })).toThrow(/zakryla otvor ve stěně \(1500 až 2100 mm/);
    expect(xs(c, front(c, { from: 900, to: 1500 }))).toEqual([900, 1500]);
    const high = withWindow(1500);
    expect(xs(high, front(high, { from: 900, to: 2400 }))).toEqual([900, 2400]);
  });

  it(`${T}: předstěna se přes okno neroztáhne ani nezvýší, okno vložené za ni úpravě nebrání`, () => {
    const c = withWindow(900);
    const id = front(c, { from: 900, to: 1500 });
    expect(() => c.ai.call('wallFront.update', { wallId: id, to: 2400 })).toThrow(/zakryla otvor/);
    const high = withWindow(1500);
    const under = front(high, { from: 900, to: 2400 });
    expect(() => high.ai.call('wallFront.update', { wallId: under, height: null })).toThrow(/zakryla otvor/);
    high.ai.call('wallFront.update', { wallId: under, height: 1400, depth: 150 });
    const [o] = Object.values(high.ai.model().openings).filter((x) => x.hostId === high.top);
    high.ai.call('opening.update', { openingIds: [must(o).id], sill: 900 });
    high.ai.call('wallFront.update', { wallId: under, from: 1000 });
    expect(xs(high, under)).toEqual([1000, 2400]);
  });
});

describe(`${T}: strana předstěny (Z4-2)`, () => {
  it(`${T}: Přehodit stranu ani referenční čáru předstěna nemění a řekne proč`, () => {
    const c = bath();
    const id = front(c);
    const m = c.ai.model();
    expect(() => c.ai.call('wall.flipSide', { wallIds: [id] })).toThrow(/zády ke své stěně/);
    expect(() => c.ai.call('wall.setReferenceLine', { wallIds: [id], referenceLine: 'axis' })).toThrow(
      /zády ke své stěně/,
    );
    expect(() => c.ai.call('wall.curve', { wallId: id, through: { x: 1600, y: 1800 } })).toThrow(/rovná/);
    expect(c.ai.model()).toBe(m);
  });

  it(`${T}: ve výběru s jinou stěnou se přehodí jen ta druhá`, () => {
    const c = bath();
    const id = front(c);
    const [side, own] = [wall(c, c.right).side, wall(c, id)];
    c.ai.call('wall.flipSide', { wallIds: [id, c.right] });
    expect(wall(c, c.right).side).not.toBe(side);
    expect(wall(c, id).side).toBe(own.side);
  });
});

it('navrh-zarizovaci-predmety 7: projekt bez předstěny její typ nemá', () => {
  const m = bath().ai.model();
  expect(Object.values(m.wallTypes).some((t) => t.name.startsWith('Předstěna'))).toBe(false);
});

describe('zkušební stavby 7-1: elektro u nízké předstěny', () => {
  const hosted = (c: Bath, id: string) => {
    const h = must(c.ai.model().electroElements[id]).host;
    return h.kind === 'wall' ? h.wallId : null;
  };
  it('svítidlo 2 000 nad předstěnou 1 200 se přichytí na stěnu za ní, zásuvka 1 050 na předstěnu', () => {
    const c = bath();
    const id = front(c);
    const put = (typeId: string, height?: number) => {
      const own = height === undefined ? {} : { height };
      const at = electroPlaceAt(c.ai.model(), c.storeyId, typeId, { x: 1500, y: 1790 }, own);
      if (!at.ok) throw new Error(at.hint);
      const el = must(c.ai.call<string[]>('electro.create', { typeId, ...at.params, ...own })[0]);
      return { el, y: Math.round(at.point.y), x: Math.round(at.point.x) };
    };
    const lamp = put('et-lamp-wall');
    expect([hosted(c, lamp.el), lamp.x, lamp.y]).toEqual([c.top, 1500, 2000]);
    const socket = put('et-socket', 1050);
    expect([hosted(c, socket.el), socket.x, socket.y]).toEqual([id, 1500, 1800]);
    // Zvednutí nad horní hranu ho dá také na stěnu.
    c.ai.call('electro.update', { elementId: socket.el, height: 1400 });
    expect(hosted(c, socket.el)).toBe(c.top);
  });
});
