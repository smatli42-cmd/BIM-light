// Spárořez ploch povrchů místnosti (prvky stavby 9): každá plocha s typem s formátem (obklad, dlažba,
// sokl) dostane rozložení dlaždic. Posun počátku je uložený v místnosti logicky (základ 14): klíč
// podlaha / strop / stěna:strana, posun vůči bodu zarovnání – změna stěn a otvorů vše přepočítá.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { CoveringSurface } from './surface-types.ts';
import { roomSurfaces } from './surfaces.ts';
import { regionOriginKey } from './regions.ts';
import { jambOrigin, wrapOrigins } from './tile-links.ts';
import { alignAnchor, tileLayout, type TileLayout } from './tiling.ts';
import type { CoveringType, TileFormat } from './types.ts';

export interface SurfaceTiling {
  readonly surface: CoveringSurface;
  readonly type: CoveringType;
  readonly tile: TileFormat;
  /** Klíč posunu počátku v místnosti (`floor`, `ceiling`, `wallId:strana`, `wallId:strana#plocha`); ostění nemá vlastní. */
  readonly originKey: string | null;
  /** Uložený posun vůči bodu zarovnání (mm, u, v). */
  readonly offset: Vec2;
  readonly layout: TileLayout;
}

const ZERO: Vec2 = { x: 0, y: 0 };
const cache = new WeakMap<Model, Map<string, SurfaceTiling[]>>();

/** Klíč posunu počátku spárořezu plochy (základ 14). */
export function tileOriginKey(s: CoveringSurface): string | null {
  if (s.place === 'floor' || s.place === 'ceiling') return s.place;
  if (s.place === 'wall' && s.wallId && s.side)
    return s.region ? regionOriginKey(s.wallId, s.side, s.region) : `${s.wallId}:${s.side}`;
  return null;
}

/** Typ s formátem dlaždic pro plochu, nebo nic. */
export function tiledType(model: Model, s: CoveringSurface): CoveringType | null {
  const t = s.typeId ? model.coveringTypes[s.typeId] : undefined;
  return t?.tile && t.tile.width > 0 && t.tile.height > 0 ? t : null;
}

/**
 * Formát pro spárořez: u kazetového podhledu je zadaný rastr os profilů (modul) a spára šířka profilu,
 * kazeta je tedy o profil menší a rozteč = rastr. Ostatní druhy beze změny.
 */
export function layoutTile(type: CoveringType): TileFormat | null {
  const t = type.tile;
  if (!t || t.width <= 0 || t.height <= 0) return null;
  if (type.kind !== 'ceiling') return t;
  return { ...t, width: Math.max(1, t.width - t.joint), height: Math.max(1, t.height - t.joint) };
}

type Item = Omit<SurfaceTiling, 'layout'>;

function items(model: Model, room: Room): Item[] {
  return roomSurfaces(model, room).flatMap((surface) => {
    const type = tiledType(model, surface);
    const tile = type && layoutTile(type);
    if (!type || !tile || !surface.polygons.length) return [];
    const originKey = tileOriginKey(surface);
    const offset = (originKey && room.coverings?.tileOrigins?.[originKey]) || ZERO;
    return [{ surface, type, tile, originKey, offset }];
  });
}

/** Stěny s konečným počátkem: vlastní, nebo navázaný přes roh (klíč a posun hlavní stěny – táhne se jím). */
function wallFaces(room: Room, list: readonly Item[]): Map<string, Item & { origin: Vec2; pinned: boolean }> {
  const walls = list
    // Plocha přes zóny má vlastní počátek (nenavazuje přes roh).
    .filter((i) => i.surface.place === 'wall' && !i.surface.region)
    .map((i) => {
      const a = alignAnchor(i.surface.polygons, i.tile);
      return { ...i, typeId: i.type.id, origin: { x: a.x + i.offset.x, y: a.y + i.offset.y } };
    });
  const wrap = room.coverings?.tileWrap ? wrapOrigins(walls) : new Map<string, never>();
  const byId = new Map(walls.map((w) => [w.surface.id, w]));
  return new Map(
    walls.map((w) => {
      const link = wrap.get(w.surface.id);
      const m = link && link.master !== w.surface.id ? byId.get(link.master) : undefined;
      const next = m && link ? { ...w, origin: link.origin, originKey: m.originKey, offset: m.offset } : w;
      return [w.surface.id, { ...next, pinned: !!m }];
    }),
  );
}

/** Ostění navázané na líc stěny (stejná stěna, strana, úsek a zóna). */
function jambTiling(i: Item, walls: ReadonlyMap<string, Item & { origin: Vec2 }>): SurfaceTiling {
  const s = i.surface;
  const wall = [...walls.values()].find(
    (w) =>
      w.surface.wallId === s.wallId &&
      w.surface.side === s.side &&
      w.surface.run === s.run &&
      w.surface.zone === s.zone,
  );
  const link = wall && jambOrigin(s, { ...wall, typeId: wall.type.id }, i.tile);
  if (!link) return { ...i, layout: tileLayout(s.polygons, i.tile, i.offset) };
  return { ...i, tile: link.tile, layout: tileLayout(s.polygons, link.tile, ZERO, link.origin) };
}

function compute(model: Model, room: Room): SurfaceTiling[] {
  const list = items(model, room);
  const walls = wallFaces(room, list);
  return list.map((i) => {
    if (i.surface.place === 'jamb') return jambTiling(i, walls);
    const w = walls.get(i.surface.id);
    if (w?.pinned)
      return {
        ...i,
        originKey: w.originKey,
        offset: w.offset,
        layout: tileLayout(i.surface.polygons, i.tile, w.offset, w.origin),
      };
    return { ...i, layout: tileLayout(i.surface.polygons, i.tile, i.offset) };
  });
}

/** Spárořez všech obkládaných ploch místnosti (pamatuje se pro daný model). */
export function roomTiling(model: Model, room: Room): SurfaceTiling[] {
  const m = cache.get(model) ?? new Map<string, SurfaceTiling[]>();
  cache.set(model, m);
  const hit = m.get(room.id);
  if (hit) return hit;
  const out = compute(model, room);
  m.set(room.id, out);
  return out;
}

export interface TileCount {
  readonly typeId: string;
  readonly whole: number;
  readonly cut: number;
  readonly narrow: number;
  /** Plocha obkladu (mm²). */
  readonly area: number;
}

/** Počty dlaždic místnosti po typech (každý odřez = jedna dlaždice, odřezy se znovu nepoužívají). */
export function tileCounts(list: readonly SurfaceTiling[]): TileCount[] {
  const out = new Map<string, { whole: number; cut: number; narrow: number; area: number }>();
  for (const t of list) {
    const c = out.get(t.type.id) ?? { whole: 0, cut: 0, narrow: 0, area: 0 };
    out.set(t.type.id, {
      whole: c.whole + t.layout.whole,
      cut: c.cut + t.layout.cut,
      narrow: c.narrow + t.layout.narrow,
      area: c.area + t.surface.area,
    });
  }
  return [...out].map(([typeId, c]) => ({ typeId, ...c }));
}

/** Celkem dlaždic s prořezem (%), zaokrouhleno nahoru na celé kusy. */
export const withWaste = (pieces: number, wastePercent: number): number =>
  pieces ? Math.ceil(pieces * (1 + wastePercent / 100) - 1e-9) : 0;
