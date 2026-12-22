// Hlášení uživatele 2026-11-29: scéna napojeni-sten – štíty nad okapovými zdmi a pozednice u štítu.
import { describe, expect, it } from 'vitest';
import { beamSolid, hull2 } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import { clipRect, planePolygon, polygonsArea } from '../covering/polygon.ts';
import { sequentialIds } from '../ids/index.ts';
import { endJoinInfo } from '../junction/join-style.ts';
import { allWalls } from '../wall/queries.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import { crownAtGable } from '../wall-roof/attach.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { buildSample, findSample } from './index.ts';

const H = 'hlášení uživatele 2026-11-29 / napojení stěn';
const scene = () => buildSample(findSample('napojeni-sten') ?? (undefined as never), sequentialIds());

describe(`${H}: scéna napojeni-sten`, () => {
  it(`${H}: řada rohů má všechny styly`, () => {
    const m = scene();
    const styles = allWalls(m).map((w) => endJoinInfo(m, w.id, 'end').style);
    for (const s of ['miter', 'butt', 'through', 'none']) expect(styles).toContain(s);
  });

  it(`${H}: okapové zdi končí pod pozednicí i v rohu, štíty mají nad nimi plný konec`, () => {
    const m = scene();
    const plates = allBeams(m).filter((b) => b.role === 'wallplate');
    expect(plates).toHaveLength(2);
    const bottom = Math.min(
      ...beamSolid(m, plates[0] as never)
        .faces.flat()
        .map((p) => p.z),
    );
    const roofed = allWalls(m).filter((w) => w.roofAttach);
    const eaves = roofed.filter((w) => wallHeight(m, w).top < 3000);
    const gables = roofed.filter((w) => wallHeight(m, w).top > 3000);
    expect(eaves).toHaveLength(2);
    expect(gables).toHaveLength(2);
    for (const w of eaves) {
      expect(wallHeight(m, w).roofTop?.min).toBeCloseTo(bottom, 0);
      // Vedle pozednice jde zeď k šikmině (uživatel 2026-12-22), v rohu pod štítem zůstává koruna rovná.
      expect(wallHeight(m, w).top).toBeGreaterThan(bottom + 50);
      for (const g of gables) expect(crownAtGable(m, w, g.id)).toBeCloseTo(bottom, 0);
    }
    for (const g of gables) expect(wallGeometryBands(m, g).map((b) => b.top)).toEqual([bottom, Infinity]);
    // Pozednice nevniká do štítu (ani spodní pás štítu nemá s pozednicí společnou plochu).
    for (const b of plates) {
      const plate = hull2(beamSolid(m, b).faces.flat());
      for (const g of gables)
        for (const band of wallGeometryBands(m, g))
          expect(
            polygonsArea(
              clipRect(
                band.geometry.outlines.flatMap((o) => planePolygon(o)),
                plate,
              ),
            ),
          ).toBeLessThan(1);
    }
  });
});
