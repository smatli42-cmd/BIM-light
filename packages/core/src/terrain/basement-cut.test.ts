// Revize 2026-12-24 RS-2, RS-3: v řezu domem s podzemním podlažím není uvnitř stavby zemina.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { View3d } from '../view-3d/types.ts';
import { TerrainScene } from './view-3d.ts';
import type { TerrainShape } from './surface-3d.ts';

const GRID = { x0: -741_620, y0: -1_044_020, step: 2, cols: 21, rows: 21, elevations: Array(441).fill(250), fetched: '2026-12-23' }; // prettier-ignore

/** Dům 6 × 4 m s přízemím a sklepem v rovném terénu na ±0,000. */
function house() {
  const f = fixture();
  f.run('terrain.create', { grid: GRID, georef: { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 } }); // prettier-ignore
  const buildingId = Object.keys(f.model.buildings)[0];
  const cellar = f.run('storey.create', { buildingId, name: 'Sklep', elevation: -3000, height: 3000 })[0];
  for (const storeyId of [f.storeyId, cellar])
    f.run('wall.chain', {
      storeyId,
      typeId: f.type('Zdivo 300'),
      points: [vec(-3000, -2000), vec(-3000, 2000), vec(3000, 2000), vec(3000, -2000)],
      closed: true,
    });
  const viewId = Object.keys(f.model.views3d)[0] as string;
  f.run('view3d.setTerrain', { viewId, around: null });
  const cut = (origin: object, normal: object) => {
    f.run('view3d.setCutPlane', { viewId, plane: { origin, normal } });
    return new TerrainScene().of(f.model, f.model.views3d[viewId] as View3d) as TerrainShape;
  };
  return cut;
}

/** Trojúhelníky zeminy, které v bodě p (souřadnice i, j) v rovině řezu leží. */
function covers(soil: readonly number[], axis: number, at: number, [i, j]: readonly [number, number], p: readonly [number, number]) {
  let n = 0;
  for (let k = 0; k < soil.length; k += 9) {
    const t = [0, 3, 6].map((q) => [soil[k + q + i], soil[k + q + j], soil[k + q + axis]] as [number, number, number]);
    if (t.some((q) => Math.abs(q[2] - at) > 1)) continue;
    const s = t.map((a, m) => {
      const b = t[(m + 1) % 3] as [number, number, number];
      return Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    });
    if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) n++;
  }
  return n;
} // prettier-ignore

it('navrh-teren 3.6 (revize RS-2): svislý řez domem se sklepem – ve sklepě zemina není, vedle domu a pod ním ano', () => {
  const { soil } = house()({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  const at = (x: number, z: number) => covers(soil, 1, 0, [0, 2], [x, z]);
  expect(at(503, -1507)).toBe(0);
  expect(at(503, 1507)).toBe(0);
  expect(at(8003, -1507)).toBeGreaterThan(0);
  expect(at(503, -4007)).toBeGreaterThan(0);
});

it('navrh-teren 3.6 (revize RS-3): vodorovný řez sklepem – zemina v rovině řezu je jen kolem domu', () => {
  const { soil } = house()({ x: 0, y: 0, z: -1500 }, { x: 0, y: 0, z: -1 });
  const at = (x: number, y: number) => covers(soil, 2, -1500, [0, 1], [x, y]);
  expect(at(503, 207)).toBe(0);
  expect(at(8003, 207)).toBeGreaterThan(0);
});
