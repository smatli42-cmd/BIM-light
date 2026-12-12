import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { roofWindowList } from '../queries/roof-windows.ts';
import { buildSample } from './build.ts';
import { ROOF_WINDOWS_SCENE } from './scenes-stresni-okna.ts';

interface Row {
  code: string;
  edge: number;
  sill: number;
  inRafterBay: boolean;
  warnings: string[];
}

const N = 'navrh-stresni-okna E1 / ukázka stresni-okna';

describe(N, () => {
  it(`${N}: čtyři okna, dvě kyvná mezi krokvemi, výlez v protější rovině, bez varování`, () => {
    const m = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
    const rows = roofWindowList.run(m, {}) as Row[];
    expect(rows.map((w) => w.code).sort()).toEqual(['114/118', '55/78', '78/118', '78/118']);
    expect(rows.filter((w) => w.code === '78/118').every((w) => w.inRafterBay)).toBe(true);
    const exit = rows.find((w) => w.code === '55/78');
    expect(exit?.edge).not.toBe(rows[0]?.edge);
    expect(rows.every((w) => w.sill === 1100 && w.warnings.length === 0)).toBe(true);
  });
});
