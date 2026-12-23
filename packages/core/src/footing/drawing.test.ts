// Základy ve výkresech (docs/navrh-zaklady.md 3.7, 3.10, etapa Z1): půdorys základů, řez obvodem, 3D a kóty.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { sectionPickAt } from '../section/pick.ts';
import { sourceBox, sourceDrawing } from '../sheet/source.ts';
import { bareHouse } from '../testing/foundation-house.ts';
import { drawView } from '../view/draw-view.ts';
import { wallPlace } from './candidates.ts';
import { foundation } from './foundation.ts';
import { footingsAt } from './pick.ts';

const N = 'navrh-zaklady Z1';

function founded() {
  const h = bareHouse();
  const before = drawView(h.model, h.viewId);
  h.run('foundation.createUnderWalls', { bottom: -1300 });
  const plan = Object.values(h.model.views).find((v) => v.kind === 'foundation');
  if (!plan) throw new Error('Půdorys základů nevznikl');
  const at = (place: string) => {
    const s = foundation(h.model).find((x) => x.wall && wallPlace(h.model, x.wall) === place);
    if (!s) throw new Error(place);
    return s.footing.id;
  };
  return Object.assign(h, { before, plan, at });
}

const role = (p: Primitive) => (p as { source?: { role?: string } }).source?.role;
const lines = (list: readonly Primitive[], r: string) =>
  list.flatMap((p) => (p.kind === 'line' && role(p) === r ? [p] : []));
const corners = (p: { points: readonly { x: number; y: number }[] }) =>
  p.points.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`).sort();

describe(`${N}/6: půdorys základů`, () => {
  it(`${N}/6: vznikne s prvním základem, je mezi pohledy a jde na výkres`, () => {
    const h = founded();
    expect(h.plan).toMatchObject({ name: 'Základy', saved: true, storeyId: h.storeyId });
    expect(Object.values(h.model.views).filter((v) => v.kind === 'foundation')).toHaveLength(1);
    const box = sourceBox(h.model, { kind: 'view', id: h.plan.id });
    expect(box && [box.min.x, box.min.y, box.max.x, box.max.y].map(Math.round)).toEqual([
      -465, -465, 11265, 8365,
    ]);
    expect(sourceDrawing(h.model, { kind: 'view', id: h.plan.id })?.primitives.length).toBeGreaterThan(0);
  });

  it(`${N}/4: v rohu a v T není mezi pasy dělicí čára (sloučený obrys)`, () => {
    const h = founded();
    const list = drawView(h.model, h.plan.id).primitives;
    const edges = [...lines(list, 'obrys základu'), ...lines(list, 'horní hrana základu')].flatMap((p) => {
      const pts = p.closed ? [...p.points, ...p.points.slice(0, 1)] : p.points;
      return pts.slice(1).map((b, i) => [pts[i] as Vec2, b] as const);
    });
    // Dům je pravoúhlý: šikmá čára by byl pokos v rohu.
    const skew = edges.filter(([a, b]) => Math.abs(a.x - b.x) > 1 && Math.abs(a.y - b.y) > 1);
    expect(skew).toEqual([]);
    // Líc obvodového pasu se pod střední stěnou přeruší (T): uprostřed styku žádná svislá čára neleží.
    const mid = foundation(h.model)
      .find((x) => x.footing.id === h.at('střední'))
      ?.bodies.at(-1);
    const ys = mid?.shape[0]?.outer.map((p) => p.y) ?? [];
    const y = (Math.min(...ys) + Math.max(...ys)) / 2;
    const across = edges.filter(([a, b]) => Math.min(a.y, b.y) < y && Math.max(a.y, b.y) > y);
    expect(new Set(across.map(([a]) => Math.round(a.x)))).toEqual(new Set([-465, -315, 11115, 11265]));
  });

  it(`${N}/6: obrys v základové spáře perem 0,70, bednění 0,35, žádná šrafa, stěna ani nábytek`, () => {
    const h = founded();
    const list = drawView(h.model, h.plan.id).primitives;
    expect(new Set(list.map((p) => p.kind))).toEqual(new Set(['line']));
    const ids = new Set(foundation(h.model).map((s) => s.footing.id));
    for (const p of list)
      expect(ids.has((p as { source: { elementId: string } }).source.elementId)).toBe(true);
    const outline = lines(list, 'obrys základu');
    const top = lines(list, 'horní hrana základu');
    expect(new Set(outline.map((p) => p.stroke.pen))).toEqual(new Set([6]));
    expect(new Set(top.map((p) => p.stroke.pen))).toEqual(new Set([4]));
    // Vnější obrys pasů a bednění podle makety (V1).
    const all = (ps: typeof outline) => new Set(ps.flatMap(corners));
    for (const q of ['-465,-465', '11265,-465', '11265,8365', '-465,8365']) expect(all(outline)).toContain(q);
    for (const q of ['-315,-315', '11115,-315', '11115,8215', '-315,8215']) expect(all(top)).toContain(q);
  });

  it(`${N}/6: kóty 600, 10 530, 600 drží na pasech a v půdorysu 1.NP nejsou`, () => {
    const h = founded();
    const ref = (place: string, edge: number) => ({ outline: 'footing', ownerId: h.at(place), edge });
    const measure = (a: object, b: object) => {
      const [id = ''] = h.run('dimension.create', { kind: 'linear', refs: [a, b], viewId: h.plan.id });
      return id;
    };
    // Boky západního a východního pasu: 0 a 1 podle směru stěny, proto se vezmou obě a seřadí.
    const own = [
      measure(ref('západní', 0), ref('západní', 1)),
      measure(ref('východní', 0), ref('východní', 1)),
    ];
    const pairs = [0, 1].flatMap((i) => [0, 1].map((j) => measure(ref('západní', i), ref('východní', j))));
    const texts = drawView(h.model, h.plan.id).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    const flat = texts.map((t) => t.replace(/\s/g, ''));
    expect(own).toHaveLength(2);
    expect(pairs).toHaveLength(4);
    expect(flat.filter((t) => t === '600')).toHaveLength(2);
    expect(flat).toContain('10530');
    expect(flat).toContain('11730');
    expect(drawView(h.model, h.viewId).primitives.filter((p) => p.kind === 'text')).toHaveLength(0);
  });

  it(`${N}: půdorys 1.NP základy nekreslí a projekt bez základů se nezmění`, () => {
    const h = founded();
    const ids = new Set(foundation(h.model).map((s) => s.footing.id));
    const now = drawView(h.model, h.viewId).primitives;
    expect(now.some((p) => ids.has((p as { source?: { elementId?: string } }).source?.elementId ?? ''))).toBe(
      false,
    );
    h.run('foundation.createUnderWalls', { walls: [{ wallId: h.partitions[0] }], slab: false });
    expect(drawView(h.model, h.viewId).primitives).toEqual(now);
  });

  it(`${N}: klik do pasu v půdorysu základů ho vybere, v 1.NP ne`, () => {
    const h = founded();
    const view = (id: string) => h.model.views[id]!;
    expect(footingsAt(h.model, view(h.plan.id), vec(-300, 3000))).toEqual([h.at('západní')]);
    expect(footingsAt(h.model, view(h.viewId), vec(-300, 3000))).toEqual([]);
  });
});

describe(`${N}/7: řez obvodem`, () => {
  function cut() {
    const h = founded();
    const [id = ''] = h.run('section.create', {
      start: vec(-1500, 2000),
      end: vec(3000, 2000),
      styleId: h.style('Projekt'),
      scale: 20,
    });
    const s = h.model.sections[id]!;
    return { h, s, list: drawSection(h.model, id).primitives };
  }
  const box = (p: { polygon: readonly { x: number; y: number }[] }) => {
    const xs = p.polygon.map((q) => q.x);
    const ys = p.polygon.map((q) => q.y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round);
  };

  it(`${N}/7: pas 500 se spárou −1300 a nad ním bednění 500 vysoké po spodek desky, každé šrafou materiálu`, () => {
    const { h, list } = cut();
    const id = h.at('západní');
    const mine = list.flatMap((p) =>
      p.kind !== 'line' &&
      p.kind !== 'text' &&
      (p as { source?: { elementId?: string } }).source?.elementId === id
        ? [{ kind: p.kind, box: box(p) }]
        : [],
    );
    // Čára řezu začíná v x = −1500.
    const strip = mine.filter((p) => p.box[1] === -1300 && p.box[3] === -800);
    const blocks = mine.filter((p) => p.box[1] === -800 && p.box[3] === -300);
    expect(strip.map((p) => [p.box[0], p.box[2]])).toContainEqual([1035, 1635]);
    expect(blocks.map((p) => [p.box[0], p.box[2]])).toContainEqual([1185, 1485]);
    expect(strip.some((p) => p.kind === 'hatch')).toBe(true);
    expect(blocks.some((p) => p.kind === 'hatch')).toBe(true);
  });

  it(`${N}/7: štěrk pod deskou končí u líce bednění, klik do pasu ho vybere`, () => {
    const { h, s, list } = cut();
    const slab = Object.values(h.model.elements).find((e) => e.category === 'slab')!.id;
    const gravel = list.flatMap((p) =>
      p.kind === 'fill' || p.kind === 'hatch'
        ? (p as { source?: { elementId?: string } }).source?.elementId === slab
          ? [box(p)]
          : []
        : [],
    );
    const low = gravel.filter((b) => b[1] === -450 && b[3] === -300);
    expect(low.length).toBeGreaterThan(0);
    expect(Math.min(...low.map((b) => b[0]!))).toBe(1485);
    expect(sectionPickAt(h.model, s, vec(1300, -1000), 5)).toEqual([h.at('západní')]);
  });
});
