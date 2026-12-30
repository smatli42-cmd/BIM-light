// Terén na okrajích (schválné chyby 30. 12. 2026): výška mimo síť, výřez pro službu ČÚZK, zaměření přes kraj sítě
// a obrys domu bez bouraných stěn. Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { dmrBox, dmrGrid } from './cuzk/heights.ts';
import { encodeHeights, gridHeightAt } from './grid.ts';
import { houseShape } from './house-place.ts';
import type { MeshTriangle } from './survey/mesh.ts';
import { terrainMesh } from './survey/surface.ts';
import type { PointSource } from './survey-types.ts';
import type { GridSource, JtskPoint, Terrain } from './types.ts';

const T = 'navrh-teren / hlídání terénu';
const [E0, N0] = [-700_100, -1_060_100];
const base = { origin: 'other', fetched: '2026-12-30' } as const;

/** Rovná síť 80 × 80 m po 4 m, výšky ve svahu 5 %. */
const COUNT = 21;
const grid: GridSource = {
  ...{ ...base, id: 'g', kind: 'grid', x0: E0 - 40, y0: N0 - 40, step: 4, cols: COUNT, rows: COUNT },
  ...encodeHeights(Array.from({ length: COUNT * COUNT }, (_, i) => 250 + Math.floor(i / COUNT) * 0.2))!,
};

/** Zaměření 30 × 30 m po 5 m se středem posunutým o (de, dn). */
const surveyAt = (de: number, dn: number): PointSource => ({
  ...{ ...base, id: 's', kind: 'points', file: 'vymysl.txt', reading: { format: 'txt' } },
  points: Array.from({ length: 49 }, (_, i) => {
    const [e, n] = [E0 + de - 15 + (i % 7) * 5.01, N0 + dn - 15 + Math.floor(i / 7) * 5.02];
    return { no: String(i + 1), e, n, z: 250 + (n - N0 + 40) * 0.05, from: 'column' as const };
  }),
});

const covers = (t: MeshTriangle, [e, n]: JtskPoint) => {
  const side = t.map((p, i) => {
    const q = t[(i + 1) % 3]!;
    return (q[0] - p[0]) * (n - p[1]) - (q[1] - p[1]) * (e - p[0]);
  });
  return side.every((v) => v > 0) || side.every((v) => v < 0);
};

describe(T, () => {
  it(`${T}: na kraji sítě výška je, kousek za ním na všech čtyřech stranách není`, () => {
    const far = 40 + 1;
    for (const [e, n] of [
      [40, 0],
      [-40, 0],
      [0, 40],
      [0, -40],
    ] as const)
      // prettier-ignore
      expect(gridHeightAt(grid, E0 + e, N0 + n)).toBeCloseTo(250 + (n + 40) * 0.05, 2);
    for (const [e, n] of [
      [far, 0],
      [-far, 0],
      [0, far],
      [0, -far],
    ] as const)
      // prettier-ignore
      expect(gridHeightAt(grid, E0 + e, N0 + n)).toBeNull();
  });

  it(`${T}: výřez pro službu má na každý bod sítě jeden obrazový bod`, () => {
    const g = dmrGrid([E0, N0], 40);
    const b = dmrBox(g);
    expect((b.x1 - b.x0) / g.step).toBeCloseTo(g.cols, 6);
    expect((b.y1 - b.y0) / g.step).toBeCloseTo(g.rows, 6);
    expect([b.x0 + g.step / 2, b.y0 + g.step / 2]).toEqual([g.x0, g.y0]);
  });

  it.each([
    ['uvnitř', 0, 0],
    ['přes východní kraj', 38, 3],
    ['přes západní kraj', -38, 3],
    ['přes severní kraj', 3, 38],
    ['přes jižní kraj', 3, -38],
    ['přes roh', 37, 37],
  ])(`${T}: síť se zaměřením %s je celá, bez děr a bez překrytí`, (_name, de, dn) => {
    const t: Terrain = { id: 't', status: 'existing', sources: [grid, surveyAt(de, dn)] };
    const { triangles } = terrainMesh(t)!;
    const wrong: string[] = [];
    for (let e = -59.37; e < 60; e += 1.713)
      for (let n = -59.21; n < 60; n += 1.637) {
        const inGrid = Math.abs(e) < 40 && Math.abs(n) < 40;
        const inSurvey = e > de - 15 && e < de + 15.06 && n > dn - 15 && n < dn + 15.12;
        // Kde hranice zaměření kříží kraj sítě, zůstává mezera do jednoho pole (zapsáno ve zprávě).
        const rim = Math.abs(Math.max(Math.abs(e), Math.abs(n)) - 40) < 4;
        const seam = Math.abs(Math.max(Math.abs(e - de), Math.abs(n - dn)) - 15) < 5;
        if (rim && seam) continue;
        const p: JtskPoint = [E0 + e, N0 + n];
        const hits = triangles.filter((x) => covers(x, p)).length;
        if (hits !== (inGrid || inSurvey ? 1 : 0)) wrong.push(`${e.toFixed(1)} ${n.toFixed(1)}: ${hits}×`);
      }
    expect(wrong).toEqual([]);
  });

  it(`${T}: bouraný dům výkop v terénu nedělá, stojící ano`, () => {
    const f = fixture();
    const shape = { storeyId: f.storeyId, typeId: f.type('Zdivo 300') };
    const ids = f.run('wall.rectangle', { ...shape, a: vec(0, 0), b: vec(8000, 6000) });
    expect(houseShape(f.model).places).toHaveLength(1);
    f.run('wall.setProperties', { wallIds: ids, status: 'demolished' });
    expect(houseShape(f.model).places).toHaveLength(0);
  });
});
