// Sprcha, zástěna a baterie u stěny (docs/navrh-zarizovaci-predmety.md kap. 5 a 6, etapa Z2; akceptační list
// STAV-zarizovaci-predmety Z2): roh, zrcadlení, míra od zástěny, baterie nad vanou, kontrola. Místnost 3 000 × 2 000.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import type { CheckIssue } from '../check/walls.ts';
import type { Vec2 } from '../geometry/index.ts';
import { DRAFT_ID, draftItem } from '../item/draft.ts';
import { itemFrame, itemOutline, itemShape, itemToPlan } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { FIXTURE_CHECKS } from './check.ts';
import { fixtureAt } from './place.ts';
import { axisAt, laneAt, nearestWall, spanOf, spotAt, spotOfItem } from './spot.ts';
import { axisValue, stopName } from './stops.ts';

const T = 'navrh-zarizovaci-predmety 6';
const p = (x: number, y: number): Vec2 => ({ x, y });

function bath() {
  const c = start();
  const [left, top, right] = c.ai
    .call<string[]>('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.typeId, closed: true },
      points: [p(0, 0), p(0, 2000), p(3000, 2000), p(3000, 0)],
    })
    .map((w) => must(w));
  const place = (o: object) => must(c.ai.call<string[]>('item.place', o)[0]);
  const along = (template: string, a: object, o: object = {}) =>
    place({ template, along: { wall: top, from: 'left', ...a }, ...o });
  const item = (id: string) => must(c.ai.model().items[id]);
  const issues = () =>
    c.ai
      .call<CheckIssue[]>('model.check', {})
      .filter((i) => (FIXTURE_CHECKS as readonly string[]).includes(i.kind));
  return { ...c, left: must(left), top: must(top), right: must(right), place, along, item, issues };
}

/** Vložení myší v bodě `at` (stejný výpočet jako nástroj). */
function hover(c: ReturnType<typeof bath>, template: string, at: Vec2) {
  const d = must(draftItem(c.ai.model(), c.storeyId, template) ?? undefined);
  const h = must(nearestWall(d.model, c.storeyId, at) ?? undefined);
  const lane = laneAt(d.model, d.item, h.line, h.t);
  const spot = spotAt(lane, axisAt(lane, spanOf(d.model, d.item).along, h.t));
  const it = fixtureAt(d.model, d.item, spot);
  return { it, spot, m: { ...d.model, items: { ...d.model.items, [DRAFT_ID]: it } } };
}

/** Střed dílu kusu v půdorysu. */
function partAt(m: Model, it: Item, name: string): Vec2 {
  const s = must(itemShape(m, it) ?? undefined);
  const b = must(s.boxes.find((x) => x.name === name));
  return itemToPlan(itemFrame(m, it, s.width), b.x + b.dx / 2, b.y + b.dy / 2);
}
const box = (ring: readonly Vec2[]) => [
  ...[Math.min(...ring.map((q) => q.x)), Math.min(...ring.map((q) => q.y))],
  ...[Math.max(...ring.map((q) => q.x)), Math.max(...ring.map((q) => q.y))],
];
const near = (v: number) => expect.closeTo(v, 3) as number;

describe(`${T}: sprcha a baterie`, () => {
  it(`${T}: klik u levého horního rohu – sprcha dosedne na obě stěny, baterie na boční 600 od rohu`, () => {
    const c = bath();
    const { it, m } = hover(c, 'shower', p(200, 1900));
    expect(box(itemOutline(m, it))).toEqual([near(0), near(800), near(900), near(2000)]);
    expect(it.mirrored).toBe(false);
    const tap = partAt(m, it, 'Baterie');
    expect([tap.x < 60, tap.y]).toEqual([true, near(1400)]);
    expect(partAt(m, it, 'Sklo zástěny').x).toBeCloseTo(896, 1);
  });

  it(`${T}: v pravém rohu je zrcadlově a AI dostane totéž co myš`, () => {
    const c = bath();
    const { it, m } = hover(c, 'shower', p(2800, 1900));
    expect(it.mirrored).toBe(true);
    expect(partAt(m, it, 'Baterie').x).toBeGreaterThan(2940);
    expect(partAt(m, it, 'Sklo zástěny').x).toBeCloseTo(2104, 1);
    const id = c.along('shower', { from: 'right', axis: 450 });
    expect(c.item(id)).toMatchObject({ mirrored: true, rotation: it.rotation });
    expect(c.item(id).point.x).toBeCloseTo(it.point.x, 3);
    // Zadané zrcadlení má přednost.
    expect(c.item(c.along('shower', { from: 'right', axis: 450 }, { mirrored: false })).mirrored).toBe(false);
  });

  it(`${T}: přesunutá do druhého rohu se zrcadlí, ruční zrcadlení na místě zůstane`, () => {
    const c = bath();
    const id = c.along('shower', { axis: 450 });
    c.ai.call('item.update', { itemId: id, mirrored: true });
    expect(c.item(id).mirrored).toBe(true);
    c.ai.call('item.update', { itemId: id, mirrored: false });
    c.ai.call('item.update', { itemId: id, point: p(2550, 2000) });
    expect(c.item(id)).toMatchObject({ mirrored: true, mount: { host: { wall: c.top } } });
  });

  it(`${T}: kopie sprchy v druhém rohu je zrcadlově, zrcadlená kopie se neotočí podruhé`, () => {
    const c = bath();
    const id = c.along('shower', { axis: 450 });
    const [copy] = c.ai.call<string[]>('selection.copy', { itemIds: [id], vector: { x: 2100, y: 0 } });
    expect(c.item(must(copy))).toMatchObject({ mirrored: true, mount: { host: { wall: c.top } } });
    expect(c.item(id).mirrored).toBe(false);
    const d = bath();
    const own = d.along('shower', { axis: 450 });
    const before = new Set(Object.keys(d.ai.model().items));
    const axis = { a: p(1500, 0), b: p(1500, 1000) };
    d.ai.call('selection.transform', { itemIds: [own], mirror: axis, copy: true });
    const twin = must(Object.values(d.ai.model().items).find((i) => !before.has(i.id)));
    expect(twin).toMatchObject({ mirrored: true, mount: { host: { wall: d.top } } });
  });

  it(`${T}: ruční zrcadlení zůstane po změně míry, volby, druhu i délky stěny`, () => {
    const c = bath();
    const id = c.along('shower', { axis: 450 });
    c.ai.call('item.update', { itemId: id, mirrored: true });
    c.ai.call('item.update', { itemId: id, params: { head: 2100 } });
    c.ai.call('item.update', { itemId: id, params: { tap: 'Bez' } });
    expect(c.item(id).mirrored).toBe(true);
    c.ai.call('selection.move', { wallIds: [c.left], vector: { x: -200, y: 0 } });
    c.ai.call('item.changeKind', { itemId: id, template: 'showerTray' });
    expect(c.item(id).mirrored).toBe(true);
  });

  it(`${T}: sprcha uchycená v rohu pootočením má baterii na stěně také`, () => {
    const c = bath();
    const d = must(draftItem(c.ai.model(), c.storeyId, 'showerTray') ?? undefined);
    const sides = new Set<string>();
    for (const x of [1, 2999])
      for (let y = 1000; y < 2000; y += 10)
        for (const turn of [90, 270] as const) {
          const h = must(nearestWall(d.model, c.storeyId, p(x, y)) ?? undefined);
          const it = fixtureAt(d.model, d.item, { line: h.line, t: h.t, turn });
          if (it.mount?.kind !== 'face' || !('wall' in it.mount.host) || it.mount.host.wall !== c.top)
            continue;
          const m = { ...d.model, items: { ...d.model.items, [DRAFT_ID]: it } };
          const tap = partAt(m, it, 'Baterie').x;
          expect(Math.min(tap, 3000 - tap)).toBeLessThan(60);
          sides.add(x === 1 ? 'levý' : 'pravý');
        }
    expect([...sides]).toEqual(['levý', 'pravý']);
  });

  it(`${T}: sprcha bez skla a baterie v průchodu dveří se hlásí`, () => {
    const c = bath();
    c.ai.call('opening.create', { wallId: c.top, center: p(1500, 2000), width: 800, height: 1970, sill: 0 });
    c.along('shower', { axis: 1500 }, { params: { pane: 'Bez', tap: 'Bez' } });
    expect(c.issues().some((i) => i.kind === 'fixtureDoor')).toBe(true);
  });

  it(`${T}: WC vedle sprchy se měří od zástěny, 450 je přesně 450,0`, () => {
    const c = bath();
    const shower = c.along('shower', { axis: 450 });
    const wc = c.along('wcWall', { from: shower, axis: 450 });
    expect(c.item(wc).point.x).toBeCloseTo(1350, 6);
    const spot = must(spotOfItem(c.ai.model(), c.item(wc)) ?? undefined);
    expect(axisValue(spot.stops.left, spot.t)).toBeCloseTo(450, 6);
    expect(stopName(c.ai.model(), spot.stops.left)).toBe('zástěny');
    c.ai.call('item.update', { itemId: shower, params: { pane: 'Bez' } });
    const open = must(spotOfItem(c.ai.model(), c.item(wc)) ?? undefined);
    expect(stopName(c.ai.model(), open.stops.left)).toMatch(/^kraje SP/);
    const screen = c.along('showerScreen', { from: 'right', axis: 1000 });
    expect(c.ai.model().items[screen]?.rotation).toBe(c.item(wc).rotation);
    const right = must(spotOfItem(c.ai.model(), c.item(wc)) ?? undefined);
    expect(stopName(c.ai.model(), right.stops.right)).toBe('zástěny');
  });

  it(`${T}: baterie nad vanou jde na její osu a vaně ani umyvadlu místo nebere`, () => {
    const c = bath();
    c.along('bathtub', { axis: 850 });
    const { it, spot } = hover(c, 'tapWall', p(850, 1900));
    expect(it.point.x).toBeCloseTo(850, 3);
    expect(spot.stops.left.kind).toBe('corner');
    const tap = c.along('tapWall', { axis: 850 }, { params: { axis: 750 } });
    expect(c.issues()).toEqual([]);
    // Umyvadlo pod baterií: baterie místo nezabírá ani se od ní neměří.
    const d = bath();
    d.along('tapWall', { axis: 1500 });
    const basin = hover(d, 'washbasin', p(1500, 1900));
    expect(basin.it.point.x).toBeCloseTo(1500, 3);
    expect(basin.spot.near).toEqual([]);
    expect(c.item(tap).mount).toMatchObject({ host: { wall: c.top } });
  });

  it(`${T}: baterie nad umyvadlem se měří od jeho osy`, () => {
    const c = bath();
    const basin = c.along('washbasin', { axis: 1000 });
    const { spot } = hover(c, 'tapWall', p(1200, 1900));
    expect(spot.stops.left).toMatchObject({ kind: 'axis', id: basin });
  });

  it(`${T}: ve sprchovém koutu WC vadí, baterie ani zástěna ne; koutem se dá projít k WC`, () => {
    const c = bath();
    c.along('shower', { axis: 450 }, { params: { pane: 'Bez', tap: 'Bez' } });
    c.along('tapConcealed', { axis: 450 });
    c.along('showerScreen', { axis: 850 });
    expect(c.issues()).toEqual([]);
    c.along('wcWall', { axis: 600 });
    const found = c.issues().filter((i) => i.kind === 'fixtureClash');
    expect(found.some((i) => /SP1/.test(i.message))).toBe(true);
    // Volno vpředu: podlaha koutu bez skla není překážka.
    const d = bath();
    d.along('shower', { axis: 450 }, { params: { pane: 'Bez', tap: 'Bez' } });
    d.place({ template: 'wcWall', storeyId: d.storeyId, point: p(450, 200), rotation: 180 });
    expect(d.issues().filter((i) => i.kind === 'fixtureFront')).toEqual([]);
  });

  it(`${T}: přepnutý druh sprchy nechá roh i stranu`, () => {
    const c = bath();
    const id = c.along('shower', { from: 'right', axis: 450 });
    c.ai.call('item.changeKind', { itemId: id, template: 'showerTray' });
    expect(c.item(id)).toMatchObject({ mirrored: true, params: { depth: 900 } });
    expect(c.item(id).point).toEqual({ x: near(2550), y: near(2000) });
  });

  it(`${T}: stojánková baterie si v desce udělá vlastní otvor stejně jako mísa`, () => {
    const c = bath();
    const [cab] = c.ai.call<string[]>('cabinet.create', {
      ...{ wallId: c.top, point: p(1500, 2000), width: 900, height: 690, depth: 600, plinth: 0, doors: 2 },
    });
    const [worktop] = c.ai.call<string[]>('worktop.create', { cabinetIds: [cab] });
    const id = c.place({ template: 'tapDeck', storeyId: c.storeyId, point: p(1500, 1900) });
    expect(c.item(id).mount).toMatchObject({ kind: 'face', side: 'top', host: { worktop } });
    expect(c.issues()).toEqual([]);
  });
});
