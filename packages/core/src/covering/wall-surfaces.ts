// Plochy líce stěny v místnosti (prvky stavby 9): úsek líce rozvinutý do roviny (u po líci, v výška nad
// čistou podlahou), minus otvory (2D rozdíl), rozdělený na výškové zóny. Ostění otvorů přidá `jambs.ts`.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointAtStation } from '../opening/along.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { boundingStatuses } from '../room/bounding.ts';
import type { Room } from '../room/types.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { FaceRun } from './faces.ts';
import { withFloor, type SurfaceFrame } from './frame.ts';
import { clipRect, difference, planePolygon, polygonsArea, rect, type PlanePolygon } from './polygon.ts';
import { regionSpan, regionsFor } from './regions.ts';
import type { CoveringSurface } from './surface-types.ts';
import { zoneBands, zonesFor } from './zones.ts';
import { fracAt } from '../wall/taper.ts';

/** Otvor promítnutý do roviny úseku líce. */
export interface FaceOpening {
  readonly opening: Opening;
  /** Rozsah u a v (v nad čistou podlahou). */
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
  /** Obrys otvoru v rovině (u, v). */
  readonly outline: readonly Vec2[];
}

/** Svislý rozsah líce stěny nad čistou podlahou, oříznutý výškou místnosti. */
export function faceHeights(model: Model, wall: Wall, floorZ: number, roomH: number) {
  try {
    const h = wallHeight(model, wall);
    return { vb: Math.max(0, h.bottom - floorZ), vt: Math.min(roomH, h.top - floorZ) };
  } catch {
    return { vb: 0, vt: roomH };
  }
}

/** Otvory stěny, které líc úseku protínají (průchozí; nika jen ze stejné strany). */
export function faceOpenings(
  model: Model,
  room: Room,
  wall: Wall,
  run: FaceRun,
  floorZ: number,
): FaceOpening[] {
  if (run.side !== 'ref' && run.side !== 'opp') return [];
  const statuses = boundingStatuses(room.status);
  const side = run.side;
  const face = (s: number) => wallSection(model, wall, undefined, fracAt(wall, s)).faces[side];
  return openingsOf(model, wall.id)
    .filter((o) => statuses.includes(o.status) && (o.kind === 'through' || o.side === run.side))
    .flatMap((o) => {
      const lv = openingLevels(model, o, wall);
      const v0 = lv.bottom - floorZ;
      const v1 = lv.top - floorZ;
      const uAt = (s: number) => run.uOf(pointAtStation(wall.path, s, face(s)));
      const ua = uAt(o.offset);
      const ub = uAt(o.offset + o.width);
      const [u0, u1] = ua <= ub ? [ua, ub] : [ub, ua];
      if (u1 <= 1 || u0 >= run.length - 1) return [];
      const outline =
        o.profile.kind === 'polygon'
          ? o.profile.points.map((p) => ({ x: uAt(o.offset + p.x), y: v0 + p.y }))
          : rect(u0, v0, u1, v1);
      return [{ opening: o, u0, u1, v0, v1, outline }];
    });
}

/** Otvory v obdélníku (plocha pro pravidlo odečtu) a šířka otvorů u spodní hrany v rozsahu u0–u1 (dveře – sokl). */
function openingShares(
  openings: readonly FaceOpening[],
  box: Vec2[],
  bottom: number,
  u0: number,
  u1: number,
) {
  const cut = openings
    .map((o) => ({ openingId: o.opening.id, area: polygonsArea(clipRect(planePolygon(o.outline), box)) }))
    .filter((o) => o.area > 1);
  const doors = openings
    .filter((o) => o.v0 <= bottom + 1 && o.v1 > bottom)
    .reduce((s, o) => s + Math.max(0, Math.min(o.u1, u1) - Math.max(o.u0, u0)), 0);
  return { cut, doors };
}

interface FaceCtx {
  readonly room: Room;
  readonly wall: Wall;
  readonly run: FaceRun;
  readonly runIndex: number;
  readonly frame: SurfaceFrame;
  readonly openings: readonly FaceOpening[];
}

/** Plocha líce s obrysem `polygons` (zóna nebo plocha přes zóny). */
function faceSurface(
  c: FaceCtx,
  key: { suffix: string | number; zone?: number; region?: string; typeId: Id | null },
  polygons: PlanePolygon[],
  box: { rect: Vec2[]; bottom: number; u0: number; u1: number; covered: number },
): CoveringSurface {
  const { cut, doors } = openingShares(c.openings, box.rect, box.bottom, box.u0, box.u1);
  return {
    id: `${c.room.id}/wall/${c.wall.id}:${c.run.side}/${c.runIndex}/${key.suffix}`,
    roomId: c.room.id,
    storeyId: c.room.storeyId,
    place: 'wall' as const,
    wallId: c.wall.id,
    side: c.run.side,
    run: c.runIndex,
    faceLength: c.run.length,
    ...(key.zone !== undefined && { zone: key.zone }),
    ...(key.region !== undefined && { region: key.region }),
    typeId: key.typeId,
    polygons,
    frame: c.frame,
    area: polygonsArea(polygons),
    length: Math.max(0, box.u1 - box.u0 - doors - box.covered),
    openings: cut,
  };
}

/** Plochy přes zóny na úseku (v pořadí, pozdější nahoře) s obdélníkem v rovině líce. */
function runRegions(room: Room, wall: Wall, run: FaceRun, runIndex: number, vt: number) {
  return regionsFor(room, wall.id, run.side)
    .filter((r) => (r.run ?? 0) === runIndex)
    .flatMap((region) => {
      const span = regionSpan(region, run.length, vt);
      return span ? [{ region, span, rect: rect(span.u0, span.v0, span.u1, span.v1) }] : [];
    });
}

/** Šířka ploch přes zóny, které zakrývají spodní hranu pásu (sokl tam není). */
const coveredAt = (regions: ReturnType<typeof runRegions>, bottom: number) =>
  regions
    .filter((r) => r.span.v0 <= bottom + 1 && r.span.v1 > bottom + 1)
    .reduce((s, r) => s + r.span.u1 - r.span.u0, 0);

/**
 * Plochy úseku líce: obdélník u × v minus otvory, rozdělený do výškových zón; plochy přes zóny (svislé
 * dělení, obdélník) se ze zón vyříznou a jsou samostatné plochy s vlastním typem a spárořezem.
 */
export function wallFaceSurfaces(
  model: Model,
  room: Room,
  wall: Wall,
  run: FaceRun,
  runIndex: number,
  level: { floorZ: number; roomH: number },
  openings: readonly FaceOpening[],
): CoveringSurface[] {
  const { vb, vt } = faceHeights(model, wall, level.floorZ, level.roomH);
  if (vt - vb < 1 || run.length < 1) return [];
  const net = difference(
    planePolygon(rect(0, vb, run.length, vt)),
    openings.map((o) => o.outline),
  );
  const c: FaceCtx = { room, wall, run, runIndex, frame: withFloor(run.frame, level.floorZ), openings };
  const regions = runRegions(room, wall, run, runIndex, vt);
  const zones = zoneBands(zonesFor(room, wall.id, run.side), vt)
    .filter((b) => b.v1 > vb)
    .flatMap((b) => {
      const bottom = Math.max(b.v0, vb);
      const band = rect(-1, bottom, run.length + 1, b.v1);
      const clipped = clipRect(net, band);
      const polygons = regions.length
        ? difference(
            clipped,
            regions.map((r) => r.rect),
          )
        : clipped;
      if (!polygons.length) return [];
      const box = { rect: band, bottom, u0: 0, u1: run.length, covered: coveredAt(regions, bottom) };
      return [faceSurface(c, { suffix: b.index, zone: b.index, typeId: b.typeId }, polygons, box)];
    });
  const own = regions.flatMap((r, i) => {
    const above = regions.slice(i + 1).map((x) => x.rect);
    const clipped = clipRect(net, r.rect);
    const polygons = above.length ? difference(clipped, above) : clipped;
    if (!polygons.length) return [];
    const bottom = Math.max(r.span.v0, vb);
    const box = { rect: r.rect, bottom, u0: r.span.u0, u1: r.span.u1, covered: 0 };
    const key = { suffix: `r:${r.region.id}`, region: r.region.id, typeId: r.region.typeId };
    return [faceSurface(c, key, polygons, box)];
  });
  return [...zones, ...own];
}
