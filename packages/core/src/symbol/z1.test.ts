// Značky 2D – akceptační příklady etapy Z1 (docs/navrh-znacky-2d.md kap. 14): velikost podle druhu,
// vlastník pohledu, maska a pořadí, úprava definice a Rozložit, štafáž ve stylu Projekt, bez výkazu a IFC.
import { describe, expect, it } from 'vitest';
import { ANNOTATION_KINDS } from '../rules/kinds-annot.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { symbolBounds } from './draw.ts';

const N = 'navrh-znacky-2d / Z1';

/** Blok značky s jednou kresbou; vrací id bloku. */
function block(
  f: Fixture,
  name: string,
  units: 'paper' | 'model',
  shape: unknown,
  category?: string,
): string {
  const [b] = f.run('block.create', { name, purpose: 'symbol', units, ...(category && { category }) });
  f.run('draft.create', { blockId: b, shape, pen: 3 });
  return b as string;
}
const north = (f: Fixture) =>
  block(f, 'Sever', 'paper', { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 20 } });
const tree = (f: Fixture) =>
  block(
    f,
    'Strom – shora',
    'model',
    { kind: 'circle', center: { x: 0, y: 0 }, radius: 2000 },
    'sc-vegetation',
  );
const place = (f: Fixture, blockId: string, at = { x: 0, y: 0 }, extra: Record<string, unknown> = {}) =>
  f.run('symbol.place', { storeyId: f.storeyId, blockId, at, ...extra })[0] as string;
const sym = (f: Fixture, id: string) => {
  const s = f.model.symbols[id];
  if (!s) throw new Error(`Značka ${id} chybí`);
  return s;
};
const size = (f: Fixture, id: string, scale: number) => {
  const b = symbolBounds(f.model, sym(f, id), scale);
  return b ? b.max.y - b.min.y : 0;
};
const hits = (d: { primitives: readonly { source: { elementId?: string } }[] }, id: string) =>
  d.primitives.filter((p) => p.source.elementId === id).length;

describe(`${N}: značka v pohledu`, () => {
  it(`${N} 1: výkresová Sever 20 mm má na papíře 20 mm v 1 : 100 i 1 : 50`, () => {
    const f = fixture();
    const s = place(f, north(f));
    expect(size(f, s, 100) / 100).toBeCloseTo(20);
    expect(size(f, s, 50) / 50).toBeCloseTo(20);
  });

  it(`${N} 2: modelový strom ø 4 000 má v 1 : 100 na papíře 40 mm, v 1 : 200 20 mm`, () => {
    const f = fixture();
    const s = place(f, tree(f));
    expect(size(f, s, 100) / 100).toBeCloseTo(40);
    expect(size(f, s, 200) / 200).toBeCloseTo(20);
  });

  it(`${N} 3: strom z půdorysu 1NP není v řezu ani ve 2NP, je v druhém půdorysu 1NP (Studie)`, () => {
    const f = fixture();
    const s = place(f, tree(f));
    const [sec] = f.run('section.create', { start: { x: -5000, y: 0 }, end: { x: 5000, y: 0 } });
    const [st2] = f.run('storey.create', { name: '2NP', elevation: 3000, height: 3000 });
    const studie = f.style('Studie');
    const [v2] = f.run('view.create', { storeyId: f.storeyId, styleId: studie });
    const [v3] = f.run('view.create', { storeyId: st2, styleId: studie });
    expect(hits(drawView(f.model, f.viewId), s)).toBeGreaterThan(0);
    expect(hits(drawView(f.model, v2 as string), s)).toBeGreaterThan(0);
    expect(hits(drawView(f.model, v3 as string), s)).toBe(0);
    expect(hits(drawSection(f.model, sec as string), s)).toBe(0);
  });

  it(`${N} 4: postava ve fasádě je jen ve fasádě; posun ve fasádě nehne nic v půdorysu`, () => {
    const f = fixture();
    const man = block(f, 'Muž – pohled', 'model', { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 1800 } });
    const [fas] = f.run('section.create', {
      start: { x: -5000, y: 0 },
      end: { x: 5000, y: 0 },
      kind: 'elevation',
    });
    const [s] = f.run('symbol.place', { sectionId: fas, blockId: man, at: { x: 1000, y: 0 } });
    expect(hits(drawSection(f.model, fas as string), s as string)).toBeGreaterThan(0);
    const plan = drawView(f.model, f.viewId);
    expect(hits(plan, s as string)).toBe(0);
    f.run('selection.move', { symbolIds: [s], vector: { x: 500, y: 0, z: 0 } });
    expect(sym(f, s as string).at.x).toBe(1500);
    expect(drawView(f.model, f.viewId).primitives.length).toBe(plan.primitives.length);
  });

  it(`${N} 5: maska před stěnou zakryje kresbu stěny – kreslí se po ní, jako bílá plocha`, () => {
    const f = fixture();
    const w = f.line({ x: -3000, y: 0 }, { x: 3000, y: 0 });
    const s = place(f, tree(f), { x: 0, y: 0 }, { mask: true });
    const prims = drawView(f.model, f.viewId).primitives;
    const mask = prims.findIndex((p) => p.source.elementId === s && p.kind === 'fill');
    const lastWall = prims.map((p) => p.source.elementId).lastIndexOf(w);
    expect(mask).toBeGreaterThan(lastWall);
    expect(prims[mask]).toMatchObject({ color: '#ffffff' });
  });

  it(`${N} 6: úprava definice změní všech 12 stromů; Rozložit jeden → 2D kresba, ostatní zůstanou`, () => {
    const f = fixture();
    const b = tree(f);
    const ids = Array.from({ length: 12 }, (_, i) => place(f, b, { x: i * 5000, y: 0 }));
    f.run('draft.create', { blockId: b, shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 3000 } } });
    for (const id of ids) expect(size(f, id, 100)).toBeCloseTo(5000, -1);
    const before = Object.keys(f.model.drafts).length;
    f.run('symbol.explode', { ids: [ids[0]] });
    expect(Object.keys(f.model.symbols)).toHaveLength(11);
    expect(Object.keys(f.model.drafts).length).toBe(before + 2);
  });

  it(`${N} 7: styl Projekt skryje štafáž (skupina Štafáž), Sever zůstane`, () => {
    const f = fixture();
    const t = place(f, tree(f));
    const n = place(f, north(f));
    const [v] = f.run('view.create', { storeyId: f.storeyId, styleId: f.style('Projekt') });
    const d = drawView(f.model, v as string);
    expect(hits(d, t)).toBe(0);
    expect(hits(d, n)).toBeGreaterThan(0);
    expect(sym(f, t).annotationLayerId).toBe(f.layer('Štafáž'));
  });

  it(`${N} 9: značka je anotace – ve výkazu předmětů není a do IFC nejde jako stavební prvek`, () => {
    const f = fixture();
    const b = block(
      f,
      'Ramínko – pohled',
      'model',
      { kind: 'line', a: { x: 0, y: 0 }, b: { x: 400, y: 0 } },
      'sc-accessories',
    );
    const ids = Array.from({ length: 5 }, (_, i) => place(f, b, { x: i * 100, y: 0 }));
    const r = f.editor.query('item.schedule', {});
    const text = JSON.stringify(r.ok ? r.data : r);
    for (const id of ids) expect(text).not.toContain(id);
    expect('symbol' in ANNOTATION_KINDS).toBe(true);
  });
});
