// Schodiště, zábradlí a krov řízené položkami kresby (navrh-nastaveni-zobrazeni, NZ5; akceptační list
// docs/STAV-zobrazeni.md): každá položka jde zapnout i vypnout, značka schodiště ze stylu i místně, velikosti
// značek, zakryté čáry, madlo, řez, značka krovu, „proč“.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { dist } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { DISPLAY_STAIRS_SCENE } from '../samples/scenes-nz5-schodiste-krov.ts';
import { drawSection } from '../section/draw.ts';
import { DRAW_ITEMS } from '../style/items/catalog.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { drawView } from '../view/draw-view.ts';
import { stairFacts } from './draw-view.ts';
import { allStairs } from './geometry.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ5';
const base = buildSample(DISPLAY_STAIRS_SCENE, sequentialIds());

function setup() {
  const ed = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const set = (target: object, items: object) => {
    const r = ed.execute('display.setItems', { ...target, items });
    if (!r.ok) throw new Error(r.error.message);
  };
  const view = (name: string) => Object.values(base.views).find((v) => v.name.startsWith(name))!.id;
  const sections = Object.values(base.sections).filter((s) => s.kind === 'section');
  const [a, outline, steel] = sections.map((s) => s.id) as [string, string, string];
  const style = (name: string) => Object.values(ed.model.display.styles).find((s) => s.name === name)!.id;
  return { ed, set, view, plan: view('1.NP'), a, outline, steel, style };
}

const draw = (m: Model, id: string): readonly Primitive[] =>
  (m.sections[id] ? drawSection(m, id) : drawView(m, id)).primitives;
const role = (m: Model, id: string, r: string) => draw(m, id).filter((p) => p.source.role === r);
const stairs = (m: Model, id: string) => draw(m, id).filter((p) => m.stairs[p.source.elementId ?? '']);
const railings = (m: Model, id: string) => draw(m, id).filter((p) => m.railings[p.source.elementId ?? '']);
/** Největší rozměr čáry (mm modelu). */
const size = (p: Primitive | undefined) => {
  if (p?.kind !== 'line') return 0;
  return Math.max(...p.points.flatMap((q) => p.points.map((r) => dist(q, r))));
};

/** O kolik se čára nejvíc odchýlí od spojnice konců (vybočení zalomení). */
const bend = (p: Primitive | undefined) => {
  if (p?.kind !== 'line') return 0;
  const [a, b] = [p.points[0]!, p.points.at(-1)!];
  const n = dist(a, b);
  return Math.max(
    ...p.points.map((q) => Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) / n),
  );
};

const NZ5 = DRAW_ITEMS.filter((i) => /^(stair|railing)\./.test(i.key) || i.key === 'beam.tag');

describe(`${N}: položky schodiště, zábradlí a krovu`, () => {
  /** Styk s nenosnou vrstvou podlahy v této scéně není (hlídá zlatý snímek domu, řezy D–F ve stylu Nábytek). */
  const NO_FLOOR = ['stair.core', 'railing.core'];
  /** Zábradlí scény je z jednoho materiálu. */
  const ONE_MATERIAL = ['railing.layers'];
  const rest = NZ5.filter((i) => ![...NO_FLOOR, ...ONE_MATERIAL].includes(i.key));

  it.each(rest.map((i) => [i.key, i] as const))(`${N}: %s jde v pohledu zapnout i vypnout`, (key, item) => {
    const changed = item.views
      .filter((v) => v !== 'elevation')
      .some((kind) => {
        const { ed, set, plan, view, a, steel } = setup();
        // Sloupek nad rovinou řezu: spodek zvednutý nad ni.
        if (key === 'stair.supportAbove') {
          const stairId = allStairs(ed.model).find((s) => s.supports.length)!.id;
          const r = ed.execute('stair.updateSupport', { stairId, index: 0, bottomOffset: -1200 });
          expect(r).toMatchObject({ ok: true });
        }
        const targets = kind === 'plan' ? [plan, view('2.NP')] : [a, steel];
        return targets.some((viewId) => {
          set({ viewId }, { [key]: { visible: false } });
          const off = JSON.stringify(draw(ed.model, viewId));
          set({ viewId }, { [key]: { visible: true } });
          return JSON.stringify(draw(ed.model, viewId)) !== off;
        });
      });
    expect(changed).toBe(true);
  });

  it(`${N}: všechny položky skryté = v půdorysu ani v řezu ze schodiště a zábradlí nic nezbude`, () => {
    const { ed, set, plan, a } = setup();
    const off = Object.fromEntries(NZ5.map((i) => [i.key, { visible: false }]));
    for (const viewId of [plan, a]) {
      set({ viewId }, off);
      expect(stairs(ed.model, viewId).map((p) => p.source.role)).toEqual([]);
      expect(railings(ed.model, viewId).map((p) => p.source.role)).toEqual([]);
    }
  });
});

describe(`${N}: značka schodiště`, () => {
  it(`${N}: kroužek, šipka a zalomení mají velikost v mm papíru, 0 = bez značky`, () => {
    const { ed, set, plan } = setup();
    const circle = () => size(role(ed.model, plan, 'kroužek výstupní čáry')[0]);
    const arrow = () => size(role(ed.model, plan, 'šipka výstupní čáry')[0]);
    const zigzag = () => bend(role(ed.model, plan, 'čára řezu')[0]);
    const before = { circle: circle(), arrow: arrow(), zigzag: zigzag() };
    const scale = ed.model.views[plan]!.scale;
    expect(before.circle).toBeCloseTo(2 * scale, 0);
    set({ viewId: plan }, { 'stair.walkLine': { options: { circle: 4, arrow: 6 } } });
    expect(circle()).toBeCloseTo(4 * scale, 0);
    expect(arrow()).toBeCloseTo(2 * before.arrow, 0);
    set({ viewId: plan }, { 'stair.breakLine': { options: { size: 2 } } });
    expect(before.zigzag).toBeGreaterThan(0);
    expect(zigzag()).toBeCloseTo((2 / 1.5) * before.zigzag, 0);
    set({ viewId: plan }, { 'stair.walkLine': { options: { circle: 0, arrow: 0 } } });
    expect(role(ed.model, plan, 'kroužek výstupní čáry')).toHaveLength(0);
    expect(role(ed.model, plan, 'šipka výstupní čáry')).toHaveLength(0);
    expect(role(ed.model, plan, 'výstupní čára').length).toBeGreaterThan(0);
  });

  it(`${N}: styl mění značku ve svých pohledech, místní úprava jen v jednom a má přednost`, () => {
    const { ed, set, view, plan, style } = setup();
    const own = view('Bez zakrytých čar');
    const numbers = (id: string) => role(ed.model, id, 'číslo stupně').length;
    const ends = numbers(plan);
    set({ styleId: style('Projekt') }, { 'stair.numbers': { options: { which: 'all' } } });
    expect(numbers(plan)).toBeGreaterThan(ends);
    expect(numbers(own)).toBe(numbers(plan));
    set({ viewId: own }, { 'stair.numbers': { options: { which: 'ends' } } });
    expect(numbers(own)).toBe(ends);
    expect(numbers(plan)).toBeGreaterThan(ends);
  });

  it(`${N}: skrytý zlom se nekreslí ani u typu s vlastním tvarem; tvar typu má jinak přednost`, () => {
    const { ed, set, plan } = setup();
    const typeId = allStairs(ed.model)[0]!.typeId;
    const id = allStairs(ed.model)[0]!.id;
    const cut = () => role(ed.model, plan, 'čára řezu').filter((p) => p.source.elementId === id).length;
    expect(cut()).toBe(1);
    const r = ed.execute('stairType.update', { typeId, plan: { cutLine: 'double' } });
    expect(r.ok).toBe(true);
    expect(cut()).toBe(2);
    set({ viewId: plan }, { 'stair.breakLine': { visible: false } });
    expect(cut()).toBe(0);
  });

  it(`${N}: schodiště skryté v podlaží nad se nekreslí ani se zábradlím, v podlaží nástupu zůstane`, () => {
    const { ed, set, view, plan } = setup();
    const upper = view('2.NP');
    expect(stairs(ed.model, upper).length).toBeGreaterThan(0);
    expect(railings(ed.model, upper).length).toBeGreaterThan(0);
    const own = stairs(ed.model, plan).length;
    set({ viewId: upper }, { 'stair.upper': { visible: false } });
    expect(stairs(ed.model, upper)).toHaveLength(0);
    expect(railings(ed.model, upper)).toHaveLength(0);
    set({ viewId: plan }, { 'stair.upper': { visible: false } });
    expect(stairs(ed.model, plan)).toHaveLength(own);
  });
});

describe(`${N}: zakryté čáry, madlo a řez`, () => {
  const hidden = (m: Model, id: string) =>
    [...stairs(m, id)].filter((p) => p.kind === 'line' && p.stroke.lineType.startsWith('dashed')).length;

  it(`${N}: zakryté čáry jdou zapnout i v hrubé podrobnosti a vypnout v jemné`, () => {
    const { ed, set, plan, style } = setup();
    const shown = (visible: boolean | null) => {
      set({ viewId: plan }, { 'stair.hidden': visible === null ? null : { visible } });
      return hidden(ed.model, plan);
    };
    const detail = (d: string) => ed.execute('view.setDetail', { viewId: plan, detail: d });
    ed.execute('view.setStyle', { viewId: plan, styleId: style('Studie') });
    detail('coarse');
    expect(shown(null)).toBe(shown(false));
    expect(shown(true)).toBeGreaterThan(shown(false));
    detail('fine');
    expect(shown(null)).toBeGreaterThan(shown(false));
  });

  it(`${N}: madlo osou nebo dvěma čarami bez změny podrobnosti`, () => {
    const { ed, set, plan } = setup();
    const lines = () => railings(ed.model, plan).filter((p) => p.kind === 'line').length;
    const axis = lines();
    const form = { options: { form: 'edges' } };
    set({ viewId: plan }, { 'railing.lines': form, 'railing.above': form });
    expect(lines()).toBeGreaterThan(axis);
  });

  it(`${N}: řez jen s obrysem – bez hranic dílů a šraf, druhý řez je má`, () => {
    const { ed, a, outline } = setup();
    const roles = (id: string) => new Set(stairs(ed.model, id).map((p) => p.source.role));
    const hatches = (id: string) =>
      stairs(ed.model, id).filter((p) => p.kind === 'hatch' || p.kind === 'fill').length;
    expect(roles(a)).toContain('hranice vrstvy');
    expect(hatches(a)).toBeGreaterThan(0);
    expect(roles(outline)).not.toContain('hranice vrstvy');
    expect(roles(outline)).toContain('obrys');
    expect(hatches(outline)).toBe(0);
  });

  it(`${N}: značka krovu je zapnutá místně ve 2.NP a pero jde změnit položkou`, () => {
    const { ed, set, view } = setup();
    const upper = view('2.NP');
    const rings = () =>
      role(ed.model, upper, 'značka prvku krovu').flatMap((p) => (p.kind === 'line' ? [p.stroke] : []));
    expect(rings().length).toBeGreaterThan(0);
    set({ viewId: upper }, { 'beam.tag': { pen: 5, color: '#cc0000' } });
    expect(new Set(rings().map((s) => `${s.pen} ${s.color}`))).toEqual(new Set(['5 #cc0000']));
  });
});

describe(`${N}: nálezy kontroly rozdílu`, () => {
  it(`${N}: šrafa proříznutého sloupku jde zapnout v hrubé podrobnosti i ve Studii bez šraf`, () => {
    const { ed, set, plan, style } = setup();
    const hatches = () => stairs(ed.model, plan).filter((p) => p.kind === 'hatch').length;
    for (const name of ['Projekt', 'Studie']) {
      ed.execute('view.setStyle', { viewId: plan, styleId: style(name) });
      ed.execute('view.setDetail', { viewId: plan, detail: 'coarse' });
      set({ viewId: plan }, { 'stair.supportHatch': null });
      expect(hatches(), name).toBe(0);
      set({ viewId: plan }, { 'stair.supportHatch': { visible: true } });
      expect(hatches(), name).toBeGreaterThan(0);
    }
  });

  it(`${N}: schodiště skryté přepisem prvku v pohledu nechá v podlaží nad viditelné zábradlí`, () => {
    const { ed, view } = setup();
    const upper = view('2.NP');
    const before = railings(ed.model, upper).length;
    const v = ed.model.views[upper]!;
    const hidden = Object.fromEntries(allStairs(ed.model).map((s) => [s.id, { visible: false } as const]));
    const m = { ...ed.model, views: { ...ed.model.views, [upper]: { ...v, elementOverrides: hidden } } };
    expect(stairs(m, upper)).toHaveLength(0);
    expect(railings(m, upper)).toHaveLength(before);
  });
});

it(`${N}: „proč“ – tovární hodnota, styl i místní úprava pohledu`, () => {
  const { ed, set, plan, style } = setup();
  const why = () => {
    const s = allStairs(ed.model)[0]!;
    const g = resolveGraphics(ed.model.display, ed.model.views[plan]!, stairFacts(ed.model, s));
    const st = g.itemState('stair.breakLine');
    return { value: st.options.shape, why: st.why.options.shape! };
  };
  const factory = why();
  expect(factory.value).toBe('zigzag');
  set({ styleId: style('Projekt') }, { 'stair.breakLine': { options: { shape: 'single' } } });
  const inStyle = why();
  expect(inStyle).toMatchObject({ value: 'single' });
  expect(inStyle.why.source).toContain('Projekt');
  set({ viewId: plan }, { 'stair.breakLine': { options: { shape: 'double' } } });
  const local = why();
  expect(local.value).toBe('double');
  expect(local.why.level).toBeGreaterThan(inStyle.why.level);
  expect(inStyle.why.level).toBeGreaterThanOrEqual(factory.why.level);
});
