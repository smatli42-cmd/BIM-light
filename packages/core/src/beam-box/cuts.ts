// Co kaslík nahradí: nad trámem podhled ani obložení stropu není, desky obou jdou po kaslíku. Izolace stropu nad ním
// zůstává.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { CeilingRegion } from '../ceiling/solve.ts';
import { minus } from '../ceiling/minus.ts';
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { ccwRing } from './ring.ts';
import type { Model, Status } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { boxOutlines } from './outline.ts';
import { solvedBoxes, type BoxSolved } from './solve.ts';
import { claddingOf } from './surfaces.ts';

/** Nejvyšší líc podhledu, ke kterému čelo dojde. */
const topOf = (b: BoxSolved) => Math.max(...b.spans.flatMap((p) => [p.left.top, p.right.top]), b.bottom);

/** Půdorysy kaslíků, které zasahují do podhledu nebo stropu s viditelným lícem ve výšce `z`. */
function boxesAt(m: Model, z: number, status: Status): Vec2[][] {
  if (!Object.keys(m.beamBoxes).length) return [];
  return solvedBoxes(m)
    .filter((b) => b.box.variant.kind === 'main' && canJoinStatus(b.box.status, status))
    .filter((b) => z > b.bottom - 1 && z < topOf(b) + 1)
    .flatMap(boxOutlines)
    .map(ccwRing);
}

const polys = (rings: readonly Vec2[][]): PlanePolygon[] => rings.map((outer) => ({ outer, holes: [] }));

/** Desky podhledu bez kaslíků. */
export function withoutBoxes(m: Model, regions: readonly CeilingRegion[], status: Status): CeilingRegion[] {
  return regions.flatMap((r) => {
    const cuts = polys(boxesAt(m, r.bottom, status));
    if (!cuts.length) return [r];
    const polygons = minus(r.polygons, cuts);
    return polygons.length ? [{ ...r, polygons }] : [];
  });
}

export interface SlabBoxCut {
  readonly rings: readonly (readonly Vec2[])[];
  /** Kolik vrstev odspodu kaslík nahradí. */
  readonly layers: number;
}

/** Výřez kaslíků ve spodních vrstvách stropu z desky; null = žádný do něj nezasahuje. */
export function slabBoxCut(m: Model, slab: Slab): SlabBoxCut | null {
  if (slab.slabFunction !== 'ceiling' || !Object.keys(m.beamBoxes).length) return null;
  if (!m.storeys[slab.storeyId]) return null;
  const rings = boxesAt(m, slabLevels(m, slab).bottom, slab.status).filter(
    (r) => polygonsArea(intersectPolys(planePolygon(r), planePolygon(slab.outline))) > 1,
  );
  const { layers } = claddingOf(m, slabLayers(m, slab));
  return rings.length && layers.length ? { rings, layers: layers.length } : null;
}
