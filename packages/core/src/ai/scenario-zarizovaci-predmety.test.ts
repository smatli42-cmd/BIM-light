// AI scénář zařizovacích předmětů (docs/navrh-zarizovaci-predmety.md kap. 6, etapy Z1 až Z3): „WC osou 450 od rohu, umyvadlo
// 600 od něj“, „sprcha do rohu, WC 450 od zástěny, baterie nad vanu“. Klient zná jen nástroje a JSON; místo u stěny si najde dotazem.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const T = 'navrh-zarizovaci-predmety 6';

interface Spot {
  wall: string;
  face: string;
  room: string | null;
  length: number;
  left: { kind: string; wallId: string };
  free: { from: number; to: number; width: number }[];
  neighbours: { id: string; mark: string; axis?: number }[];
}
interface Row {
  id: string;
  point: { x: number; y: number };
}

function bath() {
  const c = start();
  const walls = c.ai.call<string[]>('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.typeId, closed: true },
    points: [
      { x: 0, y: 0 },
      { x: 0, y: 2000 },
      { x: 3000, y: 2000 },
      { x: 3000, y: 0 },
    ],
  });
  const [roomId] = c.ai.call<string[]>('room.create', {
    ...{ storeyId: c.storeyId, point: { x: 1500, y: 1000 }, name: 'Koupelna' },
  });
  const at = (id: string) =>
    must(c.ai.call<{ items: Row[] }>('item.list', {}).items.find((x) => x.id === id)).point;
  return {
    ...c,
    left: must(walls[0]),
    top: must(walls[1]),
    bottom: must(walls[3]),
    roomId: must(roomId),
    at,
  };
}

describe(`AI scénář: ${T}`, () => {
  it(`${T}: WC osou 450 od rohu, umyvadlo 600 od něj`, () => {
    const c = bath();
    const spots = () => c.ai.call<Spot[]>('item.wallSpots', { roomId: c.roomId });
    const spot = must(spots().find((s) => s.wall === c.top));
    expect(spots().length).toBe(4);
    expect(spot).toMatchObject({ length: 3000, left: { kind: 'corner' }, neighbours: [] });
    expect(spot.room).toMatch(/Koupelna/);
    expect(spot.free).toEqual([{ from: 0, to: 3000, width: 3000 }]);
    const wall = { wall: spot.wall, face: spot.face };
    const [wc] = c.ai.call<string[]>('item.place', {
      ...{ template: 'wcWall', along: { ...wall, from: 'left', axis: 450 } },
    });
    const [basin] = c.ai.call<string[]>('item.place', {
      ...{ template: 'washbasin', along: { ...wall, from: wc, axis: 600 } },
    });
    expect(c.at(must(wc))).toEqual({ x: 450, y: 2000 });
    expect(c.at(must(basin))).toEqual({ x: 1050, y: 2000 });
    const after = must(spots().find((s) => s.wall === c.top));
    expect(after.neighbours.map((n) => [n.id, n.axis])).toEqual([
      [wc, 450],
      [basin, 1050],
    ]);
    expect(after.free.at(-1)).toEqual({ from: 1350, to: 3000, width: 1650 });
    expect(c.ai.call('model.check', {})).toEqual([]);
  });

  it(`${T}: sprcha do pravého rohu s dveřmi, WC 450 od zástěny, baterie nad vanu`, () => {
    const c = bath();
    const place = (o: object) => must(c.ai.call<string[]>('item.place', o)[0]);
    const room = { point: { x: 1500, y: 1000 } };
    const shower = place({
      ...{ template: 'shower', ...room, along: { wall: c.top, from: 'right', axis: 450 } },
      params: { pane: 'S dveřmi', door: 700 },
    });
    // Zrcadlení podle rohu udělá příkaz sám.
    expect(c.ai.model().items[shower]).toMatchObject({ mirrored: true, params: { door: 700, axis: 1100 } });
    const wc = place({ template: 'wcWall', along: { wall: c.top, from: shower, axis: 450 } });
    expect(c.at(wc).x).toBeCloseTo(1650, 6);
    const spots = c.ai.call<Spot[]>('item.wallSpots', { roomId: c.roomId });
    expect(must(spots.find((s) => s.wall === c.top)).free[0]).toMatchObject({ from: 0, to: 1470 });
    place({ template: 'bathtub', ...room, along: { wall: c.left, from: 'left', axis: 850 } });
    const tap = place({
      ...{ template: 'tapWall', ...room, along: { wall: c.left, from: 'left', axis: 850 } },
      params: { axis: 750 },
    });
    c.ai.call('item.changeKind', { itemId: tap, template: 'tapConcealed' });
    c.ai.call('item.update', { itemId: tap, params: { axis: 750, shower: 0 } });
    expect(c.at(tap).x).toBeCloseTo(0, 6);
    expect(c.at(tap).y).toBeCloseTo(850, 6);
    expect(c.ai.call('model.check', {})).toEqual([]);
  });

  it(`${T}: starší volné WC uchytí na zadanou míru`, () => {
    const c = bath();
    const [wc] = c.ai.call<string[]>('item.place', {
      ...{ template: 'wcWall', storeyId: c.storeyId, point: { x: 520, y: 1900 } },
    });
    c.ai.call('item.attachToWall', { itemId: wc, along: { wall: c.top, from: 'left', axis: 450 } });
    expect(c.at(must(wc))).toEqual({ x: 450, y: 2000 });
    c.ai.call('element.setDistance', { elementId: wc, side: 'left', value: 500 });
    expect(c.at(must(wc))).toEqual({ x: 500, y: 2000 });
  });

  it(`${T} / Z3: „okótuj koupelnu a udělej její výkres s vývody, odpad umyvadla 500“`, () => {
    const c = bath();
    const place = (template: string, axis: number) =>
      must(c.ai.call<string[]>('item.place', { template, along: { wall: c.top, from: 'left', axis } })[0]);
    place('wcWall', 450);
    const basin = place('washbasin', 1050);
    c.ai.call('item.update', { itemId: basin, params: { drain: 500 } });
    expect(c.ai.call<string[]>('fixture.dimension', { roomId: c.roomId }).length).toBeGreaterThan(0);
    const [id] = c.ai.call<string[]>('roomElevation.create', { roomId: c.roomId, fixtures: 'outlets' });
    expect(c.ai.model().roomElevations[must(id)]).toMatchObject({
      ...{ fixtures: 'outlets', name: expect.stringMatching(/výkres koupelny$/) },
    });
    const room = JSON.stringify(c.ai.call('fixture.room', { roomId: c.roomId }));
    expect(room).toContain(basin);
    expect(room).toMatch(/500/);
    c.ai.call('fixture.dimension', { roomId: c.roomId, remove: true });
    expect(Object.values(c.ai.model().dimensions)).toEqual([]);
    expect(c.ai.call('model.integrity', {})).toMatchObject({ ok: true, issues: [] });
  });

  it(`${T} / Z4: „mezi sprchu a skříň dej předstěnu 1 200, WC na ni 450 od kraje a umyvadlo 600 od něj“`, () => {
    const c = bath();
    const place = (template: string, wall: string, from: string, axis: number) =>
      must(c.ai.call<string[]>('item.place', { template, along: { wall, from, axis } })[0]);
    place('shower', c.top, 'left', 450);
    const [front = ''] = c.ai.call<string[]>('wallFront.create', { wallId: c.top, to: 2400 });
    const wc = place('wcWall', front, 'left', 450);
    const basin = place('washbasin', front, wc, 600);
    expect([c.at(wc), c.at(basin)]).toEqual([
      { x: 1350, y: 1800 },
      { x: 1950, y: 1800 },
    ]);
    const wall = c.ai.call<{ id: string; front?: unknown }[]>('wall.list', {}).find((w) => w.id === front);
    expect(wall?.front).toMatchObject({ predefinedType: 'PLUMBINGWALL' });
    c.ai.call('wallFront.update', { wallId: front, depth: 160 });
    expect(c.at(basin).y).toBeCloseTo(1840, 6);
    expect(c.ai.call('model.integrity', {})).toMatchObject({ ok: true, issues: [] });
    expect(c.ai.call('model.check', {})).toEqual([]);
  });

  it(`${T}: stěna, která tu není, a míra mimo stěnu řeknou, co opravit`, () => {
    const c = bath();
    const place = (along: object) => c.ai.raw('item.place', { template: 'wcWall', along }).error?.message;
    expect(place({ wall: 'x', from: 'left', axis: 450 })).toMatch(/Stěna x neexistuje/);
    expect(place({ wall: c.top, from: 'left', axis: 5000 })).toMatch(/úsek má 3000 mm/);
    expect(place({ wall: c.top, from: 'x', axis: 450 })).toMatch(/vypíše item\.wallSpots/);
  });

  it(`${T} / Z5: „rohovou vanu do pravého rohu, dvojumyvadlo 700 od ní, bidet 600 od WC“`, () => {
    const c = bath();
    const place = (template: string, wall: string, from: string, axis: number) =>
      must(c.ai.call<string[]>('item.place', { template, along: { wall, from, axis } })[0]);
    const tub = place('bathtubCorner', c.top, 'right', 700);
    expect(c.ai.model().items[tub]).toMatchObject({ mirrored: true, params: { width: 1400 } });
    const double = place('washbasinDouble', c.top, tub, 700);
    expect(c.at(double).x).toBeCloseTo(900, 6);
    const wc = place('wcWall', c.bottom, 'right', 450);
    const bidet = place('bidetWall', c.bottom, wc, 600);
    expect(Math.abs(c.at(bidet).x - c.at(wc).x)).toBeCloseTo(600, 6);
    c.ai.call('item.changeKind', { itemId: bidet, template: 'bidet' });
    c.ai.call('item.update', { itemId: double, params: { width: 1400 } });
    const room = JSON.stringify(c.ai.call('fixture.room', { roomId: c.roomId }));
    expect(room).toContain(bidet);
    expect(c.ai.call('model.integrity', {})).toMatchObject({ ok: true });
  });

  it(`${T} / Z5: „pračku se sušičkou na sobě do pravého rohu, vedle výlevku a na boční stěnu žebřík“`, () => {
    const c = bath();
    const place = (template: string, along: object, o: object = {}) =>
      must(c.ai.call<string[]>('item.place', { template, along, ...o })[0]);
    const washer = place('washer', { wall: c.top, from: 'right', axis: 300 }, { params: { stack: 1 } });
    const slop = place('slopSink', { wall: c.top, from: washer, axis: 350 });
    expect(c.at(slop).x).toBeCloseTo(3000 - 600 - 350, 6);
    const ladder = place('towelRadiator', { wall: c.left, from: 'left', axis: 500 });
    expect(c.ai.model().items[ladder]?.elevation).toBe(500);
    c.ai.call('item.changeKind', { itemId: ladder, template: 'radiator' });
    c.ai.call('item.update', { itemId: washer, params: { stack: 0 } });
    const room = JSON.stringify(c.ai.call('fixture.room', { roomId: c.roomId }));
    for (const id of [washer, slop]) expect(room).toContain(id);
    expect(c.ai.call('model.integrity', {})).toMatchObject({ ok: true });
  });

  it(`${T}: mísa na desku a dřez se dál osazují do desky`, () => {
    const c = bath();
    const [cab] = c.ai.call<string[]>('cabinet.create', {
      ...{ wallId: c.top, point: { x: 1500, y: 2000 } },
      ...{ width: 900, height: 690, depth: 600, plinth: 0, doors: 2 },
    });
    const [worktop] = c.ai.call<string[]>('worktop.create', { cabinetIds: [cab] });
    for (const template of ['washbasinTop', 'washbasinInset', 'sink', 'kitchenSink']) {
      const [id] = c.ai.call<string[]>('item.place', {
        ...{ template, storeyId: c.storeyId, point: { x: 1500, y: 1900 } },
        mount: { kind: 'face', host: { worktop } },
      });
      expect(c.ai.model().items[must(id)]?.mount).toMatchObject({ kind: 'face', host: { worktop } });
      c.ai.call('selection.delete', { itemIds: [id] });
    }
  });
});
