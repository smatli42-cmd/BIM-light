// fronta-nalezu-2 PM5-5, PM5-6: výchozí hladiny obrysů (má-li oblast hladinu nábytku, jen ta – židle
// a zařízení na jiných hladinách desku nerozbijí) a skryté čárkované díly na přání (hidden: true).
// Vymyšlený list, žádná data z reálných výkresů.
import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { outlineLayers } from './outline-layers.ts';
import { findOutlines } from './outlines.ts';
import { path, polySegs, sheet, v } from './test-sheet.ts';

const box = (x0: number, y0: number, x1: number, y1: number) =>
  polySegs(v(x0, y0), v(x1, y0), v(x1, y1), v(x0, y1), v(x0, y0));

function plan() {
  return cleanSheet(
    sheet(
      [
        path([box(50, 50, 250, 130)], { layer: 'NABYTEK' }),
        path([box(90, 120, 110, 145), box(150, 120, 170, 145), box(210, 40, 230, 60)], { layer: 'ZARIZENI' }),
        path([box(60, 60, 120, 120)], { layer: 'NABYTEK', dash: [3, 1] }),
      ],
      [],
      ['NABYTEK', 'ZARIZENI'],
    ),
  );
}
const P = 'fronta-nalezu-2';

describe(`${P} PM5-5 / PM5-6: pdf_outlines – výchozí hladiny a skryté díly`, () => {
  it(`${P} PM5-5: hladina nábytku v oblasti → výchozí obrysy jen z ní, deska celá jako obrys 1`, () => {
    const s = plan();
    const outs = findOutlines(s, null);
    expect(outs).toHaveLength(1);
    expect(outs[0]?.ring.points).toHaveLength(4);
    expect(outs[0]?.area).toBeCloseTo(200 * 80, 0);
    expect(outlineLayers(s, null)).toEqual({ used: ['NABYTEK'], others: ['ZARIZENI'] });
  });

  it(`${P} PM5-5: zadané hladiny platí jako dřív (i hladina zařízení)`, () => {
    const s = plan();
    expect(findOutlines(s, null, { layers: ['ZARIZENI'] })).toHaveLength(3);
    expect(outlineLayers(s, null, ['ZARIZENI'])).toEqual({ used: ['ZARIZENI'], others: ['NABYTEK'] });
  });

  it(`${P} PM5-6: hidden: true přidá čárkovanou skříňku pod deskou, obrys označí hidden`, () => {
    const s = plan();
    const outs = findOutlines(s, null, { hidden: true });
    const dashed = outs.filter((o) => o.hidden);
    expect(dashed).toHaveLength(1);
    expect(dashed[0]?.box).toMatchObject({ x0: 60, y0: 60, x1: 120, y1: 120 });
    expect(findOutlines(s, null).some((o) => o.hidden)).toBe(false);
  });
});
