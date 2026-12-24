// Drobné přejetí křivky u ostrého rohu (docs/STAV-tvary-3d.md P): srovná se, skutečné křížení zůstane.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { selfCrossAt } from '../profile/contour.ts';
import { untangled } from './loft-kink.ts';

const T = 'STAV-tvary-3d P';
const ring = (...pts: [number, number][]): Vec2[] => pts.map(([x, y]) => ({ x, y }));

describe(`${T}: roh hladkého přechodu`, () => {
  it(`${T} 2: návrat po téže hraně se stáhne do rohu, počet bodů zůstane`, () => {
    const pts = ring([0, 0], [101, 0], [100, 0], [100, 50], [0, 50]);
    expect(untangled(pts, true)).toEqual(ring([0, 0], [100, 0], [100, 0], [100, 50], [0, 50]));
    // Starší přechod po ose zůstane, jak byl.
    expect(untangled(pts, false)).toEqual(pts);
  });

  it(`${T} 2: drobná smyčka u rohu se stáhne do místa křížení`, () => {
    const pts = ring([0, 0], [101, 0], [101, -1], [100, -1], [100, 50], [0, 50]);
    expect(selfCrossAt(pts)).toBeTruthy();
    const out = untangled(pts, true);
    expect(selfCrossAt(out)).toBeFalsy();
    expect(out).toHaveLength(6);
    expect(out.slice(1, 4)).toEqual(ring([100, 0], [100, 0], [100, 0]));
  });

  it(`${T} 7: skutečné křížení a dlouhý návrat zůstanou, obyčejný obrys se nezmění`, () => {
    const eight = ring([0, 0], [100, 50], [100, 0], [0, 50]);
    expect(untangled(eight, true)).toEqual(eight);
    const long = ring([0, 0], [130, 0], [100, 0], [100, 50], [0, 50]);
    expect(untangled(long, true)).toEqual(long);
    const notch = ring([0, 0], [100, 0], [100, 50], [52, 50], [50, 10], [48, 50], [0, 50]);
    expect(untangled(notch, true)).toEqual(notch);
  });
});
