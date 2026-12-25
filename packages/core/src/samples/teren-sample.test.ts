// Scéna teren (navrh-teren T1a): střed domu leží uprostřed terénu, výška pod ním odpovídá ±0,000 a svah je
// kolem 13 % jako v maketě.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { heightAtJtsk, houseShape, isUsed, slopeAt, surveysOf, toJtsk, waiting } from '../terrain/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-teren T1a / ukázka teren: dům uprostřed kopce, ±0,000 u terénu, tři parcely', () => {
  const m = buildSample(findSample('teren')!, sequentialIds());
  const { site, project } = m;
  const box = houseShape(m).box!;
  const at = toJtsk(project.georef, { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 });
  expect(at[0]).toBeCloseTo(-700_000, 0);
  expect(at[1]).toBeCloseTo(-1_060_000, 0);
  expect(heightAtJtsk(site!.terrain!, ...at)).toBeCloseTo(project.georef.elevationBpv, 0);
  expect(slopeAt(site!.terrain!, at)!.percent).toBeGreaterThan(8);
  expect(site!.parcels).toHaveLength(3);
});

it('navrh-teren T1c / ukázka teren-zamereni: zaměření v terénu, čtyři body čekají', () => {
  const m = buildSample(findSample('teren-zamereni')!, sequentialIds());
  const t = m.site!.terrain!;
  const [s] = surveysOf(t);
  expect(
    waiting(s!.points)
      .map((p) => p.issue)
      .sort(),
  ).toEqual(['missing', 'orphan', 'suspect', 'two']);
  expect(s!.points.filter(isUsed)).toHaveLength(60);
  for (const p of s!.points.filter(isUsed)) expect(heightAtJtsk(t, p.e, p.n)).toBeCloseTo(p.z, 3);
});
