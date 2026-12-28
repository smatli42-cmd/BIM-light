// Zařizovací předměty u stěny (docs/navrh-zarizovaci-predmety.md kap. 6 a 8, etapa Z1): natočení k líci, míra na osu,
// uchycení a starší kusy. Místnost 3 000 × 2 000 po vnitřním líci, příkazy jako od AI.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import { DRAFT_ID, draftItem } from '../item/draft.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import { insideRing } from '../covering/clip-line.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import { fixtureAt } from './place.ts';
import { axisAt, laneAt, nearestWall, spanOf, spotAt } from './spot.ts';

const T = 'navrh-zarizovaci-predmety 6';
const p = (x: number, y: number): Vec2 => ({ x, y });

/** Koupelna 3 000 × 2 000: levá, horní, pravá, spodní stěna (vnitřní líce na osách x, y). */
function bath(points = [p(0, 0), p(0, 2000), p(3000, 2000), p(3000, 0)]) {
  const c = start();
  const walls = c.ai.call<string[]>('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.typeId, points, closed: true },
  });
  const [left, top, right, bottom] = walls.map((w) => must(w));
  const item = (id: string) => must(c.ai.model().items[id]);
  const place = (o: object) => must(c.ai.call<string[]>('item.place', o)[0]);
  const along = (template: string, a: object, o: object = {}) =>
    place({ template, along: { wall: top, ...a }, ...o });
  return {
    ...c,
    walls,
    item,
    place,
    along,
    left: must(left),
    top: must(top),
    right: must(right),
    bottom: must(bottom),
  };
}

/** Vložení myší: kus u stěny, když je kurzor v bodě `at` (stejný výpočet jako nástroj). */
function hover(c: ReturnType<typeof bath>, template: string, at: Vec2, turn: 0 | 90 = 0) {
  const d = must(draftItem(c.ai.model(), c.storeyId, template) ?? undefined);
  const h = nearestWall(d.model, c.storeyId, at);
  if (!h) return null;
  const lane = laneAt(d.model, d.item, h.line, h.t, turn);
  const t = axisAt(lane, spanOf(d.model, d.item, turn).along, h.t);
  const it = fixtureAt(d.model, d.item, spotAt(lane, t, turn));
  const m = { ...d.model, items: { ...d.model.items, [DRAFT_ID]: it } };
  return { it, m, outline: itemOutline(m, it), spot: spotAt(lane, t, turn) };
}

/** Kolik bodů obrysu kusu leží hlouběji než 1 mm v některé stěně. */
function inWalls(m: Parameters<typeof itemOutline>[0], outline: readonly Vec2[]): number {
  const mid = outline.reduce((a, q) => p(a.x + q.x / 4, a.y + q.y / 4), p(0, 0));
  const pull = (q: Vec2) => p(q.x + (mid.x - q.x) * 0.004, q.y + (mid.y - q.y) * 0.004);
  return allWalls(m).reduce(
    (n, w) => n + outline.filter((q) => insideRing(pull(q), wallGeometry(m, w).outline)).length,
    0,
  );
}

describe(`${T}: předmět se natočí zády k nejbližší stěně`, () => {
  it(`${T}: u každé ze čtyř stěn stojí zády na líci a čelem do místnosti`, () => {
    const c = bath();
    for (const [at, rotation, back] of [
      [p(1200, 1700), 0, p(1200, 2000)],
      [p(300, 1000), 90, p(0, 1000)],
      [p(2700, 1000), 270, p(3000, 1000)],
      [p(1200, 300), 180, p(1200, 0)],
    ] as const) {
      const h = must(hover(c, 'wcWall', at) ?? undefined);
      expect(h.it.rotation).toBeCloseTo(rotation, 6);
      expect(h.it.point.x).toBeCloseTo(back.x, 6);
      expect(h.it.point.y).toBeCloseTo(back.y, 6);
      expect(inWalls(h.m, h.outline)).toBe(0);
    }
  });

  it(`${T}: stojí na straně zdi, kde je myš – zvenku na vnějším líci`, () => {
    const c = bath();
    const h = must(hover(c, 'wcWall', p(1200, 2500)) ?? undefined);
    expect(h.it.point.y).toBeCloseTo(2300, 6);
    expect(h.it.rotation).toBeCloseTo(180, 6);
    expect(inWalls(h.m, h.outline)).toBe(0);
  });

  it(`${T}: šikmá stěna natočí předmět kolmo k sobě`, () => {
    const c = bath([p(0, 0), p(0, 2000), p(3000, 3000), p(3000, 0)]);
    const h = must(hover(c, 'washbasin', p(1500, 2300)) ?? undefined);
    const w = must(c.ai.model().elements[c.top]);
    const path = w.category === 'wall' ? w.path : undefined;
    const u = sub(must(path).end, must(path).start);
    const [a, b] = h.outline as [Vec2, Vec2];
    expect(Math.abs(u.x * (b.y - a.y) - u.y * (b.x - a.x)) / Math.hypot(u.x, u.y)).toBeLessThan(1e-4);
    expect(inWalls(h.m, h.outline)).toBe(0);
  });

  it(`${T}: oblouková stěna – předmět nikdy není ve zdi, zvenku ani zevnitř`, () => {
    const c = bath();
    const [arc] = c.ai.call<string[]>('wall.create', {
      ...{ storeyId: c.storeyId, typeId: c.typeId },
      path: { kind: 'arc', start: p(10000, 0), end: p(13000, 0), bulge: 0.8 },
    });
    expect(arc).toBeTruthy();
    const w = c.ai.model().elements[must(arc)];
    const g = wallGeometry(c.ai.model(), w as never);
    const mid = must(g.outline[Math.floor(g.outline.length / 4)]);
    const centre = p(11500, 0);
    for (const k of [0.75, 1.35]) {
      const at = p(centre.x + (mid.x - centre.x) * k, centre.y + (mid.y - centre.y) * k);
      const h = hover(c, 'washbasin', at);
      if (!h) throw new Error(`u oblouku nic (${k})`);
      expect(inWalls(h.m, h.outline)).toBe(0);
    }
  });

  it(`${T}: vana v rohu dosedne na obě stěny`, () => {
    const c = bath();
    const h = must(hover(c, 'bathtub', p(200, 1800)) ?? undefined);
    const xs = h.outline.map((q) => q.x);
    const ys = h.outline.map((q) => q.y);
    expect(Math.min(...xs)).toBeCloseTo(0, 6);
    expect(Math.max(...ys)).toBeCloseTo(2000, 6);
  });

  it(`${T}: Mezerník předmět pootočí na místě, v rohu se tím uchytí na druhou stěnu`, () => {
    const c = bath();
    const h = must(hover(c, 'bathtub', p(200, 1850), 90) ?? undefined);
    expect(h.it.rotation).toBeCloseTo(90, 6);
    expect(h.outline.map((q) => q.x).sort((a, b) => a - b)[0]).toBeCloseTo(0, 6);
    expect(h.it.mount).toMatchObject({ host: { wall: c.left } });
    const free = must(hover(c, 'wc', p(1500, 1850), 90) ?? undefined);
    expect(free.it.mount).toBeUndefined();
    expect(Math.max(...free.outline.map((q) => q.y))).toBeCloseTo(2000, 6);
  });
});

describe(`${T}: míra na osu`, () => {
  it(`${T}: WC závěsné 450 od rohu má osu přesně 450,0`, () => {
    const c = bath();
    const id = c.along('wcWall', { from: 'left', axis: 450 });
    expect(c.item(id).point.x).toBeCloseTo(450, 9);
    expect(c.item(id).point.y).toBeCloseTo(2000, 9);
    const right = c.along('wcWall', { from: 'right', axis: 450 });
    expect(c.item(right).point.x).toBeCloseTo(2550, 9);
  });

  it(`${T}: měří se k nejbližšímu rohu nebo k ose souseda, od vany k jejímu kraji`, () => {
    const c = bath();
    const wc = c.along('wcWall', { from: 'left', axis: 450 });
    const h = must(hover(c, 'washbasin', p(1100, 1800)) ?? undefined);
    expect(h.spot.stops.left).toMatchObject({ kind: 'axis', id: wc });
    expect(h.spot.stops.right).toMatchObject({ kind: 'corner', id: c.right });
    const d = bath();
    const tub = d.along('bathtub', { from: 'left', axis: 850 });
    const by = must(hover(d, 'wcWall', p(2200, 1800)) ?? undefined);
    expect(by.spot.stops.left).toMatchObject({ kind: 'edge', id: tub });
    expect(by.spot.stops.left.t).toBeCloseTo(1700, 6);
  });

  it(`${T}: umyvadlo 600 od osy WC, na zadanou stranu i samo tam, kam se vejde`, () => {
    const c = bath();
    const wc = c.along('wcWall', { from: 'left', axis: 450 });
    const u = c.along('washbasin', { from: wc, axis: 600 });
    expect(c.item(u).point.x).toBeCloseTo(1050, 9);
    const d = bath();
    const mid = d.along('wcWall', { from: 'left', axis: 1500 });
    expect(d.item(d.along('washbasin', { from: mid, axis: 600, side: 'left' })).point.x).toBeCloseTo(900, 9);
  });

  it(`${T}: přepsaná míra v dočasné kótě posune předmět, soused i roh stojí`, () => {
    const c = bath();
    const wc = c.along('wcWall', { from: 'left', axis: 450 });
    const u = c.along('washbasin', { from: wc, axis: 600 });
    const { dims } = c.ai.call<{ dims: { side: string; value: number }[] }>('element.tempDimensions', {
      elementId: u,
    });
    expect(dims.map((d) => [d.side, d.value])).toEqual([
      ['left', 600],
      ['right', 1950],
    ]);
    c.ai.call('element.setDistance', { elementId: u, side: 'left', value: 700 });
    expect(c.item(u).point.x).toBeCloseTo(1150, 9);
    expect(c.item(u).mount).toMatchObject({ host: { wall: c.top } });
    expect(c.item(wc).point.x).toBeCloseTo(450, 9);
  });

  it(`${T}: příčka dělí stěnu na dva úseky, měří se od jejího líce`, () => {
    const c = bath();
    c.ai.call('wall.chain', { storeyId: c.storeyId, typeId: c.typeId, points: [p(1500, 0), p(1500, 2000)] });
    const h = must(hover(c, 'wcWall', p(2300, 1800)) ?? undefined);
    const faces = c.ai.call<{ wall: string; face: string; length: number }[]>('item.wallSpots', {
      wallId: c.top,
    });
    const inner = faces.filter((f) => f.length < 2000);
    expect(inner.length).toBe(2);
    expect(inner.reduce((s, f) => s + f.length, 0)).toBeCloseTo(2700, 6);
    expect(h.spot.stops.left.kind).toBe('corner');
    expect(h.spot.run.right.t - h.spot.run.left.t).toBeCloseTo(must(inner[1]).length, 6);
  });
});

describe(`${T}: bouraná stěna`, () => {
  it(`${T}: míra na osu se od bourané příčky neměří a předmět na ni nejde postavit`, () => {
    const c = bath();
    const [cut] = c.ai.call<string[]>('wall.create', {
      ...{ storeyId: c.storeyId, typeId: c.typeId, status: 'demolished' },
      path: { kind: 'line', start: p(1500, 0), end: p(1500, 2000) },
    });
    expect(c.ai.model().elements[must(cut)]).toMatchObject({ status: 'demolished' });
    const h = must(hover(c, 'wcWall', p(2000, 1700)) ?? undefined);
    expect(h.spot.run.right.t - h.spot.run.left.t).toBeCloseTo(3000, 6);
    const spots = c.ai.call<{ wall: string }[]>('item.wallSpots', {});
    expect(spots.some((x) => x.wall === cut)).toBe(false);
    const item = { template: 'wcWall', along: { wall: cut, face: 'ref', from: 'left', axis: 450 } };
    expect(() => c.place(item)).toThrow(/bourá/);
  });
});

describe(`${T}: předmět jde se stěnou`, () => {
  it(`${T}: posun, otočení i tloušťka stěny vezmou předmět s sebou`, () => {
    const c = bath();
    const id = c.along('wcWall', { from: 'left', axis: 450 });
    const back = () => {
      const m = c.ai.model();
      const w = m.elements[c.top];
      const face = wallGeometry(m, w as never).faces;
      const it = c.item(id);
      const dirs = [face.ref, face.opp].map((f) => {
        const u = sub(f.end, f.start);
        const n = p(-u.y / Math.hypot(u.x, u.y), u.x / Math.hypot(u.x, u.y));
        return Math.abs(dot(sub(it.point, f.start), n));
      });
      return Math.min(...dirs);
    };
    c.ai.call('selection.move', { wallIds: [c.top], vector: { x: 0, y: 250 } });
    expect(c.item(id).point.y).toBeCloseTo(2250, 6);
    expect(back()).toBeLessThan(1e-6);
    c.ai.call('selection.transform', { wallIds: [c.top], rotate: { center: p(0, 2250), angleDeg: 15 } });
    expect(back()).toBeLessThan(1e-6);
    expect(c.item(id).rotation).toBeCloseTo(15, 6);
    const other = must(
      c.ai
        .call<{ wallTypes: { id: string; thickness: number }[] }>('project.info')
        .wallTypes.find((t) => t.thickness < 200),
    );
    c.ai.call('wall.setType', { wallIds: [c.top], typeId: other.id });
    expect(back()).toBeLessThan(1e-6);
    expect(c.item(id).mount).toBeDefined();
  });

  it(`${T}: smazaná stěna předmět nesmaže ani neposune`, () => {
    const c = bath();
    const id = c.along('washbasin', { from: 'left', axis: 1200 });
    const was = c.item(id);
    c.ai.call('selection.delete', { wallIds: [c.top] });
    expect(c.item(id)).toMatchObject({ point: was.point, rotation: was.rotation, elevation: was.elevation });
    expect(c.item(id).mount).toBeUndefined();
  });

  it(`${T}: změna výšky nechá spodek na podlaze`, () => {
    const c = bath();
    const id = c.along('washbasin', { from: 'left', axis: 1200 });
    c.ai.call('item.update', { itemId: id, params: { rim: 1000 } });
    expect(c.item(id).elevation).toBeCloseTo(0, 6);
    expect(itemShape(c.ai.model(), c.item(id))?.height).toBe(1000);
    c.ai.call('item.update', { itemId: id, params: { rim: 800 }, point: p(1300, 2000) });
    expect(c.item(id).elevation).toBeCloseTo(0, 6);
    expect(c.item(id).point.x).toBeCloseTo(1300, 6);
  });

  it(`${T}: otočený předmět se uvolní, přetažený k jiné stěně se na ni uchytí`, () => {
    const c = bath();
    const id = c.along('wcWall', { from: 'left', axis: 1500 });
    c.ai.call('selection.move', { itemIds: [id], vector: { x: 1400, y: -900 } });
    expect(c.item(id).mount).toMatchObject({ host: { wall: c.right } });
    expect(c.item(id).rotation).toBeCloseTo(270, 6);
    c.ai.call('item.rotate90', { itemIds: [id] });
    expect(c.item(id).mount).toBeUndefined();
  });

  it(`${T}: na obloukové stěně otočený předmět zůstane otočený a uvolní se, posunutý jde po oblouku`, () => {
    const c = bath();
    const [arc] = c.ai.call<string[]>('wall.create', {
      ...{ storeyId: c.storeyId, typeId: c.typeId },
      path: { kind: 'arc', start: p(10000, 0), end: p(16000, 0), bulge: 0.8 },
    });
    for (const template of ['wcWall', 'washbasin', 'bathtub']) {
      const id = c.place({ template, along: { wall: must(arc), face: 'ref', from: 'left', axis: 2500 } });
      const was = c.item(id);
      expect(was.mount).toBeDefined();
      c.ai.call('selection.move', { itemIds: [id], vector: { x: 60, y: 0 } });
      const moved = c.item(id);
      expect(moved.mount).toMatchObject({ host: { wall: arc } });
      expect(moved.rotation).not.toBeCloseTo(was.rotation, 1);
      c.ai.call('item.rotate90', { itemIds: [id] });
      expect(c.item(id).mount).toBeUndefined();
      const turn = (c.item(id).rotation - moved.rotation + 720) % 360;
      expect(Math.min(Math.abs(turn - 90), Math.abs(turn - 270))).toBeLessThan(1e-6);
      c.ai.call('selection.delete', { itemIds: [id] });
    }
  });

  it(`${T}: přepnutý druh nechá stěnu i osu, míry má z nové šablony`, () => {
    const c = bath();
    const id = c.along('wcWall', { from: 'left', axis: 450 });
    c.ai.call('item.changeKind', { itemId: id, template: 'wc' });
    expect(c.item(id).point.x).toBeCloseTo(450, 6);
    expect(itemShape(c.ai.model(), c.item(id))).toMatchObject({ depth: 650, height: 800 });
    expect(c.item(id)).toMatchObject({ mount: { host: { wall: c.top } } });
    expect(c.item(id).elevation).toBeCloseTo(0, 6);
  });
});

describe(`${T}: starší volné kusy`, () => {
  it(`${T}: volný kus zůstane, kde je, dokud ho uživatel neuchytí`, () => {
    const c = bath();
    const id = c.place({ template: 'wcWall', storeyId: c.storeyId, point: p(700, 1950) });
    c.ai.call('selection.move', { wallIds: [c.top], vector: { x: 0, y: 50 } });
    expect(c.item(id)).toMatchObject({ point: p(700, 1950) });
    expect(c.item(id).mount).toBeUndefined();
    c.ai.call('item.attachToWall', { itemId: id });
    expect(c.item(id).point.x).toBeCloseTo(700, 6);
    expect(c.item(id).point.y).toBeCloseTo(2050, 6);
    expect(c.item(id).mount).toMatchObject({ host: { wall: c.top } });
  });

  it(`${T}: dál než 300 mm od stěny program řekne proč to nejde`, () => {
    const c = bath();
    const id = c.place({ template: 'wcWall', storeyId: c.storeyId, point: p(700, 1500) });
    expect(c.ai.raw('item.attachToWall', { itemId: id })).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining('500 mm daleko, uchytit jde do 300 mm') as string },
    });
  });
});
