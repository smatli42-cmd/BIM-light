// Volba napojení konce stěny (hlášení uživatele 2026-11-29, Ardit „Napojení“ u konce stěny): Automaticky
// (podle priorit), Pokos, Na tupo (druhá stěna průběžná), Průběžně (tato stěna průběžná), Bez napojení.
// Uloženo ve vztahu napojení (základ 24); Pokos / Na tupo / Průběžně jen v rohu L dvou stěn.
import { usableModel } from '../draw-guard/drawable.ts';
import type { PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { WallConnection } from '../relation/types.ts';
import { connectionsOf, endToType, getWall, sidesFor, typeToEnd } from '../wall/queries.ts';
import { armOf } from './frame.ts';
import { isCollinear } from './multi.ts';

export type EndJoinStyle = 'auto' | 'miter' | 'butt' | 'through' | 'none';
export const END_JOIN_STYLES: readonly EndJoinStyle[] = ['auto', 'miter', 'butt', 'through', 'none'];
export const END_JOIN_LABELS: Readonly<Record<EndJoinStyle, string>> = {
  auto: 'Automaticky',
  miter: 'Pokos',
  butt: 'Na tupo',
  through: 'Průběžně',
  none: 'Bez napojení',
};

export interface EndJoinInfo {
  /** Vztahy na konci stěny (i vypnuté). */
  readonly connections: readonly WallConnection[];
  /** Roh L: jediný vztah konec–konec se stěnou, která není v přímce. */
  readonly corner: WallConnection | null;
  readonly otherWallId: Id | null;
  readonly style: EndJoinStyle;
  /** Volby, které na tomto konci dávají smysl (bez napojení žádné). */
  readonly allowed: readonly EndJoinStyle[];
}

const connsAtEnd = (m: Model, wallId: Id, end: PathEnd) =>
  connectionsOf(m, wallId).filter((c) => sidesFor(c, wallId).own.at === endToType(end));

function cornerOf(m: Model, wallId: Id, end: PathEnd, here: readonly WallConnection[]) {
  if (here.length !== 1) return null;
  const c = here[0] as WallConnection;
  const other = sidesFor(c, wallId).other;
  const oe = typeToEnd(other.at);
  if (!oe || !m.elements[other.wallId]) return null;
  if (connsAtEnd(m, other.wallId, oe).length !== 1) return null;
  const a = armOf(m, getWall(m, wallId), end);
  const b = armOf(m, getWall(m, other.wallId), oe);
  return isCollinear(a, b) ? null : c;
}

/** Styl, který vztah vyjadřuje z pohledu stěny `wallId`. */
export function styleFor(c: WallConnection, wallId: Id): EndJoinStyle {
  if (c.noJoin) return 'none';
  if (c.joinStyle === 'miter') return 'miter';
  if (c.joinStyle === 'butt') return (c.throughWallId ?? c.relating.wallId) === wallId ? 'through' : 'butt';
  return 'auto';
}

/** Volba napojení na konci stěny. */
export function endJoinInfo(input: Model, wallId: Id, end: PathEnd): EndJoinInfo {
  // Stěna, kterou nejde spočítat (revize 67-1), ani její napojení se do voleb nepočítají.
  const m = usableModel(input);
  const here = connsAtEnd(m, wallId, end);
  const corner = cornerOf(m, wallId, end, here);
  const first = here[0];
  return {
    connections: here,
    corner,
    otherWallId: corner ? sidesFor(corner, wallId).other.wallId : null,
    style: corner ? styleFor(corner, wallId) : first?.noJoin ? 'none' : 'auto',
    allowed: corner ? END_JOIN_STYLES : here.length ? ['auto', 'none'] : [],
  };
}

/** Vztah s nastaveným stylem z pohledu stěny `wallId` (pole stylu se nastaví znovu). */
export function withStyle(c: WallConnection, wallId: Id, style: EndJoinStyle): WallConnection {
  const { noJoin: _n, joinStyle: _j, throughWallId: _t, ...rest } = c;
  const other = sidesFor(c, wallId).other.wallId;
  if (style === 'none') return { ...rest, noJoin: true };
  if (style === 'miter') return { ...rest, joinStyle: 'miter' };
  if (style === 'butt') return { ...rest, joinStyle: 'butt', throughWallId: other };
  if (style === 'through') return { ...rest, joinStyle: 'butt', throughWallId: wallId };
  return rest;
}
