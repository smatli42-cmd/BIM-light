// Plocha rovného podhledu vikýře bez míst, kde už je něco jiného: stejně vysoký podhled místnosti nebo strop podkroví (je
// to jedna plocha) a příčka, která sahá výš než podhled (podhled končí u jejích líců, jako strop podkroví).
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { partIn } from '../junction/ceiling-wall.ts';
import type { Model } from '../model/types.ts';
import { allSlabs } from '../slab/queries.ts';
import { slabLevels } from '../slab/geometry.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { NO_OPENINGS, wallGeometry } from '../wall/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import { minus } from './minus.ts';
import { slabArea } from './slab-parts.ts';
import { allCeilings, besideOf, isDormerCeiling, solvedCeiling } from './solve.ts';
import type { Ceiling } from './types.ts';

/** Menší zbytek vedle stejně vysokého podhledu je jen nepřesnost výpočtu (mm²). */
const REST = 5e4;
const SAME = 0.5;

/** Stejně vysoké podhledy místnosti a stropy podkroví. */
const levelWith = (m: Model, c: Ceiling, bottom: number): PlanePolygon[] => [
  ...allCeilings(m)
    .filter((x) => x.id !== c.id && !isDormerCeiling(x) && besideOf(x, c))
    .flatMap((x) => solvedCeiling(m, x.id)?.regions ?? [])
    .filter((r) => Math.abs(r.bottom - bottom) < SAME)
    .flatMap((r) => r.polygons),
  ...allSlabs(m)
    .filter((s) => s.slabFunction === 'ceiling' && besideOf(s, c))
    .filter((s) => Math.abs(slabLevels(m, s).bottom - bottom) < SAME)
    .flatMap((s) => slabArea(m, s)),
];

/** Půdorys stěn, které podhledem ve výšce `bottom` procházejí. */
const wallsThrough = (m: Model, c: Ceiling, bottom: number): PlanePolygon[] =>
  allWalls(m).flatMap((w) => {
    if (!canJoinStatus(w.status, c.status) || !besideOf(w, c)) return [];
    const h = wallHeight(m, w);
    if (h.bottom > bottom - SAME || h.top < bottom + SAME) return [];
    const outlines = wallGeometry(m, w, NO_OPENINGS).outlines;
    const range = { bottom, top: bottom + SAME };
    return partIn(m, w, outlines, h, range).map((outer) => ({ outer, holes: [] }));
  });

/** Půdorys podhledu vikýře `c` se spodním lícem `bottom` z celého obrysu `plan`. */
export function dormerPlan(m: Model, c: Ceiling, plan: PlanePolygon[], bottom: number): PlanePolygon[] {
  const gone = [...levelWith(m, c, bottom), ...wallsThrough(m, c, bottom)];
  return gone.length ? minus(plan, gone).filter((p) => polygonsArea([p]) > REST) : plan;
}
