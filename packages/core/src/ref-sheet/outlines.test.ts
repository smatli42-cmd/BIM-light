import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { findOutlines, outlineAt } from './outlines.ts';
import { bezierArcs, path, polySegs, seg, sheet, v } from './test-sheet.ts';

/** Vymyšlená deska: rovný úsek, oblouk R 40 (papír), rovný úsek; lamely jako U přiražené k přední hraně. */
function desk(lamely = 6, dup = true) {
  const outline = [
    seg(v(30, 180), v(110, 180)),
    ...bezierArcs(v(110, 220), 40, -90, 0),
    ...polySegs(v(150, 220), v(150, 248), v(30, 248), v(30, 180)),
  ];
  const slats = Array.from({ length: lamely }, (_, i) => {
    const x = 40 + i * 4;
    return polySegs(v(x, 180), v(x, 178), v(x + 1, 178), v(x + 1, 180));
  });
  return cleanSheet(
    sheet(
      [
        path([outline, ...(dup ? [[seg(v(30, 180), v(110, 180))]] : [])], { layer: 'NABYTEK' }),
        path(slats, { layer: 'NABYTEK' }),
        path([[seg(v(60, 217), v(60, 233))], polySegs(v(55, 225), v(65, 225))], { layer: 'NABYTEK' }),
        path([[seg(v(30, 176), v(150, 176))]], { layer: 'KOTY' }),
        path([[seg(v(90, 170), v(90, 255))]], { layer: 'NABYTEK', dash: [4, 1, 1, 1] }),
      ],
      [],
      ['NABYTEK', 'KOTY'],
    ),
  );
}

describe('podkladový list – obrysy (navrh-pdf-podklad PM3)', () => {
  it('navrh-pdf-podklad 5 / PM3 přejímka 1: obrys desky = úsečka, oblouk, úsečky, i přes T-styky lamel', () => {
    const outs = findOutlines(desk(), null);
    const top = outs[0];
    expect(top?.id).toBe(1);
    expect(top?.ring.points.length).toBe(5);
    expect(top?.ring.points[0]).toEqual(
      expect.objectContaining({ x: expect.closeTo(30, 3), y: expect.closeTo(180, 3) }),
    );
    const arcs = top?.ring.bulges.filter((k) => Math.abs(k) > 1e-6) ?? [];
    expect(arcs).toHaveLength(1);
    expect(arcs[0]).toBeCloseTo(Math.tan(Math.PI / 8), 3);
    expect(top?.area).toBeCloseTo(120 * 68 - 40 * 40 + (Math.PI * 1600) / 4, 0);
    // lamely jsou samostatné malé obrysy; kóta, čárkovaná osa a křížek uvnitř obrys nerozdělí
    expect(outs.slice(1).every((o) => Math.abs(o.area - 2) < 0.01)).toBe(true);
    expect(outs).toHaveLength(7);
  });

  it('navrh-pdf-podklad 5 / PM3 přejímka 2: bod uvnitř desky vrátí tentýž obrys, v lamele lamelu', () => {
    const outs = findOutlines(desk(), null);
    expect(outlineAt(outs, v(100, 230))?.id).toBe(1);
    expect(outlineAt(outs, v(140, 190))).toBeNull();
    expect(outlineAt(outs, v(40.5, 179))?.area).toBeCloseTo(2, 2);
  });

  it('navrh-pdf-podklad PM3: obdélník uvnitř jiné skupiny čar je otvor', () => {
    const s = cleanSheet(
      sheet([
        path([polySegs(v(0, 0), v(100, 0), v(100, 50), v(0, 50), v(0, 0))]),
        path([polySegs(v(20, 10), v(40, 10), v(40, 30), v(20, 30), v(20, 10))]),
      ]),
    );
    const [outer, inner] = findOutlines(s, null);
    expect(outer?.holes).toHaveLength(1);
    expect(inner?.area).toBeCloseTo(400, 3);
    expect(outlineAt([outer!, inner!], v(30, 20))?.id).toBe(2);
    expect(outlineAt([outer!], v(30, 20))).toBeNull();
  });
});
