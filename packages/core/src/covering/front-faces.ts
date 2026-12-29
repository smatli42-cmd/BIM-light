// Povrchy místnosti s předstěnou (docs/navrh-zarizovaci-predmety.md, Z4): stěna za ní zůstává jedna plocha – jako by tu
// předstěna nebyla – a co předstěna zakryje, se z ní odečte. Klíče povrchů a posuny spár stěny se tak nezmění.
import { dist, leftNormal, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roomShape, type RoomShape } from '../room/shape.ts';
import type { Room } from '../room/types.ts';
import { lineIntervals } from '../section/frame.ts';
import { frontDepth, FRONT_FACE, isWallFront, type FrontWall } from '../wall-front/place.ts';
import { withoutWalls } from '../wall-front/without.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { FaceLevel } from './face-level.ts';
import { chords, coveredShape, faceShape, type FaceShape } from './face-shape.ts';
import { loopRuns, type FaceRun } from './faces.ts';
import { v3 } from './frame.ts';
import { planePolygon, polygonsArea, rect } from './polygon.ts';
import type { CoveringSurface } from './surface-types.ts';
import type { FaceOpening } from './wall-surfaces.ts';
import { zoneBandAt, zoneBands, zonesFor } from './zones.ts';

type Loops = Pick<RoomShape, 'outline' | 'holes'>;

/** Předstěna v půdorysu. */
export const frontRings = (m: Model, w: Wall): readonly (readonly Vec2[])[] =>
  wallGeometry(m, w, Number.NEGATIVE_INFINITY).outlines;

/** Jak daleko před lícem se zakrytí zjišťuje (mm). */
const BEFORE = 5;

/**
 * Úseky líců podél obrysu a ostrovů. S předstěnami: stěny z obrysu bez nich, předstěny každá zvlášť, jako by v místnosti
 * byla sama (nižší předstěna v rohu nechá nad sebou kus vyšší).
 */
export function outlineRuns(m: Model, room: Room, g: Loops, walls: readonly Wall[]): FaceRun[] {
  const runs = (model: Model, loops: Loops, ws: readonly Wall[]) =>
    [loops.outline, ...loops.holes].flatMap((loop) => loopRuns(model, ws, loop));
  const own = runs(m, g, walls);
  const ids = new Set(walls.filter(isWallFront).map((w) => w.id));
  const here = new Set(own.map((r) => r.wallId).filter((id) => ids.has(id)));
  if (!here.size) return own;
  const plain = walls.filter((w) => !ids.has(w.id));
  const bare = roomShape(withoutWalls(m, [...ids]), room);
  const alone = (id: string) => {
    if (here.size === 1) return own;
    return runs(
      m,
      roomShape(
        withoutWalls(
          m,
          [...ids].filter((x) => x !== id),
        ),
        room,
      ),
      walls,
    );
  };
  return [
    ...runs(m, bare.state === 'ok' ? bare : g, plain),
    ...[...here].flatMap((id) => alone(id).filter((r) => r.wallId === id)),
  ];
}

/** Předstěny, které stojí před úsekem líce. */
export function frontsBefore(m: Model, run: FaceRun, walls: readonly Wall[]): FrontWall[] {
  const lines = chords(run, -BEFORE);
  return walls
    .filter(isWallFront)
    .filter(
      (w) => w.id !== run.wallId && lines.some((c) => lineIntervals(c.wall.frame, frontRings(m, w)).length),
    );
}

/** Co z líce zakrývají předstěny (rovina líce, mm nad čistou podlahou). */
export const behindFronts = (m: Model, run: FaceRun, fronts: readonly Wall[], floorZ: number): Vec2[][] =>
  fronts.flatMap((w) => {
    const h = wallHeight(m, w);
    return chords(run, -BEFORE).flatMap(({ wall: c }) =>
      lineIntervals(c.frame, frontRings(m, w)).map(([a, b]) =>
        rect(a + c.u0, h.bottom - floorZ, b + c.u0, h.top - floorZ),
      ),
    );
  });

/** Tvar líce úseku bez toho, co z něj zakrývají předstěny. */
export function seenShape(
  m: Model,
  room: Room,
  wall: Wall,
  run: FaceRun,
  level: FaceLevel,
  walls: readonly Wall[],
): FaceShape {
  const cut = behindFronts(m, run, frontsBefore(m, run, walls), level.floorZ);
  return coveredShape(faceShape(m, room, wall, run, level), cut);
}

/**
 * Otvory, jejichž ostění je za předstěnami `cut` vidět (Z4-1): okno za ní má ostění až od její horní hrany, kde je i
 * jeho spodní plocha. Otvor zakrytý celý ostění nemá.
 */
export const seenOpenings = (fos: readonly FaceOpening[], cut: readonly (readonly Vec2[])[]): FaceOpening[] =>
  fos.flatMap((fo) => {
    const tops = cut.flatMap((r) => {
      const [us, vs] = [r.map((p) => p.x), r.map((p) => p.y)];
      const over = Math.min(...us) < fo.u0 + 1 && Math.max(...us) > fo.u1 - 1 && Math.min(...vs) < fo.v0 + 1;
      return over ? [Math.max(...vs)] : [];
    });
    const v0 = Math.max(fo.v0, ...tops);
    return v0 < fo.v1 - 1 ? [v0 > fo.v0 ? { ...fo, v0, front: v0 } : fo] : [];
  });

/** Horní polička předstěny: obkládá se jako spodní plocha ostění, spáry jdou z jejího líce. */
export function frontShelf(
  m: Model,
  room: Room,
  wall: Wall,
  run: FaceRun,
  level: { floorZ: number; roomH: number; runIndex: number },
  shape: FaceShape,
): CoveringSurface[] {
  const top = wallHeight(m, wall).top - level.floorZ;
  const seen = shape.polygons.length > 0 && shape.vt > top - 1 && top < level.roomH - 1;
  if (!isWallFront(wall) || run.side !== FRONT_FACE || !seen) return [];
  const band = zoneBandAt(zoneBands(zonesFor(room, wall.id, run.side), shape.vt), top - 1);
  const [a, b] = [run.at(0).point, run.at(run.length).point];
  const u = norm(sub(b, a));
  const v = leftNormal(u);
  const depth = frontDepth(m, wall);
  const polygons = planePolygon(rect(0, 0, dist(a, b), depth));
  return [
    {
      ...{ id: `${room.id}/shelf/${wall.id}:${run.side}/${level.runIndex}`, roomId: room.id },
      ...{ storeyId: room.storeyId, place: 'jamb', jambPart: 'sill', wallId: wall.id, side: run.side },
      ...{ run: level.runIndex, zone: band?.index ?? 0, typeId: band?.typeId ?? null, polygons },
      jambAt: { u0: 0, u1: run.length, v0: top, v1: top, depth },
      frame: {
        ...{ kind: 'plane', origin: v3(a.x, a.y, level.floorZ + top), u: v3(u.x, u.y, 0) },
        ...{ v: v3(v.x, v.y, 0), normal: v3(0, 0, 1) },
      },
      ...{ area: polygonsArea(polygons), length: 0, openings: [] },
    },
  ];
}
