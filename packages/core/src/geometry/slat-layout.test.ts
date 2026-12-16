// Rozmístění po dráze (navrh-atyp-a3d kap. 3, Rozhodl Code A3d 4 – mřížka v Revitu) a měření dráhy z oblouků.
import { describe, expect, it } from 'vitest';
import { offsetBulgePath, pathTotal, pointAtLength, bulgeSubPath } from './bulge-path.ts';
import { slatPositions } from './slat-layout.ts';

const P = 'navrh-atyp-a3d 3 / slat-layout';
const Q = Math.tan(Math.PI / 8);

describe(P, () => {
  it(`${P}: pevná rozteč 40 na střed – 103 prvků 27 na 4 121, zbytky souměrně`, () => {
    const r = slatPositions(4121, 27, { kind: 'pitch', value: 40, justify: 'center' });
    expect(r.positions).toHaveLength(103);
    expect(r.rest[0]).toBeCloseTo(r.rest[1], 6);
    expect(r.positions[0]! - 13.5).toBeCloseTo(r.rest[0], 6);
  });

  it(`${P}: zarovnání začátek / konec, pevný počet, největší rozteč, odsazení from / to`, () => {
    const start = slatPositions(1000, 20, { kind: 'pitch', value: 100, justify: 'start' });
    expect(start.positions[0]).toBe(10);
    const end = slatPositions(1000, 20, { kind: 'pitch', value: 100, justify: 'end' });
    expect(end.positions.at(-1)).toBe(990);
    const count = slatPositions(1000, 20, { kind: 'count', value: 5, justify: 'center' });
    expect(count.positions).toEqual([10, 255, 500, 745, 990]);
    const max = slatPositions(1000, 20, { kind: 'maxPitch', value: 300, justify: 'center' });
    expect([max.positions.length, max.pitch]).toEqual([5, 245]);
    const off = slatPositions(1000, 20, { kind: 'count', value: 2, justify: 'center' }, 100, 200);
    expect(off.positions).toEqual([110, 790]);
    expect(slatPositions(10, 20, { kind: 'pitch', value: 40, justify: 'center' }).positions).toEqual([]);
  });

  it(`${P}: dráha 550 + R 1 000 / 90° + 2 000 – délka, bod v oblouku, odsazení mění jen oblouk`, () => {
    const p = {
      points: [
        { x: 0, y: 1550 },
        { x: 0, y: 1000 },
        { x: 1000, y: 0 },
        { x: 3000, y: 0 },
      ],
      bulges: [0, Q, 0, 0],
      closed: false,
    };
    expect(pathTotal(p)).toBeCloseTo(550 + 500 * Math.PI + 2000, 6);
    const mid = pointAtLength(p, 550 + 250 * Math.PI);
    expect(Math.hypot(mid.p.x - 1000, mid.p.y - 1000)).toBeCloseTo(1000, 6);
    // Odsazení vpravo (ven) o 9: oblouk R 1 009, rovné úseky stejně dlouhé.
    expect(pathTotal(offsetBulgePath(p, -9))).toBeCloseTo(2550 + 504.5 * Math.PI, 6);
    expect(pathTotal(bulgeSubPath(p, 550, 550 + 500 * Math.PI))).toBeCloseTo(500 * Math.PI, 6);
  });
});
