import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { ROOF_WINDOWS_SCENE } from '../samples/scenes-stresni-okna.ts';
import { computeSchedule } from './compute.ts';
import { ROOF_WINDOWS_SCHEDULE, WINDOWS_SCHEDULE } from './defaults.ts';

const N = 'navrh-stresni-okna 3.4 (výpis oken)';

describe(N, () => {
  const m = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
  const items = (def: typeof WINDOWS_SCHEDULE) =>
    computeSchedule(m, { ...def, itemize: true, groupBy: [] }).rows.filter((r) => r.kind === 'item');

  it(`${N}: Výpis střešních oken – 4 okna s kódem, SH, HH, ovládáním, lemováním a sklonem`, () => {
    const rows = items(ROOF_WINDOWS_SCHEDULE);
    expect(rows).toHaveLength(4);
    const kyvne = rows.filter((r) => r.cells['code'] === '78/118');
    expect(kyvne).toHaveLength(2);
    expect(kyvne[0]?.cells).toMatchObject({
      sill: 1100,
      control: 'madlo nahoře',
      flashing: 'profilované',
      slope: 45,
      size: '830 × 1230',
    });
    expect(Number(kyvne[0]?.cells['head'])).toBeCloseTo(1100 + 1180 * Math.SQRT1_2, 0);
    expect(rows.find((r) => r.cells['code'] === '114/118')?.cells['control']).toBe('klika dole');
  });

  it(`${N}: Výpis oken obsahuje i střešní okna (druh „střešní“)`, () => {
    const rows = items({ ...WINDOWS_SCHEDULE, fields: ['mark', 'kind'] });
    expect(rows.filter((r) => r.cells['kind'] === 'střešní')).toHaveLength(4);
  });
});
