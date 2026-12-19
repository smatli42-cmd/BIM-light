// Vnější obálka obrysů (fronta-nalezu-2 PK-4): na listu bez hladin se deska, židle u ní a zuby lamel složí
// do mnoha ploch; volba outer dá jen vnější hranici každé souvislé skupiny čar. Vymyšlená data.
import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { reverseRing } from './outline-envelope.ts';
import { ringArea } from './outline-faces.ts';
import { findOutlines } from './outlines.ts';
import { path, polySegs, sheet, v } from './test-sheet.ts';

const box = (x: number, y: number, w: number, h: number) =>
  polySegs(v(x, y), v(x + w, y), v(x + w, y + h), v(x, y + h), v(x, y));

/** Deska 100 × 40 se 6 zuby lamel dole, židle přes horní hranu, kabelová průchodka uvnitř, kóta trčí ven. */
function deskSheet() {
  const teeth = Array.from({ length: 6 }, (_, i) =>
    polySegs(v(20 + i * 10, 50), v(20 + i * 10, 46), v(24 + i * 10, 46), v(24 + i * 10, 50)),
  );
  return cleanSheet(
    sheet(
      [
        path([box(10, 50, 100, 40), ...teeth]),
        path([box(50, 80, 20, 20)]),
        path([box(90, 60, 6, 6)]),
        path([polySegs(v(10, 90), v(10, 110))]),
      ],
      [],
      [],
    ),
  );
}

describe('fronta-nalezu-2 PK-4: pdf_outlines outer', () => {
  it('PK-4: bez outer jsou deska, židle a zuby samostatné plochy', () => {
    expect(findOutlines(deskSheet(), null).length).toBeGreaterThan(6);
  });

  it('PK-4: outer = vnější hranice desky se zuby a židlí, průchodka je otvor, trčící čára ne', () => {
    const list = findOutlines(deskSheet(), null, { outer: true });
    expect(list).toHaveLength(1);
    const o = list[0];
    expect(o?.area).toBeGreaterThan(0);
    expect(o?.box).toEqual({ x0: 10, y0: 46, x1: 110, y1: 100 });
    expect(o?.holes).toHaveLength(1);
    expect(o?.ring.points.every((p) => !(p.x === 10 && p.y === 110))).toBe(true);
    expect(o?.area).toBeCloseTo(100 * 40 + 6 * 16 + 20 * 10, 3);
  });

  it('PK-4: obrácení obrysu s obloukem obrátí znaménko obsahu, dvakrát = původní', () => {
    const ring = { points: [v(0, 0), v(10, 0), v(10, 10), v(0, 10)], bulges: [0.4, 0, -0.2, 0] };
    const back = reverseRing(ring);
    expect(ringArea(back)).toBeCloseTo(-ringArea(ring), 9);
    expect(reverseRing(back)).toEqual(ring);
  });
});
