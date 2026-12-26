// Zakrývání nábytku v půdorysu podle skutečné výšky (STAV-zakryvani-pudorys, akceptační list).
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { drawView } from '../view/draw-view.ts';
import { coverRow, type CoverRow } from './report.ts';

const S = 'STAV-zakryvani-pudorys';
type Client = ReturnType<typeof start>;
type Line = Extract<Primitive, { kind: 'line' }>;

const place = (c: Client, template: string, x: number, y: number, more: object = {}) =>
  must(c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x, y }, ...more })[0]);
const linesOf = (c: Client, id: string) =>
  drawView(c.ai.model(), c.viewId).primitives.filter(
    (p): p is Line => p.kind === 'line' && p.source.elementId === id,
  );
const row = (c: Client, elementId: string) =>
  c.ai.call<CoverRow>('furniture.planCover', { viewId: c.viewId, elementId });
const styleItem = (c: Client, items: object) => c.ai.call('display.setItems', { viewId: c.viewId, items });
const ys = (ls: readonly Line[]) => ls.flatMap((l) => l.points.map((p) => p.y));

/** Stůl 1600 × 800 (y −800 … 0, deska 750) a židle zády k −y, zasunutá zepředu o `under`. */
function dining(under = 400, detail = 'medium') {
  const c = start();
  c.ai.call('view.setDetail', { viewId: c.viewId, detail });
  const table = place(c, 'table', 0, 0, { params: { width: 1600, depth: 800, height: 750, chairs: 0 } });
  // Natočení 180: čelo k +y, záda (hloubka 60) na y = −1320 + under, předek na −800 + under.
  const chair = place(c, 'chair', 0, -800 - 520 + under, { rotation: 180 });
  return { c, table, chair };
}

describe(`${S} 1: automaticky podle výšky, po dílech`, () => {
  it(`${S} 1 / sedák pod deskou stolu zmizí, opěradlo a část mimo desku zůstane`, () => {
    const { c, table, chair } = dining();
    const lines = linesOf(c, chair);
    expect(lines.length).toBeGreaterThan(0);
    expect(Math.max(...ys(lines))).toBeCloseTo(-800, 0);
    expect(Math.min(...ys(lines))).toBeCloseTo(-920, 0);
    expect(row(c, chair)).toMatchObject({ state: 'partly', coveredBy: [{ id: table, reason: 'height' }] });
    expect(row(c, table).state).toBe('visible');
  });

  it(`${S} 1 / opěradlo vyšší než deska je vidět i nad deskou`, () => {
    // Celá židle pod deskou (y −660 … −140), záda (850) nad deskou (750).
    const { c, chair } = dining(660);
    const seen = ys(linesOf(c, chair));
    expect(Math.min(...seen)).toBeCloseTo(-660, 0);
    expect(Math.max(...seen)).toBeCloseTo(-600, 0);
  });

  it(`${S} 1 / natočená židle se dělí na skutečné hraně desky`, () => {
    const { c, chair } = dining();
    c.ai.call('item.update', { itemId: chair, rotation: 150 });
    // Nad deskou smí zůstat jen opěradlo (60 mm od zad), sedák končí na hraně desky.
    const a = (150 * Math.PI) / 180;
    const fromBack = (p: { x: number; y: number }) => p.x * Math.sin(a) - (p.y + 920) * Math.cos(a);
    const over = linesOf(c, chair).flatMap((l) => l.points.filter((p) => p.y > -799));
    expect(over.length).toBeGreaterThan(0);
    for (const p of over) expect(fromBack(p)).toBeLessThan(61);
    expect(row(c, chair).state).toBe('partly');
  });

  it(`${S} 1 / pořadí vložení nerozhoduje: židle vložená před stolem i po něm vyjde stejně`, () => {
    const { c, chair } = dining();
    const d = start();
    d.ai.call('view.setDetail', { viewId: d.viewId, detail: 'medium' });
    const first = place(d, 'chair', 0, -920, { rotation: 180 });
    place(d, 'table', 0, 0, { params: { width: 1600, depth: 800, height: 750, chairs: 0 } });
    const shape = (ls: Line[]) => ls.map((l) => l.points);
    expect(shape(linesOf(d, first))).toEqual(shape(linesOf(c, chair)));
  });

  it(`${S} hrany / stejná výška a dotyk nic nezakrývá`, () => {
    const c = start();
    const box = { params: { width: 800, depth: 800, height: 750, chairs: 0 } };
    const a = place(c, 'table', 0, 0, box);
    const b = place(c, 'table', 300, 0, box);
    const beside = place(c, 'chair', 1100 + 225 - 400, 0);
    for (const id of [a, b, beside]) expect(row(c, id).state).toBe('visible');
  });

  it(`${S} hrany / příklad kusu na kusu: monitor stolku navrchu zůstane celý, stůl pod ním ztratí hranu`, () => {
    const c = start();
    const low = place(c, 'table', 0, 0, { params: { width: 1600, depth: 800, height: 750, chairs: 0 } });
    const high = place(c, 'nightstand', 800, -200, { elevation: 750 });
    expect(row(c, high).state).toBe('visible');
    expect(row(c, low)).toMatchObject({ state: 'partly', coveredBy: [{ id: high, reason: 'height' }] });
  });
});

/** Dvě spodní skříňky s deskou a dřezem, nad nimi horní skříňka od výšky 1400, vlevo o 100 přes kraj desky. */
function kitchen(detail: 'coarse' | 'medium' | 'fine') {
  const c = start();
  c.ai.call('view.setDetail', { viewId: c.viewId, detail });
  const cab = (x: number, y: number, more: object) =>
    must(
      c.ai.call<string[]>('cabinet.create', {
        ...{ storeyId: c.storeyId, point: { x, y }, angle: 0 },
        ...{ width: 600, height: 860, depth: 560, plinth: 100, doors: 1 },
        ...more,
      })[0],
    );
  const low = [cab(0, 0, {}), cab(600, 0, {})];
  const top = must(c.ai.call<string[]>('worktop.create', { cabinetIds: low })[0]);
  const upper = cab(-100, 240, { depth: 320, height: 700, elevation: 1400, plinth: 0 });
  return { c, low, top, upper };
}

describe(`${S} 1: kuchyňská linka`, () => {
  it(`${S} 1 / skříňky pod deskou zmizí, značka otevírání zůstane`, () => {
    const { c, low } = kitchen('medium');
    const lines = linesOf(c, must(low[0]));
    const marks = lines.filter((l) => l.source.role.startsWith('otevírání'));
    expect(marks).toHaveLength(1);
    // Zůstat smí jen hrany, které leží přesně na obrysu desky.
    const g = c.ai.model();
    const deck = drawView(g, c.viewId).primitives.find((p) => p.source.role === 'obrys desky') as Line;
    const [y0, y1] = [Math.min(...ys([deck])), Math.max(...ys([deck]))];
    for (const l of lines.filter((x) => !marks.includes(x)))
      for (const p of l.points)
        expect(Math.min(Math.abs(p.y - y0), Math.abs(p.y - y1), Math.abs(p.x))).toBeLessThan(1);
  });

  it(`${S} 1 / otvorem v desce je vidět dřez, pod deskou by nebyl`, () => {
    const { c, top } = kitchen('medium');
    const deck = drawView(c.ai.model(), c.viewId).primitives.find(
      (p) => p.source.role === 'obrys desky',
    ) as Line;
    const mid = { x: 600, y: Math.max(...ys([deck])) - 40 };
    const sink = place(c, 'sink', mid.x, mid.y);
    expect(
      c.ai.call<{ id: string; cutouts?: unknown[] }[]>('worktop.list', { worktopId: top })[0]?.cutouts,
    ).toHaveLength(1);
    c.ai.call('furniture.setPlanOrder', { elementIds: [sink], order: 'auto' });
    expect(row(c, sink).percent).toBeLessThan(5);
    expect(linesOf(c, sink).length).toBeGreaterThan(0);
  });
});

describe(`${S} 3: kusy celé nad rovinou řezu`, () => {
  const outline = (c: Client, id: string) => linesOf(c, id).filter((l) => l.source.role === 'obrys skříně');

  it(`${S} 3 / Studie: horní skříňka se kreslí plně a zakryje desku`, () => {
    const { c, top, upper } = kitchen('coarse');
    expect(row(c, upper)).toMatchObject({ state: 'visible', aboveCutPlane: 'cover' });
    expect(row(c, top).coveredBy.map((x) => x.id)).toEqual([upper]);
  });

  it(`${S} 3 / Projekt: horní skříňka čárkovaně, spodek nezakrývá`, () => {
    const { c, top, upper } = kitchen('medium');
    expect(row(c, upper)).toMatchObject({ state: 'visible', aboveCutPlane: 'dashed' });
    expect(outline(c, upper).map((l) => l.stroke.lineType)).toEqual(['dashed-fine']);
    expect(row(c, top).state).toBe('visible');
  });

  it(`${S} 3 / volba nekreslit: horní skříňka zmizí i se značkou otevírání`, () => {
    const { c, top, upper } = kitchen('medium');
    styleItem(c, { 'furniture.above': { options: { mode: 'none' } } });
    expect(linesOf(c, upper)).toEqual([]);
    expect(row(c, upper).state).toBe('notDrawn');
    expect(row(c, top).state).toBe('visible');
  });

  it(`${S} 3 / vysoká skříň, kterou rovina řezu protíná, zakrývá vždy`, () => {
    const c = start();
    const tall = must(
      c.ai.call<string[]>('cabinet.create', {
        ...{ storeyId: c.storeyId, point: { x: 0, y: 0 }, angle: 0 },
        ...{ width: 1200, height: 2100, depth: 600, plinth: 0, doors: 2 },
      })[0],
    );
    const chair = place(c, 'chair', 600, 560);
    for (const mode of ['cover', 'dashed', 'none']) {
      styleItem(c, { 'furniture.above': { options: { mode } } });
      expect(row(c, tall).aboveCutPlane).toBeNull();
      expect(row(c, chair).coveredBy.map((x) => x.id)).toEqual([tall]);
    }
  });

  it(`${S} 3 / ručně navrchu: horní skříňka se i v Projektu kreslí plně a zakrývá`, () => {
    const { c, top, upper } = kitchen('medium');
    c.ai.call('furniture.setPlanOrder', { elementIds: [upper], order: 'top' });
    expect(outline(c, upper).every((l) => l.stroke.lineType !== 'dashed-fine')).toBe(true);
    expect(row(c, top).coveredBy).toMatchObject([{ id: upper, reason: 'order' }]);
  });
});

describe(`${S} 3: kus stojící na jiném patří k němu`, () => {
  it(`${S} 3 / deska barového pultu nad rovinou řezu se kreslí plně a zakryje skříňky i to, co je pod přesahem`, () => {
    const { c, low, top } = kitchen('medium');
    for (const id of low) c.ai.call('cabinet.setCorpus', { cabinetId: id, height: 1080 });
    expect(row(c, top)).toMatchObject({ top: 1118, aboveCutPlane: null });
    expect(row(c, must(low[0])).coveredBy.map((x) => x.id)).toEqual([top]);
  });
});

describe(`${S} 2 a 4: zakrytá část a výjimka u kusu`, () => {
  it(`${S} 2 / zakrytá část jde zapnout jemně čárkovaně`, () => {
    const { c, chair } = dining();
    const before = linesOf(c, chair);
    styleItem(c, { 'furniture.covered': { visible: true } });
    const all = linesOf(c, chair);
    const dashed = all.filter((l) => l.stroke.lineType === 'dashed-fine');
    expect(all.length).toBe(before.length + dashed.length);
    expect(Math.max(...ys(dashed))).toBeCloseTo(-400, 0);
    expect(Math.min(...ys(dashed))).toBeGreaterThan(-801);
  });

  it(`${S} 4 / vždy navrchu, vždy vespod a zpět podle výšky; i pro víc kusů jedním příkazem`, () => {
    const { c, table, chair } = dining();
    c.ai.call('furniture.setPlanOrder', { elementIds: [chair], order: 'top' });
    expect(row(c, chair)).toMatchObject({ state: 'visible', order: 'top' });
    expect(row(c, table).coveredBy).toMatchObject([{ id: chair, reason: 'order' }]);
    c.ai.call('furniture.setPlanOrder', { elementIds: [chair, table], order: 'bottom' });
    expect(row(c, chair).coveredBy).toMatchObject([{ id: table, reason: 'height' }]);
    c.ai.call('furniture.setPlanOrder', { elementIds: [chair, table], order: 'auto' });
    for (const id of [chair, table]) expect(row(c, id)).toMatchObject({ order: 'auto', orderFrom: 'piece' });
    c.ai.call('furniture.setPlanOrder', { elementIds: [chair], order: 'type' });
    expect(c.ai.model().items[chair]).not.toHaveProperty('planOrder');
    c.ai.call('furniture.setPlanOrder', { elementIds: [table], order: 'bottom' });
    expect(row(c, chair).state).toBe('visible');
    expect(row(c, table).state).toBe('partly');
  });
});

describe(`${S} hrany: sklo a vlastní značka`, () => {
  it(`${S} hrany / skleněná deska nezakrývá, styl to umí zapnout`, () => {
    const { c, table, chair } = dining();
    const glass = c.ai
      .call<{ id: string; name: string }[]>('material.list')
      .find((x) => /sklo/i.test(x.name));
    const typeId = must(c.ai.model().items[table]).typeId;
    const roles = Object.keys(must(c.ai.model().itemTypes[typeId]).materials);
    c.ai.call('itemType.update', {
      typeId,
      materials: Object.fromEntries((roles.length ? roles : ['top']).map((r) => [r, must(glass).id])),
    });
    expect(row(c, chair).state).toBe('visible');
    styleItem(c, { 'furniture.glass': { options: { covers: true } } });
    expect(row(c, chair).state).toBe('partly');
  });

  it(`${S} hrany / vlastní značka zakrývá svým obrysem a její výplň je zakrytá`, () => {
    const { c, table, chair } = dining();
    const typeId = must(c.ai.model().items[chair]).typeId;
    const ring = [
      { x: 0, y: 0 },
      { x: 450, y: 0 },
      { x: 450, y: 520 },
      { x: 0, y: 520 },
    ];
    c.ai.call('itemType.setSymbol', {
      ...{ typeId, detail: 'medium', width: 450, depth: 520 },
      shapes: [
        { kind: 'fill', points: ring },
        { kind: 'line', points: ring, closed: true, role: 'outline' },
      ],
    });
    // Značka má výšku tělesa pod sebou: sedák (450) pod deskou (750) zmizí, i když opěradlo sahá do 850.
    expect(row(c, table).state).toBe('visible');
    const fill = drawView(c.ai.model(), c.viewId).primitives.find(
      (p) => p.kind === 'fill' && p.source.elementId === chair,
    ) as Extract<Primitive, { kind: 'fill' }>;
    expect(Math.max(...fill.polygon.map((p) => p.y))).toBeCloseTo(-800, 0);
    expect(row(c, chair).state).toBe('partly');
  });
});

describe(`${S} 1: kulatá deska má kulatý obrys v každé podrobnosti`, () => {
  it(`${S} 1 / Projekt kreslí obrys kulatého stolu kruhem, ne čtvercem kolem něj`, () => {
    const c = start();
    c.ai.call('view.setDetail', { viewId: c.viewId, detail: 'medium' });
    const [id] = c.ai.call<string[]>('cabinet.createTable', {
      ...{ storeyId: c.storeyId, point: { x: -550, y: -550 } },
      ...{ width: 1100, height: 750, shape: 'round', base: 'pedestal' },
    });
    const [l] = linesOf(c, must(id));
    expect(l?.points.length).toBeGreaterThan(20);
    for (const p of l?.points ?? []) expect(Math.hypot(p.x, p.y)).toBeCloseTo(550, 0);
  });
});

describe(`${S} 3: digestoř nakreslená značkou z jednoho druhu čar nezmizí`, () => {
  it(`${S} 3 / Studie digestoř plně a zakryje varnou desku, Projekt čárkovaně a deska pod ní je vidět`, () => {
    const c = start();
    const hob = place(c, 'hob', 0, 0, { elevation: 900, mount: { kind: 'free' } });
    const hood = place(c, 'hood', 0, 0);
    const at = (detail: string) => {
      c.ai.call('view.setDetail', { viewId: c.viewId, detail });
      return new Set(linesOf(c, hood).map((l) => l.stroke.lineType));
    };
    expect(at('coarse')).toEqual(new Set(['solid']));
    expect(linesOf(c, hood)[0]?.source.role).toBe('předmět outline');
    expect(row(c, hob).state).not.toBe('visible');
    expect(at('medium')).toEqual(new Set(['dashed-fine']));
    expect(row(c, hob).state).toBe('visible');
  });
});

describe(`${S} 4: dotaz vyjmenuje všechny kusy, které zakrývají`, () => {
  it(`${S} 4 / nízký kus napůl pod dvěma stoly má v coveredBy oba`, () => {
    const c = start();
    const params = { width: 800, depth: 800, height: 750, chairs: 0 };
    const tables = [-400, 400].map((x) => place(c, 'table', x, 0, { params }));
    const low = place(c, 'nightstand', 0, -100, { params: { width: 600, depth: 600, height: 400 } });
    expect(
      row(c, low)
        .coveredBy.map((x) => x.id)
        .sort(),
    ).toEqual([...tables].sort());
  });

  it(`${S} 4 / vadný kus se přeskočí, dotaz na ostatní kusy funguje dál`, () => {
    const { c, chair } = dining();
    const bad = place(c, 'nightstand', 4000, 0);
    const m = c.ai.model();
    const view = must(m.views[c.viewId]);
    const broken = { ...m, items: { ...m.items, [bad]: { ...must(m.items[bad]), params: null as never } } };
    expect(coverRow(broken, view, chair)?.state).toBe('partly');
    expect(coverRow(broken, view, bad)).toBeNull();
  });
});

describe(`${S} rychlost: paměť podle kusu dává stejný výsledek jako výpočet od začátku`, () => {
  /** Stejný model bez paměti: nové objekty všech částí. */
  const fresh = (c: Client) => JSON.parse(JSON.stringify(c.ai.model())) as Model;
  const same = (c: Client) =>
    expect(drawView(c.ai.model(), c.viewId).primitives).toEqual(drawView(fresh(c), c.viewId).primitives);

  it(`${S} rychlost / posun stolu, změna výšky, pořadí, stylu i materiálu`, () => {
    const { c, table, chair } = dining();
    same(c);
    c.ai.call('item.update', { itemId: table, elevation: 0, point: { x: 100, y: -50 } });
    same(c);
    c.ai.call('item.update', { itemId: table, params: { height: 440 } });
    expect(row(c, chair).state).toBe('visible');
    same(c);
    c.ai.call('item.update', { itemId: table, params: { height: 750 } });
    c.ai.call('furniture.setPlanOrder', { elementIds: [chair], order: 'top' });
    same(c);
    styleItem(c, { 'furniture.covered': { visible: true } });
    same(c);
  });

  it(`${S} rychlost / zvýšení skříňky pod pracovní deskou změní i výšku desky`, () => {
    const { c, low, top } = kitchen('medium');
    const stool = place(c, 'nightstand', 1100, 500, { elevation: 600 });
    same(c);
    const before = row(c, stool);
    for (const id of low) c.ai.call('cabinet.setCorpus', { cabinetId: id, height: 1200 });
    same(c);
    expect(before.state).toBe('visible');
    expect(row(c, stool).coveredBy.map((x) => x.id)).toEqual([top]);
  });
});
