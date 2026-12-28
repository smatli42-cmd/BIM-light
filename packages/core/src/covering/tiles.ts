// Spárořez ploch povrchů místnosti (prvky stavby 9): každá plocha s typem s formátem (obklad, dlažba,
// sokl) dostane rozložení dlaždic. Posun počátku je uložený v místnosti logicky (základ 14): klíč
// podlaha / strop / stěna:strana, posun vůči bodu zarovnání – změna stěn a otvorů vše přepočítá.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { CoveringSurface } from './surface-types.ts';
import { finishModel } from './finish-model.ts';
import { roomSurfaces } from './surfaces.ts';
import { partOriginKey } from '../division/data.ts';
import { polygonsArea, type PlanePolygon } from './polygon.ts';
import { linkFronts, onFront, type TiledWall } from './front-tiles.ts';
import { jambOrigin, wrapOrigins } from './tile-links.ts';
import { partId, partKey, surfaceParts } from './tile-parts.ts';
import { alignAnchor, bounds, tileLayout, type TileLayout } from './tiling.ts';
import { coveringTile } from './look.ts';
import type { CoveringType, TileFormat } from './types.ts';

export interface SurfaceTiling {
  readonly surface: CoveringSurface;
  readonly type: CoveringType;
  readonly tile: TileFormat;
  /**
   * Klíč posunu počátku v místnosti (`floor`, `ceiling`, část líce `wallId:strana/r0z1p0`, část plochy
   * `wallId:strana#plocha/p0`; se spárami přes roh klíč hlavní stěny `wallId:strana`); ostění nemá vlastní.
   */
  readonly originKey: string | null;
  /** Část plochy s vlastním počátkem (rozhodnutí uživatele 2026-12-07 / 2) a její obrys. */
  readonly part?: string;
  readonly polygons: readonly PlanePolygon[];
  /** Uložený posun vůči bodu zarovnání (mm, u, v). */
  readonly offset: Vec2;
  readonly layout: TileLayout;
}

const ZERO: Vec2 = { x: 0, y: 0 };
const cache = new WeakMap<Model, Map<string, SurfaceTiling[]>>();

/** Klíč posunu počátku spárořezu plochy (základ 14). */
export function tileOriginKey(s: CoveringSurface): string | null {
  if (s.place === 'floor' || s.place === 'ceiling')
    return s.region ? partOriginKey(s.place, s.region) : s.place;
  if (s.place === 'wall' && s.wallId && s.side)
    return s.region ? partOriginKey(`${s.wallId}:${s.side}`, s.region) : `${s.wallId}:${s.side}`;
  return null;
}

/** Typ s formátem dlaždic pro plochu, nebo nic. */
export function tiledType(model: Model, s: CoveringSurface): CoveringType | null {
  const t = s.typeId ? model.coveringTypes[s.typeId] : undefined;
  return t && coveringTile(model, t) ? t : null;
}

/**
 * Formát pro spárořez: u kazetového podhledu je zadaný rastr os profilů (modul) a spára šířka profilu,
 * kazeta je tedy o profil menší a rozteč = rastr. Ostatní druhy beze změny.
 */
export function layoutTile(model: Model, type: CoveringType): TileFormat | null {
  const t = coveringTile(model, type);
  if (!t) return null;
  if (type.kind !== 'ceiling') return t;
  return { ...t, width: Math.max(1, t.width - t.joint), height: Math.max(1, t.height - t.joint) };
}

type Item = Omit<SurfaceTiling, 'layout'> & { readonly key: string };

/**
 * Plochy se spárořezem po částech: líc stěny (bez spár přes roh) a plocha přes zóny se rozpadnou na
 * souvislé části s vlastním klíčem; posun části, jinak posun líce / plochy, jinak žádný.
 */
function items(model: Model, room: Room): Item[] {
  const own = room.coverings?.tileOrigins ?? {};
  const wrap = !!room.coverings?.tileWrap;
  return roomSurfaces(model, room).flatMap((surface) => {
    const type = tiledType(model, surface);
    const tile = type && layoutTile(model, type);
    if (!type || !tile || !surface.polygons.length) return [];
    const base = tileOriginKey(surface);
    const split = surface.place === 'wall' && !!base && (!wrap || !!surface.region);
    const parts = split ? surfaceParts(surface.polygons) : [surface.polygons];
    return parts.map((polygons, k) => {
      const part = split ? partId(surface, k) : undefined;
      const originKey = base && part ? partKey(base, part) : base;
      const offset = (originKey && own[originKey]) || (base && own[base]) || ZERO;
      const key = part ? `${surface.id}~${part}` : surface.id;
      return { surface, type, tile, originKey, offset, polygons, key, ...(part && { part }) };
    });
  });
}

/** Stěny s konečným počátkem: vlastní, nebo navázaný přes roh (klíč a posun hlavní stěny – táhne se jím). */
function wallFaces(model: Model, room: Room, list: readonly Item[]): ReadonlyMap<string, TiledWall> {
  const walls = list
    // Plocha přes zóny má vlastní počátek (nenavazuje přes roh).
    .filter((i) => i.surface.place === 'wall' && !i.surface.region)
    .map((i) => {
      const a = alignAnchor(i.polygons, i.tile);
      return { ...i, typeId: i.type.id, origin: { x: a.x + i.offset.x, y: a.y + i.offset.y } };
    });
  // Spáry přes roh: líc se nedělí na části (klíč = id plochy).
  const wrap = room.coverings?.tileWrap
    ? wrapOrigins(walls.filter((w) => !onFront(model, w.surface)))
    : new Map<string, never>();
  const byId = new Map(walls.map((w) => [w.key, w]));
  const own = new Map(
    walls.map((w) => {
      const link = wrap.get(w.key);
      const m = link && link.master !== w.key ? byId.get(link.master) : undefined;
      const next = m && link ? { ...w, origin: link.origin, originKey: m.originKey, offset: m.offset } : w;
      return [w.key, { ...next, pinned: !!m }];
    }),
  );
  return linkFronts(model, own);
}

/** Vzdálenost bodu od obálky části. */
function gap(polys: readonly PlanePolygon[], p: Vec2): number {
  const b = bounds(polys);
  return Math.hypot(Math.max(b.u0 - p.x, 0, p.x - b.u1), Math.max(b.v0 - p.y, 0, p.y - b.v1));
}

/** Bod líce u hrany ostění (levé u u0, pravé u u1, nadpraží nahoře, parapet dole). */
function jambEdge(s: CoveringSurface): Vec2 | null {
  const at = s.jambAt;
  if (!at) return null;
  const u1 = at.u1 ?? at.u0;
  const um = (at.u0 + u1) / 2;
  const vm = (at.v0 + at.v1) / 2;
  if (s.jambPart === 'left') return { x: at.u0, y: vm };
  if (s.jambPart === 'right') return { x: u1, y: vm };
  if (s.jambPart === 'head') return { x: um, y: at.v1 };
  return { x: um, y: at.v0 };
}

/** Ostění navázané na líc stěny (stejná stěna, strana, úsek a zóna; část líce u hrany ostění). */
function jambTiling(i: Item, walls: ReadonlyMap<string, TiledWall>): SurfaceTiling {
  const s = i.surface;
  const edge = jambEdge(s);
  const same = [...walls.values()].filter(
    (w) =>
      w.surface.wallId === s.wallId &&
      w.surface.side === s.side &&
      w.surface.run === s.run &&
      w.surface.zone === s.zone,
  );
  const wall = edge ? same.sort((a, b) => gap(a.polygons, edge) - gap(b.polygons, edge))[0] : same[0];
  const link = wall && jambOrigin(s, { ...wall, typeId: wall.type.id }, i.tile);
  if (!link) return { ...i, layout: tileLayout(i.polygons, i.tile, i.offset) };
  return { ...i, tile: link.tile, layout: tileLayout(i.polygons, link.tile, ZERO, link.origin) };
}

function compute(model: Model, room: Room): SurfaceTiling[] {
  const list = items(model, room);
  const walls = wallFaces(model, room, list);
  return list.map(({ key, ...i }) => {
    if (i.surface.place === 'jamb') return jambTiling({ key, ...i }, walls);
    const w = walls.get(key);
    if (w?.pinned)
      return {
        ...i,
        originKey: w.originKey,
        offset: w.offset,
        layout: tileLayout(i.polygons, i.tile, w.offset, w.origin),
      };
    return { ...i, layout: tileLayout(i.polygons, i.tile, i.offset) };
  });
}

/** Spárořez všech obkládaných ploch místnosti (pamatuje se, dokud se nezmění stavba nebo povrchy). */
export function roomTiling(given: Model, room: Room): SurfaceTiling[] {
  const model = finishModel(given);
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
      // Líc rozdělený otvorem má víc částí: každá přičte jen svou plochu.
      area: c.area + polygonsArea(t.polygons),
    });
  }
  return [...out].map(([typeId, c]) => ({ typeId, ...c }));
}

/** Celkem dlaždic s prořezem (%), zaokrouhleno nahoru na celé kusy. */
export const withWaste = (pieces: number, wastePercent: number): number =>
  pieces ? Math.ceil(pieces * (1 + wastePercent / 100) - 1e-9) : 0;
