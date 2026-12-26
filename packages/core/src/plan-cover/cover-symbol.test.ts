// Zakrývání předmětů s vlastní půdorysnou značkou (STAV-zakryvani-pudorys, připomínka uživatele 2026-12-26):
// značka má v každém místě výšku tělesa předmětu pod ní, ne výšku celého předmětu.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { polygonsArea, unionRings } from '../covering/polygon.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { typeSymbol } from '../item/symbol.ts';
import { facesMesh } from '../mesh/index.ts';
import { drawView } from '../view/draw-view.ts';
import { symbolHeight } from './piece-parts.ts';
import type { CoverRow } from './report.ts';
import { solidParts } from './solid-parts.ts';
import { symbolParts } from './symbol-parts.ts';

const S = 'STAV-zakryvani-pudorys značka';
const FRAME = { origin: { x: 50, y: 0 }, ex: { x: 1, y: 0 }, ey: { x: 0, y: 1 }, width: 100, z0: 0 };
type Client = ReturnType<typeof start>;

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const line = (points: Vec2[], closed = true) => ({ kind: 'line', points, closed, role: 'outline' });
const fill = (points: Vec2[]) => ({ kind: 'fill', points });

/** Stůl 1600 × 800 × 750 a židle 450 × 520 (sedák 450, záda 60 mm do 850) zasunutá zepředu o `under`. */
function dining(under: number, shapes?: readonly object[], rotation = 180) {
  const c = start();
  c.ai.call('view.setDetail', { viewId: c.viewId, detail: 'medium' });
  const put = (template: string, y: number, more: object) =>
    must(
      c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x: 0, y }, ...more })[0],
    );
  const table = put('table', 0, { params: { width: 1600, depth: 800, height: 750, chairs: 0 } });
  const chair = put('chair', -1320 + under, { rotation });
  const typeId = must(c.ai.model().items[chair]).typeId;
  if (shapes) c.ai.call('itemType.setSymbol', { typeId, detail: 'medium', width: 450, depth: 520, shapes });
  return { c, table, chair, typeId };
}
const primsOf = (c: Client, id: string): Primitive[] =>
  drawView(c.ai.model(), c.viewId).primitives.filter((p) => p.source.elementId === id);
const row = (c: Client, elementId: string) =>
  c.ai.call<CoverRow>('furniture.planCover', { viewId: c.viewId, elementId });
/** Čára bez dělicích bodů uvnitř rovného úseku. */
const corners = (pts: readonly Vec2[]) =>
  pts.filter((p, i) => {
    const [a, b] = [pts[i - 1], pts[i + 1]];
    if (!a || !b) return true;
    const area = (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x);
    return Math.abs(area) > 0.01 * Math.hypot(b.x - a.x, b.y - a.y);
  });
/** Čáry kusu jako seřazené rohy na mm. */
const drawn = (c: Client, id: string) =>
  primsOf(c, id)
    .flatMap((p) =>
      p.kind === 'line' ? [corners(p.points).map((q) => `${Math.round(q.x)},${Math.round(q.y)}`)] : [],
    )
    .map((pts) => pts.join(' '))
    .sort();
const fillsOf = (c: Client, id: string) =>
  primsOf(c, id).flatMap((p) => (p.kind === 'fill' ? [p.polygon] : []));
const areaOf = (rings: readonly (readonly Vec2[])[]) => polygonsArea(unionRings(rings)) / 1e4;

describe(`${S}: výška z tělesa pod značkou`, () => {
  it.each([
    [400, 180],
    [660, 180],
    [400, 150],
  ])(`${S} / zasunutá židle vyjde s vlastní značkou stejně jako bez ní (%i mm, %i°)`, (under, rotation) => {
    const plain = dining(under, undefined, rotation);
    // Stejné čáry, jako kreslí šablona, uložené jako vlastní značka typu.
    const { shapes } = typeSymbol(must(plain.c.ai.model().itemTypes[plain.typeId]), 'medium');
    const own = dining(under, shapes, rotation);
    expect(drawn(own.c, own.chair)).toEqual(drawn(plain.c, plain.chair));
    expect(drawn(own.c, own.table)).toEqual(drawn(plain.c, plain.table));
    expect(row(own.c, own.chair)).toMatchObject({ state: 'partly', top: 850 });
    expect(row(own.c, own.table).coveredBy).toHaveLength(row(plain.c, plain.table).coveredBy.length);
  });

  it(`${S} / kde značka přesahuje těleso, platí nejbližší díl: bok sedáku zmizí, okolí zad zůstane`, () => {
    // Značka o 30 mm větší než židle na všechny strany; celá židle je pod deskou, záda jsou výš než deska.
    const { c, table, chair } = dining(660, [line(box(-30, -30, 480, 550))]);
    const ys = primsOf(c, chair).flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
    // Záda na y −660 … −600, značka začíná na −690.
    expect(Math.min(...ys)).toBeCloseTo(-690, 0);
    expect(Math.max(...ys)).toBeGreaterThan(-606);
    expect(Math.max(...ys)).toBeLessThan(-594);
    expect(row(c, table).state).toBe('visible');
  });

  it(`${S} / značka jen z otevřených čar zakrývá a je zakrytá jako obal svých bodů`, () => {
    const seat = [line([{ x: 0, y: 0 }, { x: 0, y: 520 }, { x: 450, y: 520 }, { x: 450, y: 0 }], false)]; // prettier-ignore
    const { c, table, chair } = dining(400, seat);
    const ys = primsOf(c, chair).flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
    expect(Math.max(...ys)).toBeCloseTo(-800, 0);
    expect(row(c, table).state).toBe('visible');
  });

  it(`${S} / výplň značky zmizí pod deskou i u židle, která je opěradlem vyšší než stůl`, () => {
    const ring = box(0, 0, 450, 520);
    const { c, chair } = dining(400, [fill(ring), line(ring)]);
    const fills = fillsOf(c, chair);
    expect(Math.max(...fills.flat().map((p) => p.y))).toBeCloseTo(-800, 0);
    expect(areaOf(fills)).toBeCloseTo((450 * 120) / 1e4, 1);
    // Celá pod deskou: z výplně zbude jen opěradlo 450 × 60.
    const under = dining(660, [fill(ring), line(ring)]);
    expect(areaOf(fillsOf(under.c, under.chair))).toBeCloseTo((450 * 60) / 1e4, 1);
  });

  it(`${S} / výplň nižší značky zakryje jen vyšší díl druhé značky, ne celý její obrys`, () => {
    // Stůl s vyplněnou značkou: židle z něj ubere jen pás opěradla.
    const ring = box(0, 0, 450, 520);
    const { c, table } = dining(660, [fill(ring), line(ring)]);
    const typeId = must(c.ai.model().items[table]).typeId;
    c.ai.call('itemType.setSymbol', {
      ...{ typeId, detail: 'medium', width: 1600, depth: 800 },
      shapes: [fill(box(0, 0, 1600, 800))],
    });
    expect(areaOf(fillsOf(c, table))).toBeCloseTo((1600 * 800 - 450 * 60) / 1e4, 1);
  });
});

describe(`${S}: šikmá tělesa a sítě`, () => {
  /** Klín 100 × 100: výška roste od 0 (x = 0) do 100 (x = 100). */
  const wedge = () => {
    const p = (x: number, y: number, z: number) => ({ x, y, z });
    const [a, b, c, d] = [p(0, 0, 0), p(100, 0, 0), p(100, 100, 0), p(0, 100, 0)];
    const [e, f] = [p(100, 0, 100), p(100, 100, 100)];
    return [[a, d, c, b], [a, e, f, d], [b, c, f, e], [a, b, e], [d, f, c]]; // prettier-ignore
  };
  const solid = (more: object) => ({ faces: wedge(), materialId: null, ...more });
  const mesh = () => {
    const faces = wedge();
    const local = facesMesh(faces);
    return solid({ mesh: { local, place: { point: (q: Vec3) => q, dir: (q: Vec3) => q } } });
  };

  it.each([
    ['šikmé těleso', () => solid({})],
    ['síť', mesh],
  ])(`${S} / %s: plocha výš než z je jen vyšší část, i pod vlastní značkou`, (_name, make) => {
    const body = solidParts([make() as never], () => false);
    const areas = [{ outer: box(0, 0, 100, 100), holes: [] }];
    const { covers } = symbolParts(areas, body, FRAME, 0);
    for (const part of [...body, ...covers]) {
      const high = must(part.above)(60);
      expect(polygonsArea(high)).toBeCloseTo(40 * 100, -1);
      expect(Math.min(...high.flatMap((p) => p.outer.map((q) => q.x)))).toBeCloseTo(60, 0);
    }
  });
});

describe(`${S}: předmět bez tělesa`, () => {
  it(`${S} / značka bez tělesa má výšku sedu, jiný předmět svou výšku`, () => {
    const { c, table, chair } = dining(400);
    const m = c.ai.model();
    expect(symbolHeight(m, must(m.items[chair]), 850)).toBe(450);
    expect(symbolHeight(m, must(m.items[table]), 750)).toBe(750);
    const flat = symbolParts([{ outer: box(0, 0, 450, 520), holes: [] }], [], FRAME, 450);
    expect(flat.covers.map((x) => x.top)).toEqual([450]);
  });
});
