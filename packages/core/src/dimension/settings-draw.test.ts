import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { dist } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { drawSectionDims } from '../section-dim/draw-all.ts';
import { DIMENSION_FORM_ITEMS, dimensionFormPatches, type DimensionForm } from './form.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
type Text = Extract<Primitive, { kind: 'text' }>;

/** Kóta 4000 mm mezi vnitřními líci místnosti v Projektu. */
function setup() {
  const f = fixture();
  const [left, , right] = room(f);
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
  const [d] = f.run('dimension.create', {
    kind: 'linear',
    refs: [
      { wallId: left, face: 'ref' },
      { wallId: right, face: 'ref' },
    ],
    viewId: f.viewId,
    offset: 2500,
  });
  const set = (settings: Partial<DimensionForm>) =>
    f.run('display.setItems', { styleId: f.style('Projekt'), items: dimensionFormPatches(settings) });
  const reset = () =>
    f.run('display.resetItems', { styleId: f.style('Projekt'), keys: DIMENSION_FORM_ITEMS });
  const prims = () => drawView(f.model, f.viewId).primitives.filter((p) => p.source.dimensionId === d);
  const role = <T extends Primitive>(r: string) => prims().filter((p) => p.source.role === r) as T[];
  return { f, set, reset, role };
}

describe('STAV-koty-nastaveni / generátor kót čte nastavení stylu', () => {
  it('STAV-koty-nastaveni 1: výchozí šikmá čárka, šipka = plná výplň, otevřená šipka = lomená čára, tečka', () => {
    const t = setup();
    expect(t.role<Line>('značka kóty').map((p) => p.points.length)).toEqual([2, 2]);
    t.set({ marker: 'arrow' });
    expect(t.role('značka kóty').filter((p) => p.kind === 'fill')).toHaveLength(2);
    t.set({ marker: 'open-arrow' });
    expect(t.role<Line>('značka kóty').map((p) => p.points.length)).toEqual([3, 3]);
    t.set({ marker: 'dot' });
    expect(t.role('značka kóty').filter((p) => p.kind === 'fill')).toHaveLength(2);
  });

  it('STAV-koty-nastaveni 1–2: šipky míří ven z kóty (hrot na odkazové čáře)', () => {
    const t = setup();
    t.set({ marker: 'open-arrow' });
    const [line] = t.role<Line>('kótovací čára');
    const mid = {
      x: (line!.points[0]!.x + line!.points[1]!.x) / 2,
      y: (line!.points[0]!.y + line!.points[1]!.y) / 2,
    };
    for (const a of t.role<Line>('značka kóty')) {
      const [w, tip] = [a.points[0]!, a.points[1]!];
      expect(dist(tip, mid)).toBeGreaterThan(dist(w, mid));
    }
  });

  it('STAV-koty-nastaveni 3–5: pera čar a zakončení ze stylu, null = pero kót z grafiky', () => {
    const t = setup();
    const pen = (r: string) => t.role<Line>(r)[0]?.stroke.pen;
    const base = pen('kótovací čára');
    t.set({ linePen: 2, markerPen: 4, extensionPen: 1 });
    expect([pen('kótovací čára'), pen('značka kóty'), pen('odkazová čára')]).toEqual([2, 4, 1]);
    t.set({ linePen: null, markerPen: null, extensionPen: null });
    expect(pen('značka kóty')).toBe(base);
  });

  it('STAV-koty-nastaveni 6, 7, 13–15: výška a tučnost čísla, jednotky m se 2 místy', () => {
    const t = setup();
    t.set({ textHeight: 3.5, textBold: true, unit: 'm', decimals: 2, trailingZeros: true });
    const [num] = t.role<Text>('číslo kóty');
    expect(num?.heightMm).toBe(3.5);
    expect(num?.bold).toBe(true);
    expect(num?.text).toBe('4,00');
  });

  it('STAV-koty-nastaveni 11: přesah kótovací čáry za odkazovou (2 mm na papíře na každé straně)', () => {
    const t = setup();
    const len = () => {
      const [l] = t.role<Line>('kótovací čára');
      return dist(l!.points[0]!, l!.points.at(-1)!);
    };
    expect(len()).toBeCloseTo(4000);
    t.set({ lineExtension: 2 });
    expect(len()).toBeCloseTo(4000 + 2 * 2 * t.f.model.views[t.f.viewId]!.scale);
  });

  it('STAV-koty-nastaveni 12: pevná délka odkazové čáry 5 mm na papíře', () => {
    const t = setup();
    t.set({ extensionLength: 5, extensionOvershoot: 0 });
    const ext = t.role<Line>('odkazová čára');
    expect(ext.length).toBeGreaterThan(0);
    for (const e of ext)
      expect(dist(e.points[0]!, e.points[1]!)).toBeCloseTo(5 * t.f.model.views[t.f.viewId]!.scale);
  });

  it('STAV-koty-nastaveni, Rozhodl Code 5: reset vrátí výchozí podle ČSN', () => {
    const t = setup();
    t.set({ marker: 'arrow', textHeight: 5 });
    t.reset();
    expect(t.role<Text>('číslo kóty')[0]?.heightMm).toBe(2.5);
    expect(t.role('značka kóty').every((p) => p.kind === 'line')).toBe(true);
  });

  it('STAV-koty-nastaveni, Rozhodl Code 3: kóty v řezu podle stylu řezu (zakončení, výška čísla)', () => {
    const f = fixture();
    const wall = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const [sec] = f.run('section.create', {
      start: { x: 3000, y: -3000 },
      end: { x: 3000, y: 3000 },
      styleId: f.style('Projekt'),
    });
    f.run('display.setItems', {
      styleId: f.style('Projekt'),
      items: dimensionFormPatches({ marker: 'arrow', textHeight: 3 }),
    });
    const [sd] = f.run('sectionDim.create', {
      sectionId: sec,
      a: { kind: 'storey', storeyId: f.storeyId },
      b: { kind: 'edge', elementId: wall, edge: 'top' },
      offset: -500,
    });
    const s = f.model.sections[sec as string]!;
    const prims = drawSectionDims(f.model, s).filter((p) => p.source.dimensionId === sd);
    expect(prims.filter((p) => p.kind === 'fill')).toHaveLength(2);
    expect(prims.find((p): p is Text => p.kind === 'text')?.heightMm).toBe(3);
  });
});
