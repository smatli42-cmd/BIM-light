// Objem dílů schodiště ve výkazu (docs/revize/2026-12-29-vystupy.md V-17): překryté kusy se počítají jednou.
import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { buildSample, findSample } from '../samples/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { allStairs, stairGeometryOf } from '../stair/geometry.ts';
import { stairSolids } from '../stair/solids.ts';
import { SCHEDULE_SOURCE_DEFS } from './compute.ts';
import { unionVolume } from './union-volume.ts';

const box = (x0: number, x1: number, y1 = 10, z1 = 10) => {
  const p = (x: number, y: number, z: number) => ({ x, y, z });
  const at = [p(x0, 0, 0), p(x1, 0, 0), p(x1, y1, 0), p(x0, y1, 0), p(x0, 0, z1), p(x1, 0, z1), p(x1, y1, z1), p(x0, y1, z1)] as const; // prettier-ignore
  return ([[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]] as const).map((f) => f.map((i) => at[i])); // prettier-ignore
};

describe('základy 8: objem dílu schodiště', () => {
  it('základy 8: překryv dvou i tří kusů se počítá jednou, dotyk nic neubere', () => {
    expect(unionVolume([box(0, 10), box(10, 20)])).toBeCloseTo(2000, 6);
    expect(unionVolume([box(0, 10), box(5, 15)])).toBeCloseTo(1500, 6);
    expect(unionVolume([box(0, 10), box(5, 15), box(0, 15, 5)])).toBeCloseTo(1500, 6);
    expect(unionVolume([box(0, 10), box(2, 4, 3, 3)])).toBeCloseTo(1000, 6);
    // Kus nulové tloušťky (podesta otočeného schodiště) ostatní nesmí smazat, ať je první, nebo poslední.
    expect(unionVolume([box(5, 5), box(0, 10)])).toBeCloseTo(1000, 6);
    expect(unionVolume([box(0, 10), box(5, 5)])).toBeCloseTo(1000, 6);
  });

  it('základy 8: beton desky schodiště = těleso spojené knihovnou manifold (V-17)', async () => {
    const lib = await Module();
    lib.setup();
    const m = buildSample(findSample('schodiste-skladby')!, sequentialIds());
    const rows = SCHEDULE_SOURCE_DEFS['stair-parts'].rows(m, {
      ...Object.values(m.schedules)[0]!,
      filter: { storeyIds: [], statuses: [], variants: 'main' },
    } as never);
    const want = allStairs(m).flatMap((s) => {
      const g = stairGeometryOf(m, s);
      if (typeof g === 'string') return [];
      const solids = stairSolids(g);
      return (m.stairTypes[s.typeId]?.assembly?.parts ?? []).map((p) => {
        const own = solids.filter((x) => x.partId === p.id);
        const hulls = own.map((x) => lib.Manifold.hull(x.faces.flat().map((q) => [q.x, q.y, q.z])));
        return hulls.length ? lib.Manifold.union(hulls).volume() / 1e9 : 0;
      });
    });
    expect(rows.length).toBeGreaterThan(3);
    rows.forEach((r, i) => expect(Number(r['volume'])).toBeCloseTo(want[i]!, 3));
  });
});
