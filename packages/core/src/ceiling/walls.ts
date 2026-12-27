// Stěny kolem podhledu (P4): který kus obrysu leží na které stěně, jaké má ukončení a kde podhled ustupuje o otevřený
// kaslík. Záclonový kaslík ubírá z plochy podhledu, ne ze sousední úrovně.
import { loopRuns } from '../covering/faces.ts';
import { minus } from './minus.ts';
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { FaceSide } from '../covering/types.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import { roomShape } from '../room/shape.ts';
import type { Room } from '../room/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { chainOf, chainStrip, type RingSide } from './edge-chain.ts';
import { FIXED_EDGE, opensWall, type CeilingEdgeType } from './edge-types.ts';
import { edgesOf, lerp, splitBy, toSegment, type Segment } from './segments.ts';
import type { Ceiling } from './types.ts';

/** Okraj blíž k líci stěny leží na ní (mm). */
export const ON_WALL = 1;

/** Kus líce stěny v místnosti, místnost vlevo. */
export interface CeilingWallSide extends RingSide {
  readonly wallId: Id;
  readonly side: FaceSide;
}

const segment = (s: RingSide): Segment => [s.a, s.b];

const cache = new WeakMap<Model, Map<Room, readonly CeilingWallSide[]>>();

/** Líce stěn, které místnost ohraničují (jednou pro model). */
export function wallSides(m: Model, room: Room | null): readonly CeilingWallSide[] {
  if (!room) return [];
  const known = cache.get(m) ?? new Map<Room, readonly CeilingWallSide[]>();
  cache.set(m, known);
  const hit = known.get(room);
  if (hit) return hit;
  const shape = roomShape(m, room);
  const walls = boundingWalls(m, room.storeyId, room.status, room.variant);
  const loops = shape.state === 'ok' ? [shape.outline, ...shape.holes] : [];
  const list = loops.flatMap((loop) =>
    loopRuns(m, walls, loop).flatMap((r) =>
      r.points.slice(1).map((b, i): CeilingWallSide => ({
        wallId: r.wallId,
        side: r.side,
        a: r.points[i] as Vec2,
        b,
      })),
    ),
  );
  known.set(room, list);
  return list;
}

/** Stěna, na jejímž líci leží střed kusu; `reach` = nejdál od líce. */
export function wallAt(sides: readonly CeilingWallSide[], p: Vec2, reach = ON_WALL): CeilingWallSide | null {
  let best: { side: CeilingWallSide; d: number } | null = null;
  for (const side of sides) {
    const d = toSegment(p, segment(side));
    if (d <= reach && d < (best?.d ?? Infinity)) best = { side, d };
  }
  return best?.side ?? null;
}

/** Ukončení podhledu u stěny: vlastní volba stěny, jinak volba všech stěn, jinak zatmelené. */
export function wallEdgeType(
  m: Model,
  c: Ceiling,
  w: Pick<CeilingWallSide, 'wallId' | 'side'>,
): CeilingEdgeType {
  const own = c.wallEdges?.filter((x) => x.wallId === w.wallId && (!x.side || x.side === w.side)) ?? [];
  const use = own.find((x) => x.side) ?? own[0] ?? c.wallEdges?.find((x) => x.wallId === null);
  return (use && m.ceilingEdgeTypes[use.edgeTypeId]) ?? FIXED_EDGE;
}

/** Obrysy ploch s plochou vlevo: vnější proti směru hodin, otvory po směru. */
export const orientedRings = (polys: readonly PlanePolygon[]): (readonly Vec2[])[] =>
  polys.flatMap((p) =>
    [p.outer, ...p.holes].map((r, i) => (signedArea(r) > 0 === (i === 0) ? r : [...r].reverse())),
  );

/** Plocha podhledu bez otevřených kaslíků u stěn. */
export function withoutCoves(
  m: Model,
  c: Ceiling,
  room: Room | null,
  plan: readonly PlanePolygon[],
): PlanePolygon[] {
  const used = (c.wallEdges ?? []).flatMap((x) => m.ceilingEdgeTypes[x.edgeTypeId] ?? []);
  if (!room || !used.some((t) => opensWall(t.kind))) return [...plan];
  const walls = wallSides(m, room);
  const strips = orientedRings(plan).flatMap((ring) => {
    const sides = edgesOf(ring).flatMap((e) =>
      dist(...e) < ON_WALL ? [] : splitBy(e, walls.map(segment)).map(([a, b]) => ({ a, b })),
    );
    const types = sides.map((s) => {
      const w = wallAt(walls, lerp(s.a, s.b, 0.5));
      const t = w && wallEdgeType(m, c, w);
      return t && opensWall(t.kind) ? t : null;
    });
    const joined = (i: number) => !!types[i] && types[i]?.id === types[(i + 1) % sides.length]?.id;
    return sides.flatMap((_, i) => {
      const t = types[i];
      return t ? chainStrip(chainOf(sides, i, i, joined), -(t.width ?? 0), 0) : [];
    });
  });
  return minus(
    plan,
    strips.reduce<PlanePolygon[]>((all, s) => unionAll(all, [s]), []),
  );
}
