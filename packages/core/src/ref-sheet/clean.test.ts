import { describe, expect, it } from 'vitest';
import { segOf } from '../geometry/bulge-path.ts';
import { bezierToArc } from './arcs.ts';
import { cleanSheet } from './clean.ts';
import { bezierArc, bezierArcs, path, polySegs, seg, sheet, text, v } from './test-sheet.ts';
import type { RefItem } from './types.ts';

const byKind = (items: readonly RefItem[], kind: RefItem['kind']) => items.filter((i) => i.kind === kind);

describe('podkladový list – čištění', () => {
  it('navrh-pdf-podklad 1.5: Bézierova křivka oblouku → oblouk se středem a poloměrem; esíčko ne', () => {
    const fit = bezierToArc(bezierArc(v(100, 100), 40, 0, 90), 0.05);
    expect(fit?.r).toBeCloseTo(40, 2);
    expect(fit?.c.x).toBeCloseTo(100, 2);
    expect(fit?.sweep).toBeCloseTo(Math.PI / 2, 3);
    expect(bezierToArc({ a: v(0, 0), c1: v(10, 10), c2: v(20, -10), b: v(30, 0) }, 0.05)).toBeNull();
  });

  it('navrh-pdf-podklad 4.3 krok 1: hrana kreslená dvakrát (i opačně) zůstane jednou', () => {
    const s = cleanSheet(sheet([path([[seg(v(0, 0), v(50, 0))]]), path([[seg(v(50, 0), v(0, 0))]])]));
    expect(s.report.duplicates).toBe(1);
    expect(byKind(s.items, 'line')).toHaveLength(1);
  });

  it('navrh-pdf-podklad 4.3 krok 2: souosé navazující úseky → jedna úsečka; jiná barva se nesloučí', () => {
    const s = cleanSheet(
      sheet([
        path([[seg(v(0, 10), v(20, 10))], [seg(v(20, 10), v(35, 10))], [seg(v(30, 10), v(60, 10))]]),
        path([[seg(v(60, 10), v(80, 10))]], { color: '#ff0000' }),
      ]),
    );
    expect(s.report.merged).toBe(2);
    const black = s.items.filter((i) => i.color === '#000000');
    expect(black).toHaveLength(1);
    expect(black[0]).toMatchObject({ kind: 'line', a: { x: 0 }, b: { x: 60 } });
  });

  it('navrh-pdf-podklad 4.3 krok 2: navazující úsečky a oblouk → jedna lomená čára; přes T-styk ne', () => {
    const outline = [
      ...polySegs(v(0, 0), v(0, 20), v(30, 20)),
      ...bezierArcs(v(30, 0), 20, 90, 0),
      seg(v(50, 0), v(0, 0)),
    ];
    const s = cleanSheet(sheet([path([outline])]));
    const poly = byKind(s.items, 'polyline');
    expect(poly).toHaveLength(1);
    expect(poly[0]).toMatchObject({ closed: true });
    const t = cleanSheet(sheet([path([polySegs(v(0, 0), v(10, 0), v(10, 10)), [seg(v(10, 0), v(20, 0))]])]));
    expect(byKind(t.items, 'polyline')).toHaveLength(0);
  });

  it('navrh-pdf-podklad 4.3 krok 3: oblouk ze dvou křivek → jeden oblouk; kružnice ze 4 křivek → kružnice', () => {
    const s = cleanSheet(
      sheet([path([bezierArcs(v(100, 100), 40, 0, 120)]), path([bezierArcs(v(200, 100), 10, 0, 360)])]),
    );
    const arc = byKind(s.items, 'arc');
    expect(arc).toHaveLength(1);
    expect(arc[0]).toMatchObject({ r: expect.closeTo(40, 2), sweep: expect.closeTo(120, 1) });
    const circle = byKind(s.items, 'circle');
    expect(circle).toHaveLength(1);
    expect(circle[0]).toMatchObject({ r: expect.closeTo(10, 2), c: { x: expect.closeTo(200, 2) } });
    expect(s.report.circles).toBe(1);
  });

  it('navrh-pdf-podklad 1.5: řada krátkých úseček na kružnici → oblouk v lomené čáře', () => {
    const pts = Array.from({ length: 13 }, (_, i) => {
      const a = (i * 7.5 * Math.PI) / 180;
      return v(40 * Math.cos(a), 40 * Math.sin(a));
    });
    const s = cleanSheet(sheet([path([polySegs(v(60, 0), ...pts)])]));
    expect(s.report.arcsFromLines).toBe(1);
    const poly = byKind(s.items, 'polyline')[0];
    if (poly?.kind !== 'polyline') throw new Error('čekám lomenou čáru');
    const arc = segOf(poly.points[1] as never, poly.points[2] as never, poly.bulges[1] as number).arc;
    expect(arc?.radius).toBeCloseTo(40, 1);
  });

  it('navrh-pdf-podklad 4.3 krok 4: rozsekaná čárkovaná čára → jedna čárkovaná; řada lamel ne', () => {
    const dashes = Array.from({ length: 8 }, (_, i) => [seg(v(i * 4, 50), v(i * 4 + 3, 50))]);
    const slats = Array.from({ length: 5 }, (_, i) =>
      polySegs(v(i * 4, 0), v(i * 4 + 3, 0), v(i * 4 + 3, 10), v(i * 4, 10), v(i * 4, 0)),
    );
    const s = cleanSheet(sheet([path(dashes), path(slats)]));
    expect(s.report.dashed).toBe(1);
    expect(s.report.dashPieces).toBe(8);
    const dashed = s.items.filter((i) => i.dash);
    expect(dashed).toHaveLength(1);
    expect(dashed[0]).toMatchObject({ a: { x: 0, y: 50 }, b: { x: 31, y: 50 }, dash: [3, 1] });
  });

  it('navrh-pdf-podklad 4.3: každý krok jde vypnout', () => {
    const s = cleanSheet(sheet([path([[seg(v(0, 0), v(50, 0))]]), path([[seg(v(0, 0), v(50, 0))]])]), {
      duplicates: false,
      merge: false,
      join: false,
    });
    expect(byKind(s.items, 'line')).toHaveLength(2);
    const c = cleanSheet(sheet([path([bezierArcs(v(0, 0), 10, 0, 360)])]), { arcs: false });
    expect(byKind(c.items, 'curve')).toHaveLength(4);
  });

  it('navrh-pdf-podklad Rozhodl Code 7: bez hladin ze zdroje je hladinou barva; výplň a text zůstanou', () => {
    const raw = {
      ...sheet(
        [
          path([[seg(v(0, 0), v(5, 0))]], { color: '#0000ff', layer: '' }),
          path([polySegs(v(0, 0), v(1, 1), v(2, 0))], { paint: 'fill' }),
        ],
        [text('A', v(0, 0))],
      ),
      layers: [],
    };
    const s = cleanSheet(raw);
    expect(s.sourceLayers).toBe(false);
    expect(s.layers.map((l) => l.name)).toEqual(['barva #0000ff', 'barva #000000']);
    expect(byKind(s.items, 'fill')).toHaveLength(1);
    expect(byKind(s.items, 'text')[0]).toMatchObject({ str: 'A', layer: 'barva #000000' });
  });
});
