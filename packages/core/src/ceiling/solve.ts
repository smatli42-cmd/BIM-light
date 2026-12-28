// Spočítaný podhled (návrh podhledů, kap. 3): plochy úrovní, výška jejich spodního líce a strop nad nimi. Jediné místo,
// odkud plochu podhledu bere kresba, řez, 3D, výměry, objem místnosti i IFC (`regions`).
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  unionAll,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import { boundingStatuses } from '../room/bounding.ts';
import { ceilingHoles } from '../room/floor-openings.ts';
import { roomShape } from '../room/shape.ts';
import type { Room } from '../room/types.ts';
import { facesOver, highestOver, openAt } from './above.ts';
import { ceilingThickness } from './library.ts';
import { levelPlans } from './levels.ts';
import { ringPoints } from './ring.ts';
import { edgesOf, ringsOf, toSegment } from './segments.ts';
import { isDefaultTop, slabAbove } from './structure.ts';
import {
  BASE_LEVEL,
  BASE_LEVEL_NAME,
  MIN_CEILING_DROP,
  type Ceiling,
  type CeilingHeight,
  type CeilingLevel,
  type CeilingType,
} from './types.ts';
import { ON_WALL, withoutCoves } from './walls.ts';
import { lowFronts } from '../wall-front/low.ts';
import { withoutWalls } from '../wall-front/without.ts';

/** Souvislá plocha podhledu v jedné výšce. */
export interface CeilingRegion {
  /** Úroveň podhledu; základní = `base`. */
  readonly levelId: Id;
  readonly polygons: readonly PlanePolygon[];
  /** Spodní (viditelný) a horní líc desek nad ±0,000 (mm). */
  readonly bottom: number;
  readonly top: number;
  readonly type: CeilingType;
}

/** Úroveň s výškou a viditelnou plochou (prázdná = celou ji kryjí jiné úrovně, nebo leží mimo podhled). */
export interface SolvedLevel {
  readonly id: Id;
  /** Null = základní úroveň. */
  readonly level: CeilingLevel | null;
  readonly name: string;
  readonly type: CeilingType;
  /** Půdorys bez ořezu šikminou a otvory ve stropu. */
  readonly plan: readonly PlanePolygon[];
  /** Spodní líc nad ±0,000 (mm). */
  readonly bottom: number;
}

export interface CeilingSolved {
  readonly ceiling: Ceiling;
  readonly type: CeilingType;
  /** Místnost, ve které podhled je (u vlastního obrysu ta, kterou kryje nejvíc); null = mimo místnosti. */
  readonly room: Room | null;
  /** Celý půdorys i s otevřenými kaslíky u stěn, bez ořezu šikminou a otvory ve stropu. */
  readonly plan: readonly PlanePolygon[];
  /** Půdorys desek: bez kaslíků u stěn (záclony, LED u stěny). */
  readonly boards: readonly PlanePolygon[];
  /** Úrovně od základní v pořadí překrytí. */
  readonly levels: readonly SolvedLevel[];
  readonly regions: readonly CeilingRegion[];
  /** Čistá podlaha, spodní líc základní úrovně a strop místnosti nad ±0,000 (mm); od stropu se měří snížení. */
  readonly floor: number;
  readonly bottom: number;
  readonly structure: number;
  /** Strop pro kresbu a kóty: jako `structure`, u podhledu nad ním nejvyšší místo skutečné konstrukce. */
  readonly top: number;
}

export const allCeilings = (m: Model): Ceiling[] => Object.values(m.ceilings);

export const roomFloorLevel = (m: Model, r: Room): number =>
  (m.storeys[r.storeyId]?.elevation ?? 0) + (r.floorOffset ?? 0);

/** Úroveň podlaží nad (bez něj konstrukční výška podlaží). */
function storeyTop(m: Model, storeyId: Id): number {
  try {
    return resolveHeight(m, {
      baseStoreyId: storeyId,
      baseOffset: 0,
      top: { kind: 'storey', storeys: 1, offset: 0 },
    }).top;
  } catch {
    const s = m.storeys[storeyId];
    return s ? s.elevation + s.height : 0;
  }
}

const shapePolys = (s: { outline: PlanePolygon['outer']; holes: PlanePolygon['holes'] }): PlanePolygon[] =>
  s.outline.length ? [{ outer: s.outline, holes: s.holes }] : [];

/** Obrys místnosti pod stropem jako plocha, i nad nízkou předstěnou; neuzavřená místnost = žádná. */
export function roomPolys(m: Model, r: Room): PlanePolygon[] {
  const s = roomShape(withoutWalls(m, lowFronts(m, r)), r);
  return s.state === 'ok' ? shapePolys(s) : [];
}

/** Strop místnosti nad ±0,000: vršek místnosti, u výchozího vršku spodní líc desky nad ní. */
export function roomStructureLevel(m: Model, r: Room): number {
  const floor = roomFloorLevel(m, r);
  let top: number;
  try {
    top = resolveHeight(m, { baseStoreyId: r.storeyId, baseOffset: r.floorOffset ?? 0, top: r.top }).top;
  } catch {
    top = floor + (m.storeys[r.storeyId]?.height ?? 0);
  }
  return isDefaultTop(r.top) ? (slabAbove(m, r, roomPolys(m, r), floor, top) ?? top) : top;
}

const same = (a: VariantRef, b: VariantRef) =>
  a.kind === 'main'
    ? b.kind === 'main'
    : b.kind === 'variant' && a.setId === b.setId && a.variantId === b.variantId;

/** Patří podhled k místnosti (podlaží, varianta a stav jako u stěn, které místnost ohraničují)? */
export const sharesSpace = (
  c: { readonly storeyId: Id; readonly status: Status; readonly variant: VariantRef },
  r: Room,
): boolean =>
  c.storeyId === r.storeyId &&
  boundingStatuses(r.status).includes(c.status) &&
  (c.variant.kind === 'main' || same(c.variant, r.variant));

/** Místnost, kterou plocha kryje nejvíc. */
function roomUnder(m: Model, c: Pick<Ceiling, 'storeyId' | 'status' | 'variant'>, polys: PlanePolygon[]) {
  let best: { room: Room; area: number } | null = null;
  for (const room of Object.values(m.rooms)) {
    if (!sharesSpace(c, room)) continue;
    const area = polygonsArea(intersectPolys(roomPolys(m, room), polys));
    if (area > (best?.area ?? 1)) best = { room, area };
  }
  return best?.room ?? null;
}

/** Podklad výšky: podlaha a strop místnosti, nebo podlaží, když podhled v místnosti není. */
export function ceilingBase(
  m: Model,
  c: Pick<Ceiling, 'storeyId' | 'status' | 'variant'>,
  room: Room | null,
  polys: readonly PlanePolygon[],
): { floor: number; structure: number } {
  if (room) return { floor: roomFloorLevel(m, room), structure: roomStructureLevel(m, room) };
  const floor = m.storeys[c.storeyId]?.elevation ?? 0;
  const top = storeyTop(m, c.storeyId);
  return { floor, structure: slabAbove(m, c, polys, floor, top) ?? top };
}

/** Roh vlastního obrysu na líci stěny zůstane ostrý. */
function onWall(m: Model, c: Ceiling): (p: Vec2) => boolean {
  const edges = Object.values(m.rooms)
    .filter((r) => sharesSpace(c, r))
    .flatMap((r) => ringsOf(roomPolys(m, r)))
    .flatMap(edgesOf);
  return (p) => edges.some((e) => toSegment(p, e) < ON_WALL);
}

/** Který otvor se z plochy vyřízne; výměra pro rozpočet malé otvory nechává zakryté. */
export type KeepHole = (hole: readonly Vec2[]) => boolean;
const every: KeepHole = () => true;

function planOf(m: Model, c: Ceiling, keep: KeepHole): { room: Room | null; plan: PlanePolygon[] } {
  const o = c.outline;
  if (o.kind === 'room') {
    const room = m.rooms[o.roomId] ?? null;
    return { room, plan: room ? roomPolys(m, room) : [] };
  }
  const pts = o.radius ? ringPoints(o, onWall(m, c)) : ringPoints(o);
  const holes = o.holes?.filter(keep);
  const plan = holes?.length ? difference(planePolygon(pts), holes) : planePolygon(pts);
  return { room: roomUnder(m, c, plan), plan };
}

/** Výpočet podhledu; jen s vybranými otvory pro výměry (jinak solvedCeiling, ten je jednou pro model). */
export function solve(m: Model, c: Ceiling, keep: KeepHole = every): CeilingSolved | null {
  const type = m.ceilingTypes[c.typeId];
  if (!type) return null;
  const { room, plan } = planOf(m, c, keep);
  const { floor, structure } = ceilingBase(m, c, room, plan);
  const at = (h: CeilingHeight) => (h.from === 'floor' ? floor + h.value : structure - h.value);
  const extra = c.levels ?? [];
  const boards = withoutCoves(m, c, room, plan);
  const plans = extra.length ? levelPlans(boards, extra) : [boards];
  const levels = [null, ...extra].map((l, i): SolvedLevel => ({
    id: l?.id ?? BASE_LEVEL,
    level: l,
    name: l?.name ?? BASE_LEVEL_NAME,
    type: (l?.typeId && m.ceilingTypes[l.typeId]) || type,
    plan: plans[i] ?? [],
    bottom: at((l ?? c).height),
  }));
  const high = Math.max(...levels.map((l) => l.bottom)) > structure - MIN_CEILING_DROP + 0.5;
  const top = high ? Math.max(structure, highestOver(m, c, plan, floor) ?? structure) : structure;
  const faces = facesOver(m, c, plan, floor);
  const regions = levels.flatMap((l): CeilingRegion[] => {
    if (!l.plan.length) return [];
    const holes = room ? ceilingHoles(m, room, floor, l.bottom).filter(keep) : [];
    const cut = holes.length ? difference(l.plan, holes) : l.plan;
    const polygons = openAt(faces, cut, l.bottom);
    if (!polygons.length) return [];
    return [
      { levelId: l.id, polygons, bottom: l.bottom, top: l.bottom + ceilingThickness(l.type), type: l.type },
    ];
  });
  return {
    ceiling: c,
    type,
    room,
    plan,
    boards,
    levels,
    regions,
    floor,
    bottom: at(c.height),
    structure,
    top,
  };
}

const cache = new WeakMap<Model, Map<Id, CeilingSolved | null>>();

/** Spočítaný podhled modelu (jednou pro model); null = nemá typ. Bez uzavřené místnosti má prázdné `regions`. */
export function solvedCeiling(m: Model, id: Id): CeilingSolved | null {
  const c = m.ceilings[id];
  if (!c) return null;
  const known = cache.get(m) ?? new Map<Id, CeilingSolved | null>();
  cache.set(m, known);
  const hit = known.get(id);
  if (hit !== undefined) return hit;
  const s = solve(m, c);
  known.set(id, s);
  return s;
}

export const solvedCeilings = (m: Model): CeilingSolved[] =>
  allCeilings(m).flatMap((c) => solvedCeiling(m, c.id) ?? []);

/** Viditelná plocha podhledu (mm²). */
export const ceilingArea = (s: CeilingSolved): number =>
  s.regions.reduce((a, r) => a + polygonsArea(r.polygons), 0);

/** Plochy ve stejné výšce a se stejnou skladbou spojené (pravidlo 4: dvě stejné výšky vedle sebe hranu nemají). */
export function mergedRegions(regions: readonly CeilingRegion[]): CeilingRegion[] {
  const out: CeilingRegion[] = [];
  for (const r of regions) {
    const i = out.findIndex((x) => x.type === r.type && Math.abs(x.bottom - r.bottom) < 0.5);
    const same = out[i];
    if (same) out[i] = { ...same, polygons: unionAll(same.polygons, r.polygons) };
    else out.push(r);
  }
  return out;
}
