import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { ELECTRO_STYLE } from '../electro/display.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { POVRCHOVE_SRAFY_SCENE } from '../samples/scenes-povrchove-srafy.ts';
import { drawView } from './draw-view.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
const sample = buildSample(POVRCHOVE_SRAFY_SCENE, sequentialIds());
/** Ukázka bez ručního natočení terasy (P5) – automatické ukotvení podle nejdelší hrany. */
const model: Model = {
  ...sample,
  elements: Object.fromEntries(
    Object.entries(sample.elements).map(([id, e]) => {
      if (e.category !== 'slab') return [id, e];
      const { surfaces: _manual, ...auto } = e;
      return [id, auto];
    }),
  ),
};
const idOf = (m: Model, category: string) =>
  Object.values(m.elements).find((e) => e.category === category)?.id;
const viewNamed = (m: Model, name: string) => Object.values(m.views).find((v) => v.name === name);
const patterns = (m: Model, viewId: string, elementId?: string) =>
  drawView(m, viewId).primitives.filter(
    (p): p is Line =>
      p.kind === 'line' && p.source.role === 'povrchová šrafa' && p.source.elementId === elementId,
  );
const plan = () => Object.values(model.views)[0]?.id ?? '';
const roofPlan = () => viewNamed(model, 'Střecha shora')?.id ?? '';
const ys = (lines: readonly Line[]) =>
  [...new Set(lines.map((l) => Math.round((l.points[0]?.y ?? 0) * 10) / 10))].sort((a, b) => a - b);
const horizontal = (lines: readonly Line[]) =>
  lines.filter((l) => Math.abs((l.points[0]?.y ?? 0) - (l.points[1]?.y ?? 1)) < 1e-6);

describe('navrh-povrchove-srafy 5 a 6.1 (P3): povrchové šrafy v půdorysu', () => {
  it('terasa bez místnosti: prkna 145 + spára 7 podél nejdelší hrany desky, kreslí se jen v půdorysu', () => {
    const lines = patterns(model, plan(), idOf(model, 'slab'));
    expect(lines.length).toBeGreaterThan(0);
    const rows = ys(horizontal(lines));
    // Spára je osa mezi prkny jako u spárořezu – řady prken jsou po 145 + 7 = 152 mm.
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.slice(1, -1).every((y, i) => i === 0 || Math.abs(y - (rows[i] as number) - 152) < 0.2)).toBe(
      true,
    );
  });

  it('střecha nad rovinou řezu se v půdorysu 1.NP nešrafuje; v pohledu „Střecha shora“ ano, zhuštěná podle sklonu', () => {
    const roof = idOf(model, 'roof');
    expect(patterns(model, plan(), roof)).toEqual([]);
    const rows = ys(horizontal(patterns(model, roofPlan(), roof)));
    expect(rows.length).toBeGreaterThan(5);
    const step = 330 * Math.cos((35 * Math.PI) / 180);
    expect(rows.some((y, i) => i > 0 && Math.abs(y - (rows[i - 1] as number) - step) < 0.2)).toBe(true);
  });

  it('terasu pod přesahem střechy v pohledu shora zakryje střecha (méně čar než v 1.NP)', () => {
    const slab = idOf(model, 'slab');
    expect(patterns(model, roofPlan(), slab).length).toBeLessThan(patterns(model, plan(), slab).length);
  });

  it('6.2 (P5): ukázka má prkna terasy ručně natočená o 90° – svislé řady po 152 mm, kolmo k domu', () => {
    const lines = patterns(sample, plan(), idOf(sample, 'slab'));
    const vertical = lines.filter((l) => Math.abs((l.points[0]?.x ?? 0) - (l.points[1]?.x ?? 1)) < 1e-6);
    const xs = [...new Set(vertical.map((l) => Math.round((l.points[0]?.x ?? 0) * 10) / 10))].sort(
      (a, b) => a - b,
    );
    expect(xs.length).toBeGreaterThan(30);
    expect(xs.slice(2).some((x, i) => Math.abs(x - (xs[i + 1] as number) - 152) < 0.2)).toBe(true);
  });

  it('Rozhodl Code 10: Elektro má položku desky vypnutou; skrytá položka ve stylu pohledu nekreslí nic', () => {
    expect(ELECTRO_STYLE.items?.['slab.surfacePattern']?.visible).toBe(false);
    const view = model.views[plan()];
    const style = view && model.display.styles[view.styleId];
    if (!view || !style) throw new Error('chybí pohled');
    const off = {
      ...model,
      display: {
        ...model.display,
        styles: {
          ...model.display.styles,
          [style.id]: { ...style, items: { 'slab.surfacePattern': { visible: false } } },
        },
      },
    };
    expect(patterns(off, plan(), idOf(model, 'slab'))).toEqual([]);
  });
});
