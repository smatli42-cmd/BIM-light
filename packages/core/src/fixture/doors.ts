// Prostor dveří pro kontrolu předmětů: průchod otvorem a plocha, kterou opíše otvíravé křídlo (90°). Počítají se i
// balkonové dveře – otvíravé křídlo až k podlaze.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sillAboveStorey } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { turnsSideways } from '../panel-grid/types.ts';
import { hull, openingZone } from '../stair/clash-geom.ts';
import { findWall } from '../wall/queries.ts';
import { shapedGrid, viewedType } from '../window/outline.ts';
import { bodyPoint, fillPlace, type FillPlace } from '../window/place.ts';

export interface DoorZone {
  readonly openingId: Id;
  readonly label: string;
  /** Průchod: šířka otvoru přes tloušťku stěny a kousek před ní. */
  readonly pass: readonly Vec2[];
  /** Plochy křídel; prázdné u posuvných dveří a holého otvoru. */
  readonly swings: readonly (readonly Vec2[])[];
  readonly z0: number;
  readonly z1: number;
}

/** Otvor až k podlaze (mm nad ní) se bere jako dveře. */
const FLOOR = 300;
/** Kousek před stěnou, který musí zůstat průchozí (mm). */
const PASS = 100;
const STEPS = 12;

/** Výseč, kterou opíše křídlo. */
function swingOf(p: FillPlace, x0: number, x1: number, left: boolean, v: number): Vec2[] {
  const [hinge, dir, w] = [left ? x0 : x1, left ? 1 : -1, x1 - x0];
  const arc = Array.from({ length: STEPS + 1 }, (_, i) => {
    const a = (Math.PI / 2) * (i / STEPS);
    return bodyPoint(p, hinge + dir * w * Math.cos(a), v + w * Math.sin(a));
  });
  return hull([bodyPoint(p, hinge, v), ...arc]);
}

function swingsOf(p: FillPlace): Vec2[][] {
  const t = p.type;
  const v = p.frameDepth + t.frame.depth;
  return shapedGrid(viewedType(t, p.fill.mirror, p.width, p.height))
    .panels.filter((s) => turnsSideways(s.panel.op) && p.aboveFloor + s.rect.z0 < FLOOR)
    .map((s) => swingOf(p, s.rect.x0, s.rect.x1, s.panel.hinge === 'left', v));
}

function zoneOf(m: Model, o: Opening): DoorZone[] {
  const w = findWall(m, o.hostId);
  if (!w || o.kind !== 'through' || sillAboveStorey(m, o, w) >= FLOOR) return [];
  const z = openingZone(m, o, w, PASS);
  const p = fillPlace(m, o);
  if (!z) return [];
  return [
    {
      ...{ openingId: o.id, label: o.fill?.tag ?? '', pass: hull(z.rect), z0: z.bottom, z1: z.top },
      swings: p ? swingsOf(p) : [],
    },
  ];
}

/** Dveře podlaží (bourané ne). */
export const doorZones = (m: Model, storeyId: Id): DoorZone[] =>
  Object.values(m.openings ?? {})
    .filter((o) => o.storeyId === storeyId && o.status !== 'demolished' && o.variant.kind === 'main')
    .flatMap((o) => zoneOf(m, o));
