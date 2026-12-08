// navrh-schodiste-materialy-rez 3.2 (MS1): pohledová hrana na spáře spojeného materiálu se nekreslí – i když je
// to lomená čára s víc body; jiné čáry a role zůstanou beze změny.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { withoutSeams } from './merged-seams.ts';

const P = 'navrh-schodiste-materialy-rez 3.2';
const stroke = { pen: 3, color: '#000000', lineType: 'solid' as const };
const line = (pts: [number, number][], role = 'pohledová hrana'): Primitive => ({
  kind: 'line',
  points: pts.map(([x, y]) => vec(x, y)),
  closed: false,
  stroke,
  source: { elementId: 'e', role },
});
const seam = [[vec(100, 0), vec(200, 0)]] as const;

describe(`${P}: spáry spojeného materiálu (MS1)`, () => {
  it(`${P} úsečka přes spáru se rozdělí, část na spáře zmizí`, () => {
    const out = withoutSeams(
      [
        line([
          [0, 0],
          [300, 0],
        ]),
      ],
      seam,
    );
    expect(out.map((p) => (p.kind === 'line' ? p.points.map((q) => q.x) : []))).toEqual([
      [0, 100],
      [200, 300],
    ]);
  });

  it(`${P} lomená čára: úsek na spáře zmizí, ostatní úsečky zůstanou`, () => {
    const out = withoutSeams(
      [
        line([
          [100, 50],
          [100, 0],
          [200, 0],
          [200, 50],
        ]),
      ],
      seam,
    );
    expect(out).toHaveLength(2);
    expect(
      out.every((p) => p.kind === 'line' && p.points.every((q) => q.y > 0 || q.x === 100 || q.x === 200)),
    ).toBe(true);
  });

  it(`${P} čára mimo spáru a jiná role (obrys) zůstanou beze změny`, () => {
    const off = line([
      [0, 10],
      [300, 10],
    ]);
    const outline = line(
      [
        [0, 0],
        [300, 0],
      ],
      'obrys',
    );
    expect(withoutSeams([off, outline], seam)).toEqual([off, outline]);
  });
});
