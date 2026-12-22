// Značky 2D – doplnění akceptačních příkladů Z1 (docs/navrh-znacky-2d.md kap. 14, příklady 2–5 a 7).
import { describe, expect, it } from 'vitest';
import { drawSection } from '../section/draw.ts';
import { penWidthMm } from '../style/pens.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

const N = 'navrh-znacky-2d / Z1';

function block(f: Fixture, name: string, shape: unknown, category = 'sc-vegetation'): string {
  const [b] = f.run('block.create', { name, purpose: 'symbol', units: 'model', category });
  f.run('draft.create', { blockId: b, shape, pen: 3 });
  return b as string;
}
const tree = (f: Fixture) =>
  block(f, 'Strom – shora', { kind: 'circle', center: { x: 0, y: 0 }, radius: 2000 });
const place = (f: Fixture, params: Record<string, unknown>) =>
  f.run('symbol.place', { at: { x: 0, y: 0 }, ...params })[0] as string;
const of = (d: ReturnType<typeof drawView>, id: string) =>
  d.primitives.filter((p) => p.source.elementId === id);

describe(`${N}: značka v pohledu – pero, fasáda, pata, kóta nad maskou`, () => {
  it(`${N} 2: čára stromu má pero 3 = 0,25 mm na papíře v 1 : 100 i 1 : 200`, () => {
    const f = fixture();
    const s = place(f, { storeyId: f.storeyId, blockId: tree(f) });
    for (const scale of [100, 200]) {
      const [v] = f.run('view.create', { storeyId: f.storeyId, styleId: f.style('Studie') });
      f.run('view.setScale', { viewId: v, scale });
      const strokes = of(drawView(f.model, v as string), s).flatMap((p) => ('stroke' in p ? [p.stroke] : []));
      expect(strokes.length).toBeGreaterThan(0);
      for (const st of strokes) expect(penWidthMm(f.model.display.penTable, st.pen, scale)).toBe(0.25);
    }
  });

  it(`${N} 3: strom z půdorysu 1NP není ve fasádě`, () => {
    const f = fixture();
    f.line({ x: -5000, y: 1000 }, { x: 5000, y: 1000 });
    const s = place(f, { storeyId: f.storeyId, blockId: tree(f) });
    const [fas] = f.run('section.create', {
      start: { x: -6000, y: -5000 },
      end: { x: 6000, y: -5000 },
      kind: 'elevation',
    });
    const d = drawSection(f.model, fas as string);
    expect(d.primitives.length).toBeGreaterThan(0);
    expect(of(d, s)).toEqual([]);
  });

  it(`${N} 4: postava vložená na ±0,000 stojí patou na úrovni ±0 (bod vložení = pata bloku)`, () => {
    const f = fixture();
    const man = block(
      f,
      'Muž – pohled',
      { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 1800 } },
      'sc-staffage',
    );
    const [fas] = f.run('section.create', {
      start: { x: -5000, y: 0 },
      end: { x: 5000, y: 0 },
      kind: 'elevation',
    });
    const s = place(f, { sectionId: fas, blockId: man, at: { x: 1000, y: 0 } });
    const ys = of(drawSection(f.model, fas as string), s).flatMap((p) =>
      p.kind === 'line' ? p.points.map((q) => q.y) : [],
    );
    expect(Math.min(...ys)).toBeCloseTo(0);
    expect(Math.max(...ys)).toBeCloseTo(1800);
  });

  it(`${N} 5: kóta přes značku s maskou se kreslí až po masce (zůstane vidět)`, () => {
    const f = fixture();
    const w = f.line({ x: -3000, y: 0 }, { x: 3000, y: 0 });
    const [dim] = f.run('dimension.create', {
      kind: 'length',
      viewId: f.viewId,
      ref: { wallId: w, face: 'ref' },
      offset: 800,
    });
    const s = place(f, { storeyId: f.storeyId, blockId: tree(f), mask: true });
    const prims = drawView(f.model, f.viewId).primitives;
    const mask = prims.findIndex((p) => p.source.elementId === s && p.kind === 'fill');
    const first = prims.findIndex((p) => p.source.dimensionId === dim);
    expect(mask).toBeGreaterThanOrEqual(0);
    expect(first).toBeGreaterThan(mask);
  });

  it(`fronta Z1-4 – ${N} 7: „proč“ grafiky řekne, že značku skryl styl Projekt`, () => {
    const f = fixture();
    const s = place(f, { storeyId: f.storeyId, blockId: tree(f) });
    const [v] = f.run('view.create', { storeyId: f.storeyId, styleId: f.style('Projekt') });
    const r = f.editor.query('element.graphics', { elementId: s, viewId: v });
    expect(r.ok && (r.data as { effect: { visible: boolean } }).effect.visible).toBe(false);
    expect(r.ok && (r.data as { why: { visible: { source: string } } }).why.visible.source).toContain(
      'skryto stylem Projekt',
    );
  });
});
