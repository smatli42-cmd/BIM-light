// Spočítaná místnost (prvky stavby 9, ČSN 73 4301): obrys mezi vnitřními líci stěn včetně omítek,
// ostrovy (sloup, komín, šachta – odečtou se), započítané výklenky, plocha, obvod, výška a objem.
// Dveřní otvor se nepočítá (hranice vede v líci stěny), zařizovací předměty se neodečítají.
// Výsledek se pamatuje pro daný model (data se nemění, každá změna je nový model).
import type { Vec2 } from '../geometry/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { polygonPerimeter, signedArea } from '../slab/geometry.ts';
import { atticArea, atticLimit } from './attic.ts';
import { difference, polygonsArea } from '../covering/polygon.ts';
import { floorHoles } from './floor-openings.ts';
import { roomShape, type RoomShape } from './shape.ts';
import type { Room } from './types.ts';

export interface RoomGeometry extends RoomShape {
  /** Plocha v mm² (obrys minus ostrovy a otvory v podlaze – schodiště, šachta: floor-openings.ts). */
  readonly area: number;
  /** Obvod v mm (obrys i ostrovy). */
  readonly perimeter: number;
  /** Výška místnosti (mm) a objem (mm³). */
  readonly height: number;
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

/** Výška místnosti (mm): od úrovně podlaží k vršku; chyba ve vazbě = konstrukční výška podlaží. */
export function roomHeight(model: Model, r: Room): number {
  try {
    const h = resolveHeight(model, { baseStoreyId: r.storeyId, baseOffset: r.floorOffset ?? 0, top: r.top });
    return h.top - h.bottom;
  } catch {
    return model.storeys[r.storeyId]?.height ?? 0;
  }
}

export function roomGeometry(model: Model, r: Room): RoomGeometry {
  const s = roomShape(model, r);
  const whole = signedArea(s.outline) + s.holes.reduce((a, h) => a + signedArea(h), 0);
  const perimeter = s.outline.length
    ? polygonPerimeter(s.outline) + s.holes.reduce((a, h) => a + polygonPerimeter(h), 0)
    : 0;
  const height = roomHeight(model, r);
  const floor = (model.storeys[r.storeyId]?.elevation ?? 0) + (r.floorOffset ?? 0);
  // Otvor v podlaze (schodiště) do výměry nepatří; vzduch nad ním do objemu ano.
  const open = s.state === 'ok' ? floorHoles(model, r, floor) : [];
  const area = open.length ? polygonsArea(difference([{ outer: s.outline, holes: s.holes }], open)) : whole;
  const a = s.state === 'ok' ? atticArea(model, r, s, floor, height, open) : null;
  if (!a) return { ...s, area, perimeter, height, volume: whole * height, floorArea: area, attic: null };
  const highShare = a.counted > 0 ? Math.min(1, a.high / a.counted) : 0;
  const attic: RoomAttic = {
    lowArea: a.low,
    limit: atticLimit(model),
    highShare,
    lowHeadroom: highShare < 0.5,
    minHeight: a.minHeight,
    limitLines: a.limitLines,
  };
  return { ...s, area: a.counted, perimeter, height, volume: a.volume, floorArea: area, attic };
}
