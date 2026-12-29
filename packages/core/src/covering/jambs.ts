// Ostění otvoru jako malé plochy (prvky stavby 9): boky, nadpraží, parapet (spodní plocha, ne u dveří)
// a u niky dno. Hloubka ostění: nika celá, okno a dveře k rámu, prázdný průchozí otvor do poloviny tloušťky
// stěny. Oblouk, šikmina a ozub: plošky v shaped-jambs.ts.
import { add, dist, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Room } from '../room/types.ts';
import { wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import type { FaceRun } from './faces.ts';
import { verticalPlane, v3, type PlaneFrame } from './frame.ts';
import { clipRect, planePolygon, polygonsArea, rect, type PlanePolygon } from './polygon.ts';
import type { OpeningFace } from '../reveal/face.ts';
import { clipHeight, frontSill, heightsOf, shapedJambs } from './shaped-jambs.ts';
import type { CoveringSurface, JambPart } from './surface-types.ts';
import type { FaceOpening } from './wall-surfaces.ts';
import { zoneBandAt, zoneBands, zonesFor, type ZoneBand } from './zones.ts';

const flat = (origin: Vec2, z: number, u: Vec2, v: Vec2): PlaneFrame => ({
  kind: 'plane',
  origin: v3(origin.x, origin.y, z),
  u: v3(u.x, u.y, 0),
  v: v3(v.x, v.y, 0),
  normal: v3(0, 0, u.x * v.y - u.y * v.x),
});

interface Part {
  readonly part: JambPart;
  readonly frame: PlaneFrame;
  /** Obdélník v rovině (u, v). */
  readonly box: readonly [number, number, number, number];
  /** Svislá část se dělí do zón; vodorovná patří zóně ve výšce `at`. */
  readonly at: number | null;
}

function parts(fo: FaceOpening, run: FaceRun, depth: number, vb: number, vt: number, floorZ: number): Part[] {
  const v0 = Math.max(fo.v0, vb);
  const v1 = Math.min(fo.v1, vt);
  if (v1 - v0 < 1) return [];
  // Otvor, do kterého je dotažená příčka, patří místnosti jen po konec jejího líce.
  const a = run.at(Math.max(0, fo.u0));
  const b = run.at(Math.min(run.length, fo.u1));
  const w = leftNormal(a.dir);
  const len = dist(a.point, b.point);
  const c = norm(sub(b.point, a.point));
  const cw = leftNormal(c);
  const deep = (p: Vec2, n: Vec2) => add(p, mul(n, depth));
  const out: Part[] = [];
  if (fo.u0 > 1)
    out.push({ part: 'left', frame: verticalPlane(a.point, w, floorZ), box: [0, v0, depth, v1], at: null });
  if (fo.u1 < run.length - 1) {
    const wb = leftNormal(b.dir);
    out.push({
      part: 'right',
      frame: verticalPlane(deep(b.point, wb), mul(wb, -1), floorZ),
      box: [0, v0, depth, v1],
      at: null,
    });
  }
  if (fo.v1 < vt - 1) {
    out.push({
      part: 'head',
      frame: flat(deep(a.point, cw), floorZ + fo.v1, c, mul(cw, -1)),
      box: [0, 0, len, depth],
      at: fo.v1 - 1,
    });
  }
  if (fo.v0 > vb + 1)
    out.push({
      part: 'sill',
      frame: flat(a.point, floorZ + fo.v0, c, cw),
      box: [0, 0, len, depth],
      at: fo.v0 + 1,
    });
  if (fo.opening.kind === 'niche') {
    out.push({
      part: 'back',
      frame: verticalPlane(deep(a.point, cw), c, floorZ),
      box: [0, v0, len, v1],
      at: null,
    });
  }
  return out;
}

type JambBase = Omit<CoveringSurface, 'id' | 'typeId' | 'polygons' | 'frame' | 'area'>;

/** Ostění tvarovaného otvoru po ploškách rozdělených do zón a oříznutých stropem; bez `jambAt` – spárořez ze stěny na oblouk nenavazuje. */
function facetSurfaces(
  face: OpeningFace,
  base: JambBase,
  bottom: number,
  bands: readonly ZoneBand[],
  level: { floorZ: number; vb: number; vt: number },
  front?: number,
): CoveringSurface[] {
  // Za předstěnou ostění není: začíná od její horní hrany vlastní spodní plochou (Z4-1).
  const vb = Math.max(level.vb, front ?? level.vb);
  const sill = front === undefined ? [] : frontSill(face, bottom, front + level.floorZ - bottom);
  return [...shapedJambs(face, bottom), ...sill].flatMap((facet, i) => {
    const { part, frame } = facet;
    const [low, high] = heightsOf(facet).map((z) => z - level.floorZ) as [number, number];
    const surface = (b: ZoneBand, polygons: readonly PlanePolygon[]): CoveringSurface => {
      const id = `${base.roomId}/jamb/${base.openingId}/${part}-${i}/${b.index}`;
      const own = { id, zone: b.index, jambPart: part, typeId: b.typeId ?? null };
      return { ...base, ...own, polygons, frame, area: polygonsArea(polygons) };
    };
    if (high - low < 1) {
      // Vodorovná ploška patří zóně, do které míří; nad stropem a v podlaze (spodek dveří) do povrchů nepatří.
      const b = zoneBandAt(bands, part === 'sill' ? low + 1 : low - 1);
      return b && (facet.front || low > vb + 1) && low < level.vt - 1 ? [surface(b, facet.polygons)] : [];
    }
    return bands.flatMap((b) => {
      const [lo, hi] = [Math.max(b.v0, vb), Math.min(b.v1, level.vt)];
      if (Math.min(hi, high) - Math.max(lo, low) < 0.01) return [];
      const polygons = clipHeight(facet, lo + level.floorZ, hi + level.floorZ);
      return polygons.length ? [surface(b, polygons)] : [];
    });
  });
}

/** Plochy ostění otvorů úseku líce, rozdělené do zón stěny. */
export function jambSurfaces(
  model: Model,
  room: Room,
  wall: Wall,
  run: FaceRun,
  level: { floorZ: number; vb: number; vt: number; runIndex: number },
  openings: readonly FaceOpening[],
): CoveringSurface[] {
  const bands = zoneBands(zonesFor(room, wall.id, run.side), level.vt);
  return openings
    .filter((fo) => fo.opening.profile.kind === 'rect')
    .flatMap((fo) => {
      const o = fo.opening;
      // Lichoběžníková stěna: tloušťka v místě otvoru (STAV-steny-tvar).
      const at = fracAt(wall, o.offset + o.width / 2);
      const thickness = wallSection(model, wall, undefined, at).thickness;
      const depth = o.kind === 'niche' ? Math.min(o.depth, thickness) : (fo.face?.depth ?? thickness / 2);
      if (depth < 1) return [];
      const base = {
        roomId: room.id,
        storeyId: room.storeyId,
        place: 'jamb' as const,
        wallId: wall.id,
        side: run.side,
        run: level.runIndex,
        openingId: o.id,
        length: 0,
        openings: [],
      };
      if (fo.face?.shaped)
        return facetSurfaces(fo.face, base, openingLevels(model, o, wall).bottom, bands, level, fo.front);
      const jambAt = { u0: fo.u0, u1: fo.u1, v0: fo.v0, v1: fo.v1, depth };
      return parts(fo, run, depth, level.vb, level.vt, level.floorZ).flatMap((p) => {
        const whole = planePolygon(rect(...p.box));
        const pieces: [ZoneBand | undefined, typeof whole][] =
          p.at === null
            ? bands.map((b) => [b, clipRect(whole, rect(p.box[0] - 1, b.v0, p.box[2] + 1, b.v1))])
            : [[zoneBandAt(bands, p.at), whole]];
        return pieces
          .filter(([b, polys]) => b && polys.length)
          .map(([b, polygons]) => ({
            ...base,
            jambAt,
            id: `${room.id}/jamb/${o.id}/${p.part}/${b?.index ?? 0}`,
            zone: b?.index ?? 0,
            jambPart: p.part,
            typeId: b?.typeId ?? null,
            polygons,
            frame: p.frame,
            area: polygonsArea(polygons),
          }));
      });
    });
}
