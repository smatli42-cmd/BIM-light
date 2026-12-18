// Odolnost rozboru podkladu (kontrola rozdílu PM1, 2026-12-18): hrany tolerance, už nalezené oblouky
// a neplatné vstupy dotazu, které dřív tiše vrátily prázdnou nebo špatnou odpověď.
import { describe, expect, it } from 'vitest';
import { arcsFromRuns } from './arcs.ts';
import { cleanSheet } from './clean.ts';
import { collinearRows } from './collinear.ts';
import { queryItems, RefQueryError } from './query.ts';
import { path, seg, sheet, v } from './test-sheet.ts';
import type { RefStyle } from './types.ts';

const P = 'navrh-pdf-podklad 4.3 / kontrola PM1';
const style: RefStyle = { layer: 'A', color: '#000000', width: 0.25, dash: null };

describe(`${P}: čištění na hranách`, () => {
  it(`${P}: oblouk už uvnitř řady krátkých úseček se nepohltí novým obloukem`, () => {
    const pts = Array.from({ length: 8 }, (_, k) => {
      const a = (k * 10 * Math.PI) / 180;
      return v(10 * Math.cos(a), 10 * Math.sin(a));
    });
    const bulges = [0, Math.tan((10 * Math.PI) / 180 / 4), 0, 0, 0, 0, 0];
    const r = arcsFromRuns(pts, bulges, 0.05);
    expect(r.bulges).toContain(bulges[1]);
    expect(r.points).toContainEqual(pts[1]);
    expect(r.points).toContainEqual(pts[2]);
  });

  it(`${P}: souosé úsečky posunuté o méně než toleranci se sloučí i přes hranici zaokrouhlení`, () => {
    const lines = [
      { s: style, a: v(0, 0.024), b: v(20, 0.024) },
      { s: style, a: v(20, 0.026), b: v(40, 0.026) },
    ];
    const { rows, merged } = collinearRows(lines, 0.05);
    expect(rows).toHaveLength(1);
    expect(merged).toBe(1);
  });
});

describe(`${P}: neplatný dotaz = chyba, ne prázdná odpověď`, () => {
  const s = cleanSheet(sheet([path([[seg(v(0, 0), v(50, 0))]])]));
  const bad = (q: Record<string, unknown>) => () => queryItems(s, [], q as never);
  it(`${P}: bbox bez čísel, hladiny a barvy jako ne-řetězce, limit NaN, cursor s písmeny`, () => {
    expect(bad({ bbox: { x0: 0, y0: 0 } })).toThrow(RefQueryError);
    expect(bad({ bbox: { x0: 0, y0: 0, x1: Number.NaN, y1: 5 } })).toThrow(RefQueryError);
    expect(bad({ layers: [1] })).toThrow(RefQueryError);
    expect(bad({ colors: [null] })).toThrow(RefQueryError);
    expect(bad({ kinds: ['ctverec'] })).toThrow(RefQueryError);
    expect(bad({ limit: Number.NaN })).toThrow(RefQueryError);
    expect(bad({ cursor: '0abc' })).toThrow(RefQueryError);
    expect(queryItems(s, [], {}).items).toHaveLength(1);
  });
});
