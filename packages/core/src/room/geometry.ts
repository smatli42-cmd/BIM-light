// Spočítaná místnost (prvky stavby 9, ČSN 73 4301): obrys mezi vnitřními líci stěn včetně omítek,
// ostrovy (sloup, komín, šachta – odečtou se), započítané výklenky, plocha, obvod, výška a objem.
// Dveřní otvor se nepočítá (hranice vede v líci stěny), zařizovací předměty se neodečítají.
// Výsledek se pamatuje pro daný model (data se nemění, každá změna je nový model).
import type { Vec2 } from '../geometry/index.ts';
import { insidePolys } from '../ceiling/segments.ts';
import { roomHeights } from '../ceiling/zones.ts';
import { countWork } from '../memo/work-counts.ts';
import { frontBodies } from '../wall-front/low.ts';
import type { Model } from '../model/types.ts';
import { polygonPerimeter, signedArea } from '../slab/geometry.ts';
import { ATTIC_CHECK_HEIGHT, atticArea, atticLimit, type AtticArea } from './attic.ts';
import { difference, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { floorHoles } from './floor-openings.ts';
import { hangingVolume } from './hanging-volume.ts';
import { roomShape, type RoomShape } from './shape.ts';
import type { Room } from './types.ts';

export interface RoomGeometry extends RoomShape {
  /** Plocha v mm² (obrys minus ostrovy a otvory v podlaze – schodiště, šachta: floor-openings.ts). */
  readonly area: number;
  /** Obvod v mm (obrys i ostrovy). */
  readonly perimeter: number;
  /** Světlá výška (mm): k podhledu, bez něj ke konstrukci; u více výšek nejmenší. */
  readonly height: number;
  /** Výška ke konstrukci (mm): spodní líc stropní desky, nebo zadaný vršek místnosti. */
  readonly structureHeight: number;
  /** Objem pod podhledem (mm³). */
  readonly volume: number;
  /** Půdorysná plocha podlahy mezi líci (mm²); pod šikmou střechou je `area` jen započítaná část. */
  readonly floorArea: number;
  /** Místnost pod šikmou střechou (ČSN 73 4301), jinak null. */
  readonly attic: RoomAttic | null;
}

export interface RoomAttic {
  /** Nezapočítaná plocha se světlou výškou pod hranicí (mm²). */
  readonly lowArea: number;
  /** Hranice započitatelné světlé výšky (mm, výchozí 1300). */
  readonly limit: number;
  /** Podíl započítané plochy se světlou výškou ≥ 2,30 m (0–1). */
  readonly highShare: number;
  /** Méně než polovina započítané plochy má světlou výšku ≥ 2,30 m (upozornění, nebrání). */
  readonly lowHeadroom: boolean;
  readonly minHeight: number;
  /** Čára hranice v půdorysu (úseky). */
  readonly limitLines: readonly (readonly [Vec2, Vec2])[];
}

/** Světlá výška místnosti (mm): k podhledu, bez něj ke konstrukci (nejmenší z částí, ceiling/zones.ts). */
export const roomHeight = (model: Model, r: Room): number => roomHeights(model, r).clear;

type Part = Omit<AtticArea, 'limitLines'> & { readonly attic: AtticArea | null };

/** Jedna část místnosti pod stejnou výškou: započítaná plocha a objem, pod šikminou podle světlé výšky. */
function partOf(
  model: Model,
  r: Room,
  p: PlanePolygon,
  height: number,
  floor: number,
  open: readonly (readonly Vec2[])[],
): Part {
  const attic = atticArea(model, r, { outline: p.outer, holes: p.holes }, floor, height, open);
  if (attic) return { ...attic, attic };
  const area = polygonsArea(open.length ? difference([p], open) : [p]);
  const high = height >= ATTIC_CHECK_HEIGHT ? area : 0;
  return {
    attic: null,
    counted: area,
    low: 0,
    high,
    volume: polygonsArea([p]) * height,
    minHeight: height,
  };
}

const sum = (parts: readonly Part[], f: (p: Part) => number) => parts.reduce((s, p) => s + f(p), 0);

export function roomGeometry(model: Model, r: Room): RoomGeometry {
  countWork('roomGeometry');
  const s = roomShape(model, r);
  const whole = signedArea(s.outline) + s.holes.reduce((a, h) => a + signedArea(h), 0);
  const perimeter = s.outline.length
    ? polygonPerimeter(s.outline) + s.holes.reduce((a, h) => a + polygonPerimeter(h), 0)
    : 0;
  const { clear: height, structure: structureHeight, zones } = roomHeights(model, r);
  const floor = (model.storeys[r.storeyId]?.elevation ?? 0) + (r.floorOffset ?? 0);
  // Otvor v podlaze (schodiště) do výměry nepatří; vzduch nad ním do objemu ano.
  const open = s.state === 'ok' ? floorHoles(model, r, floor) : [];
  const area = open.length ? polygonsArea(difference([{ outer: s.outline, holes: s.holes }], open)) : whole;
  // Nízká předstěna: podlaha pod ní není, vzduch a strop nad ní k místnosti patří.
  const fronts =
    s.state === 'ok'
      ? frontBodies(model, r, floor, (p) => zones.some((z) => insidePolys(p, z.polygons)))
      : [];
  const gone = [...open, ...fronts.map((f) => f.ring)];
  const above = fronts.reduce((a, f) => a + Math.abs(signedArea(f.ring)), 0);
  const parts = zones.flatMap((z) => z.polygons.map((p) => partOf(model, r, p, z.height, floor, gone)));
  const base = { ...s, perimeter, height, structureHeight, floorArea: area };
  const taken =
    (s.state === 'ok' ? hangingVolume(model, r, s, floor, zones) : 0) +
    fronts.reduce((a, f) => a + f.volume, 0);
  const volume = (zones.length > 1 ? sum(parts, (p) => p.volume) : (whole + above) * height) - taken;
  if (!parts.some((p) => p.attic)) return { ...base, area, volume, attic: null };
  const counted = sum(parts, (p) => p.counted);
  const highShare = counted > 0 ? Math.min(1, sum(parts, (p) => p.high) / counted) : 0;
  const attic: RoomAttic = {
    lowArea: sum(parts, (p) => p.low),
    limit: atticLimit(model),
    highShare,
    lowHeadroom: highShare < 0.5,
    minHeight: Math.min(...parts.map((p) => p.minHeight)),
    limitLines: parts.flatMap((p) => p.attic?.limitLines ?? []),
  };
  return { ...base, area: counted, volume: sum(parts, (p) => p.volume) - taken, attic };
}
