import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { sheetDims } from './dim-report.ts';
import { dimRow, merge, outline, rect } from './test-dims.ts';
import { sheet } from './test-sheet.ts';

/** Vymyšlený pohled 1:25, jehož kóty jsou všechny o `share` delší než kresba (PDF tištěné se zkreslením). */
function skewedSheet(share: number) {
  const xs = [30, 70, 110, 150, 190];
  const val = (a: number, b: number) => Math.round((b - a) * 25 * (1 + share));
  const values = xs.slice(1).map((x, i) => val(xs[i] as number, x));
  const all = merge(
    { paths: [outline(rect(30, 180, 160, 30))], texts: [] },
    dimRow(xs, 172, 1, 25, values),
    dimRow([30, 190], 164, 1, 25, [val(30, 190)]),
  );
  return cleanSheet(sheet(all.paths, all.texts, ['NABYTEK', 'KOTY', '0']));
}

const region = {
  id: 'R1',
  rect: { x0: 0, y0: 0, x1: 420, y1: 297 },
  kind: 'plan' as const,
  title: null,
  items: 0,
  texts: 0,
  marks: [],
  members: [],
};

describe('podkladový list – upřesněné měřítko z kót (PM5-2)', () => {
  it('fronta-nalezu-2 PM5-2: všechny kóty +0,6 % → upřesněné měřítko a varování, ne jen „souhlasí“', () => {
    const s = skewedSheet(0.006);
    const rep = sheetDims(s, { regions: [], sheetTexts: [] }, undefined, region)[0];
    expect(rep?.scale).toBe(25);
    expect(rep?.refined?.scale).toBeCloseTo(25.15, 2);
    expect(rep?.refined?.share).toBeCloseTo(0.6, 1);
    expect(rep?.summary).toMatch(/kóty soustavně \+0,6 % → upřesněné měřítko 1:25,15/);
  });

  it('fronta-nalezu-2 PM5-2: kóty bez soustavné odchylky → bez upřesnění', () => {
    const s = skewedSheet(0);
    const rep = sheetDims(s, { regions: [], sheetTexts: [] }, undefined, region)[0];
    expect(rep?.refined).toBeUndefined();
    expect(rep?.summary).toBe('1:25 z kót · 5 souhlasí');
  });
});
