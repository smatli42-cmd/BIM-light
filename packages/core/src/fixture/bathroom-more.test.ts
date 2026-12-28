// Zbylé předměty koupelny u stěny (docs/navrh-zarizovaci-predmety.md kap. 4 a 6, etapa Z5; akceptační list
// STAV-zarizovaci-predmety Z5): dvě osy dvojumyvadla, rohová vana v obou rozích, bidet, vývody, kontrola.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { itemCutouts } from '../cutout/follow.ts';
import { cutoutPolygon } from '../cutout/outline.ts';
import type { Vec2 } from '../geometry/index.ts';
import { itemFrame, itemShape, itemToPlan } from '../item/frame.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixtureState } from './check.ts';
import { itemDimEdge } from './dim-edges.ts';
import { outletsOf } from './outlets.ts';
import { spotOfItem } from './spot.ts';
import { axisValue, stopName } from './stops.ts';

const T = 'navrh-zarizovaci-predmety 4';
const p = (x: number, y: number): Vec2 => ({ x, y });

function bath(width = 4000) {
  const c = start();
  const [left, top, right] = c.ai
    .call<string[]>('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.typeId, closed: true },
      points: [p(0, 0), p(0, 2600), p(width, 2600), p(width, 0)],
    })
    .map((w) => must(w));
  const [roomId] = c.ai.call<string[]>('room.create', {
    ...{ storeyId: c.storeyId, point: p(1500, 1000), name: 'Koupelna' },
  });
  const place = (template: string, along: object, o: object = {}) =>
    must(
      c.ai.call<string[]>('item.place', { template, along: { wall: top, from: 'left', ...along }, ...o })[0],
    );
  const item = (id: string) => must(c.ai.model().items[id]);
  return { ...c, left: must(left), top: must(top), right: must(right), roomId: must(roomId), place, item };
}

/** Střed výpusti v půdorysu. */
function wasteAt(c: ReturnType<typeof bath>, id: string): Vec2 {
  const [m, it] = [c.ai.model(), c.item(id)];
  const s = must(itemShape(m, it) ?? undefined);
  const b = must(s.boxes.find((x) => x.name === 'Výpust'));
  return itemToPlan(itemFrame(m, it, s.width), b.x + b.dx / 2, b.y + b.dy / 2);
}
const near = (v: number) => expect.closeTo(v, 1) as number;

describe(`${T}: zbylé předměty u stěny`, () => {
  it(`${T}: dvojumyvadlo má dvě osy – kóty v půdorysu 300 a 900 od kraje, soused se měří od bližší`, () => {
    const c = bath();
    const double = c.place('washbasinDouble', { axis: 1000 });
    const xs = [6, 7].map((e) => Math.round(must(itemDimEdge(c.ai.model(), double, e) ?? undefined).start.x));
    expect(xs.sort((a, b) => a - b)).toEqual([700, 1300]);
    const wc = c.place('wcWall', { from: double, axis: 700 });
    expect(c.item(wc).point.x).toBeCloseTo(2000, 3);
    const left = must(spotOfItem(c.ai.model(), c.item(wc)) ?? undefined).stops.left;
    expect([stopName(c.ai.model(), left), axisValue(left, 2000)]).toEqual(['U1', near(700)]);
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const refs = Object.values(c.ai.model().dimensions).flatMap((d) => (d.kind === 'linear' ? d.refs : []));
    const bowls = refs
      .filter((r) => 'ownerId' in r && r.ownerId === double)
      .map((r) => 'edge' in r && r.edge);
    expect(new Set(bowls)).toEqual(new Set([6, 7]));
  });

  it(`${T}: vývody – dvojumyvadlo dvakrát, bidet ventily 215 s roztečí 120 a odpad 150`, () => {
    const c = bath();
    const double = c.place('washbasinDouble', { axis: 1000 });
    const bidet = c.place('bidetWall', { axis: 2500 });
    const of = (id: string) => must(outletsOf(c.ai.model(), c.item(id)) ?? undefined);
    expect(
      of(double)
        .outlets.filter((o) => o.kind === 'drain')
        .map((o) => [o.shift, o.z]),
    ).toEqual([
      [-300, 550],
      [300, 550],
    ]);
    expect(of(bidet)).toMatchObject({ label: 'bidet', heights: [150, 215, 430] });
    expect(of(bidet).outlets).toEqual([
      { kind: 'drain', shift: 0, z: 150 },
      { kind: 'hot', shift: -60, z: 215 },
      { kind: 'cold', shift: 60, z: 215 },
    ]);
  });

  it(`${T}: rohová vana stojí rovnými stranami v rohu, v pravém rohu zrcadlově, i po přesunu`, () => {
    const c = bath();
    const id = c.place('bathtubCorner', { axis: 700 });
    expect(c.item(id)).toMatchObject({ mirrored: false, mount: { host: { wall: c.top } } });
    const left = wasteAt(c, id);
    const right = c.place('bathtubCorner', { from: 'right', axis: 700 });
    expect(c.item(right).mirrored).toBe(true);
    // Výpust je v pravém rohu stejně daleko od boční stěny jako v levém.
    expect(4000 - wasteAt(c, right).x).toBeCloseTo(left.x, 1);
    c.ai.call('item.delete', { itemIds: [right] });
    c.ai.call('item.update', { itemId: id, point: p(3300, 2600) });
    expect(c.item(id).mirrored).toBe(true);
  });

  it(`${T}: druh se přepne na místě – vana vestavěná, volná, rohová; bidet; umyvadlo na dvojumyvadlo`, () => {
    const c = bath();
    const tub = c.place('bathtub', { from: 'right', axis: 1400 });
    for (const template of ['bathtubFree', 'bathtubCorner']) {
      c.ai.call('item.changeKind', { itemId: tub, template });
      expect(c.item(tub)).toMatchObject({ mirrored: false, mount: { host: { wall: c.top } } });
      expect(c.item(tub).point.x).toBeCloseTo(2600, 3);
    }
    const basin = c.place('washbasin', { axis: 900 });
    c.ai.call('item.changeKind', { itemId: basin, template: 'washbasinDouble' });
    expect(c.item(basin)).toMatchObject({ params: { width: 1200, depth: 480 }, point: { x: near(900) } });
    c.ai.call('item.changeKind', { itemId: basin, template: 'bidet' });
    expect(c.item(basin).params['rim']).toBe(430);
  });

  it(`${T}: vana a sprcha v rohu v něm zůstanou i po změně druhu nebo šířky (kontrola rozdílu Z5)`, () => {
    const c = bath();
    const x = (id: string) => Math.round(c.item(id).point.x);
    for (const [from, at] of [
      ['right', (half: number) => 4000 - half],
      ['left', (half: number) => half],
    ] as const) {
      const id = c.place('bathtub', { from, axis: 850 });
      const kind = (template: string) => c.ai.call('item.changeKind', { itemId: id, template });
      kind('bathtubCorner');
      expect([from, x(id), c.item(id).mirrored]).toEqual([from, at(700), from === 'right']);
      c.ai.call('item.update', { itemId: id, params: { width: 1600 } });
      expect([from, x(id), c.item(id).mirrored]).toEqual([from, at(800), from === 'right']);
      kind('bathtub');
      expect([from, x(id)]).toEqual([from, at(850)]);
      c.ai.call('item.update', { itemId: id, params: { width: 1800, height: 550 } });
      expect([from, x(id), c.item(id).elevation]).toEqual([from, at(900), 0]);
      c.ai.call('item.delete', { itemIds: [id] });
    }
    const shower = c.place('shower', { from: 'right', axis: 450 });
    c.ai.call('item.update', { itemId: shower, params: { width: 1000 } });
    expect(x(shower)).toBe(3500);
    // Zástěna místo koutu zůstane na jeho ose, k boční stěně neskočí.
    c.ai.call('item.changeKind', { itemId: shower, template: 'showerScreen' });
    expect(x(shower)).toBe(3500);
    // Od umyvadla se měří k ose, ta se změnou šířky nehne.
    const basin = c.place('washbasin', { axis: 300 });
    c.ai.call('item.update', { itemId: basin, params: { width: 700 } });
    expect(x(basin)).toBe(300);
  });

  it(`${T}: kontrola hlídá u bidetu osu a místo jako u WC, u dvojumyvadla jako u umyvadla`, () => {
    const c = bath();
    const state = (id: string) => fixtureState(c.ai.model(), c.item(id));
    const bidet = c.place('bidetWall', { axis: 400 });
    expect(state(bidet).issues.map((i) => i.message)).toEqual([
      'BI1 má osu 400 mm od boční stěny, stačí 450.',
    ]);
    expect(state(bidet).front?.need).toBe(500);
    const double = c.place('washbasinDouble', { from: 'right', axis: 600 });
    expect(state(double)).toMatchObject({ issues: [], front: { need: 650 } });
    expect(state(c.place('bathtubFree', { wall: c.left, from: 'left', axis: 900 })).front?.need).toBe(650);
  });

  it(`${T}: zapuštěné umyvadlo si v pracovní desce vyřízne ovál, okraj zůstane 20 nad ní`, () => {
    const c = start();
    const [cabinet] = c.ai.call<string[]>('cabinet.create', {
      ...{ storeyId: c.storeyId, point: p(0, 0), top: 'rails' },
      ...{ width: 900, height: 760, depth: 600, plinth: 100 },
    });
    c.ai.call('worktop.create', { cabinetIds: [cabinet] });
    const put = (template: string) => {
      const o = { template, storeyId: c.storeyId, point: p(450, 490) };
      const [id = ''] = c.ai.call<string[]>('item.place', o);
      return must(c.ai.model().items[id]);
    };
    // Mísa na desku má spodek na líci desky.
    const onTop = put('washbasinTop');
    c.ai.call('item.delete', { itemIds: [onTop.id] });
    const basin = put('washbasinInset');
    expect(basin.elevation + 180).toBeCloseTo(onTop.elevation + 20, 3);
    const cuts = must(itemCutouts(c.ai.model(), basin) ?? undefined).cutouts;
    expect(cuts).toHaveLength(1);
    expect(Math.abs(signedArea(cutoutPolygon(must(cuts[0]))))).toBeCloseTo((Math.PI * 494 * 354) / 4, -3);
  });
});
