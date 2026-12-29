// Plochy líce stěny v místnosti (prvky stavby 9): úsek líce rozvinutý do roviny (u po líci, v výška nad
// čistou podlahou), minus otvory (2D rozdíl), rozdělený na výškové zóny. Ostění otvorů přidá `jambs.ts`.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointAtStation } from '../opening/along.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { openingFace, type OpeningFace } from '../reveal/face.ts';
import { NO_INSET } from '../reveal/stack.ts';
import { boundingStatuses } from '../room/bounding.ts';
import type { Room } from '../room/types.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { FaceShape } from './face-shape.ts';
import type { FaceRun } from './faces.ts';
import { withFloor, type SurfaceFrame } from './frame.ts';
import {
  clipRect,
  difference,
  planePolygon,
  polygonsArea,
  rect,
  unionAll,
  type PlanePolygon,
} from './polygon.ts';
import type { CoveringSurface } from './surface-types.ts';
import { skirtingGaps, takenFromSkirting, type NoFloor } from './no-floor.ts';
import { zoneBands, zonesFor } from './zones.ts';
import { fracAt } from '../wall/taper.ts';
import { tileRing, type CellRect } from '../division/cells.ts';
import { rowSpan } from '../division/tiles.ts';
import { divisionFor } from '../division/data.ts';
import { openingRefs } from '../division/refs.ts';
import {
  otherRects,
  ownedRects,
  partRects,
  partsOn,
  rectsBox,
  runLayout,
  type RunLayout,
} from '../division/layout.ts';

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
  /** Světlost v líci a hloubka k rámu; nika = null. */
  readonly face: OpeningFace | null;
  /** Horní hrana předstěny, která zakrývá spodek otvoru (Z4-1): ostění začíná až na ní. */
  readonly front?: number;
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
      // Omítka zalomená do ostění otvor zmenší (O1); otvor vlastního tvaru bez okna ostění nemá.
      const own = o.profile.kind === 'rect' ? openingFace(model, o, wall, side) : null;
      const { side: d, top, bottom } = own?.inset ?? NO_INSET;
      const v0 = lv.bottom - floorZ + bottom;
      const v1 = lv.top - floorZ - top;
      const uAt = (s: number) => run.uOf(pointAtStation(wall.path, s, face(s)));
      const ua = uAt(o.offset + d);
      const ub = uAt(o.offset + o.width - d);
      const [u0, u1] = ua <= ub ? [ua, ub] : [ub, ua];
      if (u1 <= 1 || u0 >= run.length - 1) return [];
      const outline =
        o.profile.kind === 'polygon'
          ? o.profile.points.map((p) => ({ x: uAt(o.offset + p.x), y: v0 + p.y }))
          : own?.shaped
            ? own.outline.map((p) => ({ x: uAt(p.x), y: lv.bottom - floorZ + p.y }))
            : rect(u0, v0, u1, v1);
      return [{ opening: o, u0, u1, v0, v1, outline, face: own }];
    });
}

/** Výřez plochy v rovině líce: obdélník, co z něj zakrývají jiné plochy, a zakryté úseky spodní hrany. */
interface FaceBox {
  readonly rect: Vec2[];
  readonly bottom: number;
  readonly u0: number;
  readonly u1: number;
  /** Obdélníky ploch, které leží nad touto (otvor v nich se tu neodečítá). */
  readonly minus: readonly Vec2[][];
  /** Úseky spodní hrany zakryté jinou plochou (sokl tam není). */
  readonly covered: readonly (readonly [number, number])[];
}

/** Délka sjednocení úseků oříznutých na u0–u1. */
function unionLength(spans: readonly (readonly [number, number])[], u0: number, u1: number): number {
  const xs = spans
    .map(([a, b]) => [Math.max(a, u0), Math.min(b, u1)] as const)
    .filter(([a, b]) => b > a)
    .sort((p, q) => p[0] - q[0]);
  let sum = 0;
  let end = -Infinity;
  for (const [a, b] of xs) {
    if (b <= end) continue;
    sum += b - Math.max(a, end);
    end = b;
  }
  return sum;
}

/** Otvory ve výřezu (plocha pro pravidlo odečtu) a délka spodní hrany bez dveří a zakrytých úseků (sokl). */
function openingShares(openings: readonly FaceOpening[], box: FaceBox) {
  const cut = openings
    .map((o) => {
      const inBox = clipRect(planePolygon(o.outline), box.rect);
      const own = box.minus.length ? difference(inBox, box.minus) : inBox;
      return { openingId: o.opening.id, area: polygonsArea(own) };
    })
    .filter((o) => o.area > 1);
  const doors = openings
    .filter((o) => o.v0 <= box.bottom + 1 && o.v1 > box.bottom)
    .map((o) => [o.u0, o.u1] as const);
  const length = box.u1 - box.u0 - unionLength([...doors, ...box.covered], box.u0, box.u1);
  return { cut, length: Math.max(0, length) };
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
  box: FaceBox,
): CoveringSurface {
  const { cut, length } = openingShares(c.openings, box);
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
    length,
    openings: cut,
  };
}

const toRing = (r: CellRect): Vec2[] => [...tileRing(r)];

/** Úseky políček, které zakrývají spodní hranu pásu ve výšce `bottom` (sokl tam není). */
const coveredAt = (rs: readonly CellRect[], bottom: number) =>
  rs.flatMap((r) => {
    const s = rowSpan(r, bottom + 1);
    return s ? [s] : [];
  });

/** Plochy dílů dělení: obálka dílu ořízne líc, políčka jiných dílů v obálce se odečtou (L, U). */
function partSurfaces(
  c: FaceCtx,
  div: ReturnType<typeof divisionFor>,
  l: RunLayout,
  net: PlanePolygon[],
  vb: number,
): CoveringSurface[] {
  return partsOn(div, l).flatMap((part) => {
    const bb = rectsBox(partRects(l, part.id));
    if (!bb) return [];
    const others = otherRects(l, part.id).filter(
      (r) => r.u1 > bb.u0 && r.u0 < bb.u1 && r.v1 > bb.v0 && r.v0 < bb.v1,
    );
    const minus = others.map(toRing);
    const clipped = clipRect(net, toRing(bb));
    const polygons = minus.length ? difference(clipped, minus) : clipped;
    if (!polygons.length) return [];
    const bottom = Math.max(bb.v0, vb);
    const box = { rect: toRing(bb), bottom, u0: bb.u0, u1: bb.u1, minus, covered: coveredAt(others, bottom) };
    const key = { suffix: `r:${part.id}`, region: part.id, typeId: part.typeId };
    return [faceSurface(c, key, polygons, box)];
  });
}

/**
 * Plochy úseku líce: tvar líce (face-shape.ts, pod šikminou seříznutý) minus otvory, rozdělený do výškových zón; díly dělení ploch (čáry
 * a sloučené buňky, `division/`) se ze zón vyříznou a jsou samostatné plochy s vlastním typem a spárořezem.
 */
export function wallFaceSurfaces(
  room: Room,
  wall: Wall,
  run: FaceRun,
  runIndex: number,
  floorZ: number,
  shape: FaceShape,
  openings: readonly FaceOpening[],
  noFloor: NoFloor = { spans: [], skirting: () => false },
): CoveringSurface[] {
  const { vb, vt } = shape;
  if (vt - vb < 1 || run.length < 1) return [];
  const net = difference(
    shape.polygons,
    openings.map((o) => o.outline),
  );
  const c: FaceCtx = { room, wall, run, runIndex, frame: withFloor(run.frame, floorZ), openings };
  const bands = zoneBands(zonesFor(room, wall.id, run.side), vt).filter((b) => b.v1 > vb);
  const div = divisionFor(room, wall.id, run.side);
  const ext = { length: run.length, vb, vt, bands, ...(openings.length && { refs: openingRefs(openings) }) };
  const l = div.parts.length ? runLayout(div, runIndex, ext) : null;
  const owned = l ? ownedRects(l) : [];
  const zones = bands.flatMap((b, i) => {
    const bottom = Math.max(b.v0, vb);
    const band = rect(-1, bottom, run.length + 1, b.v1);
    const gaps = skirtingGaps(b, noFloor);
    const clipped = unionAll(clipRect(net, band), takenFromSkirting(net, bands, i, vb, noFloor));
    const minus = [...owned.map(toRing), ...gaps.map(([u0, u1]) => rect(u0, bottom - 1, u1, b.v1 + 1))];
    const polygons = minus.length ? difference(clipped, minus) : clipped;
    if (!polygons.length) return [];
    const covered = [...coveredAt(owned, bottom), ...gaps];
    const box = { rect: band, bottom, u0: 0, u1: run.length, minus, covered };
    return [faceSurface(c, { suffix: b.index, zone: b.index, typeId: b.typeId }, polygons, box)];
  });
  const own = l ? partSurfaces(c, div, l, net, vb) : [];
  return [...zones, ...own];
}
