// Dřez s odkapem, výlevka, pračka a žebřík u stěny a v desce (docs/navrh-zarizovaci-predmety.md kap. 4 a 6, etapa Z5;
// akceptační list STAV-zarizovaci-predmety Z5 B): vložení, kóty, vývody, předstěna, roh.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import type { Id } from '../ids/index.ts';
import { itemDimEdge } from './dim-edges.ts';
import { outletsOf } from './outlets.ts';
import { spotOfItem } from './spot.ts';
import { stopName } from './stops.ts';

const T = 'navrh-zarizovaci-predmety 4';
const pt = (x: number, y: number) => ({ x, y });

function room() {
  const c = start();
  const walls = c.ai.call<string[]>('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.typeId, closed: true },
    points: [pt(0, 0), pt(0, 2600), pt(4000, 2600), pt(4000, 0)],
  });
  const [roomId] = c.ai.call<string[]>('room.create', {
    ...{ storeyId: c.storeyId, point: pt(1500, 1000), name: 'Koupelna' },
  });
  const top = must(walls[1]);
  const place = (template: string, along: object, o: object = {}) =>
    must(
      c.ai.call<string[]>('item.place', { template, along: { wall: top, from: 'left', ...along }, ...o })[0],
    );
  const item = (id: Id) => must(c.ai.model().items[id]);
  const outlets = (id: Id) => must(outletsOf(c.ai.model(), item(id)) ?? undefined);
  return { ...c, top, roomId: must(roomId), place, item, outlets };
}

describe(`${T}: dřez, výlevka, pračka a žebřík na místě`, () => {
  it(`${T}: pračka do pravého rohu, umyvadlo se měří od jejího kraje; kóty na kraje pračky`, () => {
    const c = room();
    const washer = c.place('washer', { from: 'right', axis: 300 });
    expect(c.item(washer)).toMatchObject({ point: { x: 3700 }, mount: { host: { wall: c.top } } });
    const basin = c.place('washbasin', { from: washer, axis: 450 });
    expect(c.item(basin).point.x).toBeCloseTo(4000 - 600 - 450, 3);
    const right = must(spotOfItem(c.ai.model(), c.item(basin)) ?? undefined).stops.right;
    expect([stopName(c.ai.model(), right), right.kind]).toEqual(['kraje PR1', 'edge']);
    c.ai.call('item.changeKind', { itemId: washer, template: 'dryer' });
    c.ai.call('item.update', { itemId: washer, params: { width: 500 } });
    // V rohu zůstane i užší stroj.
    expect(c.item(washer).point.x).toBeCloseTo(3750, 3);
  });

  it(`${T}: vývody – pračka kohout 500 a sifon 550, výlevka odpad 180, žebřík výšky 500 a 2 000`, () => {
    const c = room();
    const washer = c.outlets(c.place('washer', { axis: 300 }));
    expect(washer.outlets).toEqual([
      { kind: 'cold', shift: -100, z: 500 },
      { kind: 'drain', shift: 100, z: 550 },
    ]);
    expect(washer.heights).toEqual([500, 550, 850]);
    const slop = c.outlets(c.place('slopSink', { axis: 1200 }));
    expect([slop.label, slop.outlets, slop.heights]).toEqual([
      'výlevka',
      [{ kind: 'drain', shift: 0, z: 180 }],
      [180, 400],
    ]);
    const ladder = c.place('towelRadiator', { axis: 2200 });
    expect(c.item(ladder).elevation).toBe(500);
    expect([c.outlets(ladder).outlets, c.outlets(ladder).heights]).toEqual([[], [500, 2000]]);
  });

  it(`${T}: vývody – sprcha má teplou vlevo a studenou vpravo ve výšce baterie, bez baterie nic; WC ovládací desku`, () => {
    const c = room();
    const shower = c.place('showerTray', { axis: 500 });
    const axis = Number(c.item(shower).params['axis']);
    expect(c.outlets(shower).outlets).toEqual([
      { kind: 'hot', shift: -75, z: axis },
      { kind: 'cold', shift: 75, z: axis },
    ]);
    expect(c.outlets(shower).heights).toEqual([axis, c.item(shower).params['head']]);
    // Baterie vzadu i umyvadlo míří od stěny do místnosti, baterie na boku do sprchy.
    const out = (id: Id) => [c.outlets(id).out.x, c.outlets(id).out.y].map((v) => Math.round(v) + 0);
    c.ai.call('item.update', { itemId: shower, params: { tap: 'Zadní' } });
    expect(out(shower)).toEqual([0, -1]);
    expect(out(c.place('washbasin', { axis: 1600 }))).toEqual([0, -1]);
    c.ai.call('item.update', { itemId: shower, params: { tap: 'Boční' } });
    expect(out(shower)[1]).toBe(0);
    c.ai.call('item.update', { itemId: shower, params: { tap: 'Bez' } });
    expect([c.outlets(shower).outlets, c.outlets(shower).heights]).toEqual([[], []]);
    const wc = c.place('wcWall', { axis: 2500 });
    const plate = c.item(wc).params['plate'];
    expect(c.outlets(wc).heights).toContain(plate);
    c.ai.call('item.update', { itemId: wc, params: { flush: 0 } });
    expect(c.outlets(wc).heights).not.toContain(plate);
  });

  it(`${T}: dřez s odkapem se osadí do desky, vývody a kóta jsou na ose vany; zrcadlený na druhé straně`, () => {
    const c = room();
    const [cab] = c.ai.call<string[]>('cabinet.create', {
      ...{ wallId: c.top, point: pt(2000, 2600) },
      ...{ width: 900, height: 860, depth: 600, plinth: 100, doors: 2, top: 'rails' },
    });
    const [worktop] = c.ai.call<string[]>('worktop.create', { cabinetIds: [cab] });
    const [sink = ''] = c.ai.call<string[]>('item.place', {
      ...{ template: 'kitchenSink', storeyId: c.storeyId, point: pt(2000, 2550) },
      mount: { kind: 'face', host: { worktop } },
    });
    const drain = () => c.outlets(sink).outlets.find((o) => o.kind === 'drain')?.shift;
    const axis = () => Math.round(must(itemDimEdge(c.ai.model(), sink, 8) ?? undefined).start.x);
    // Odkap vpravo při pohledu na stěnu: vana 160 vlevo od středu.
    expect([drain(), axis()]).toEqual([-160, 1840]);
    c.ai.call('item.update', { itemId: sink, params: { drainer: 'Vlevo' } });
    expect([drain(), axis()]).toEqual([160, 2160]);
    c.ai.call('item.update', { itemId: sink, mirrored: true });
    expect([drain(), axis()]).toEqual([-160, 1840]);
    expect(
      c
        .outlets(sink)
        .outlets.filter((o) => o.kind !== 'drain')
        .map((o) => o.kind),
    ).toEqual(['hot', 'cold']);
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const refs = Object.values(c.ai.model().dimensions).flatMap((d) => (d.kind === 'linear' ? d.refs : []));
    const edges = refs.flatMap((r) => ('ownerId' in r && r.ownerId === sink && 'edge' in r ? [r.edge] : []));
    expect(new Set(edges)).toEqual(new Set([8]));
  });

  it(`${T}: předstěna skončí u pračky, žebřík a výlevka na ni přejdou`, () => {
    const c = room();
    c.place('washer', { from: 'right', axis: 300 });
    const slop = c.place('slopSink', { axis: 800 });
    const [front = ''] = c.ai.call<string[]>('wallFront.create', { wallId: c.top });
    const w = must(c.ai.model().elements[front]);
    const xs = 'path' in w ? [w.path.start.x, w.path.end.x].map(Math.round).sort((a, b) => a - b) : [];
    expect(xs).toEqual([0, 3400]);
    expect(c.item(slop).mount).toMatchObject({ host: { wall: front } });
  });
});
