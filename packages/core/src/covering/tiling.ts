// Spárořez plochy povrchu (prvky stavby 9): mřížka formátu a spáry v rovině plochy (u, v) od počátku podle
// zarovnání (od rohu / na střed / na osu spáry) + uložený posun, s vazbou řad (na střih / na půl / na
// třetinu) a natočením kolem počátku, oříznutá na obrys plochy minus otvory. Výsledek: celé kusy, odřezy
// s rozměry, upozornění na úzké řezy a spáry jako úsečky (osy spár). Natočená mřížka se počítá v rovině
// otočené zpět (dlaždice jsou tam osově rovnoběžné) a výsledek se otočí (`tile-frame.ts`).
import type { Vec2 } from '../geometry/index.ts';
import type { Segment } from './clip-line.ts';
import { type PlanePolygon } from './polygon.ts';
import { rotateAbout, rotatePolygon, tileAngle } from './tile-frame.ts';
import { gridOf, jointsOf, piecesOf, type TilePiece } from './tile-grid.ts';
import type { TileFormat } from './types.ts';

export { narrowLimit, type TilePiece } from './tile-grid.ts';

export interface TileLayout {
  /** Bod zarovnání (roh obálky plochy, nebo její střed) a skutečný počátek mřížky = bod + posun. */
  readonly anchor: Vec2;
  readonly origin: Vec2;
  /**
   * Křížení spár nejblíž počátku (roh dlaždice v ose spáry; rozhodnutí uživatele 2026-12-07 / 1): sem se
   * kreslí křížek a k tomuto bodu se přichytává. Leží o `crossOffset` od počátku.
   */
  readonly cross: Vec2;
  readonly pieces: readonly TilePiece[];
  /** Osy spár uvnitř plochy (u, v). */
  readonly joints: readonly Segment[];
  readonly whole: number;
  readonly cut: number;
  readonly narrow: number;
}

/** Obálka mnohoúhelníků plochy. */
export function bounds(polys: readonly PlanePolygon[]) {
  const pts = polys.flatMap((p) => p.outer);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { u0: Math.min(...xs), v0: Math.min(...ys), u1: Math.max(...xs), v1: Math.max(...ys) };
}

/**
 * Bod zarovnání: od rohu = levý dolní roh obálky (roh dlaždice), na střed = střed obálky (střed dlaždice),
 * na osu = střed obálky (osa spáry). Počátek mřížky = bod + posun.
 */
export function alignAnchor(polys: readonly PlanePolygon[], tile: TileFormat): Vec2 {
  const b = bounds(polys);
  return tile.align === 'corner' ? { x: b.u0, y: b.v0 } : { x: (b.u0 + b.u1) / 2, y: (b.v0 + b.v1) / 2 };
}

/** Roh dlaždice (0, 0) vůči počátku podle zarovnání (v osách dlaždice). */
export function alignShift(tile: TileFormat): Vec2 {
  if (tile.align === 'center') return { x: -tile.width / 2, y: -tile.height / 2 };
  if (tile.align === 'axis') return { x: tile.joint / 2, y: tile.joint / 2 };
  return { x: 0, y: 0 };
}

/**
 * Křížení spár vůči počátku mřížky: roh dlaždice (0, 0) podle zarovnání minus půl spáry v obou osách,
 * natočený s mřížkou. Od rohu = −spára/2, na osu = 0, na střed = −(dlaždice + spára)/2.
 */
export function crossOffset(tile: TileFormat): Vec2 {
  const s = alignShift(tile);
  const p = { x: s.x - tile.joint / 2, y: s.y - tile.joint / 2 };
  return rotateAbout(p, { x: 0, y: 0 }, tileAngle(tile));
}

/** Rozvržení s líně počítanými kusy (mozaika 100 × 100 na velké ploše = tisíce ořezů). */
function lazyLayout(
  place: { anchor: Vec2; origin: Vec2; cross: Vec2 },
  joints: readonly Segment[],
  compute: () => TilePiece[],
): TileLayout {
  let cache: TilePiece[] | null = null;
  const all = () => (cache ??= compute());
  return {
    anchor: place.anchor,
    origin: place.origin,
    cross: place.cross,
    joints,
    get pieces() {
      return all();
    },
    get whole() {
      return all().filter((p) => p.whole).length;
    },
    get cut() {
      return all().filter((p) => !p.whole).length;
    },
    get narrow() {
      return all().filter((p) => p.narrow).length;
    },
  };
}

const turnSegment = (s: Segment, c: Vec2, a: number): Segment => ({
  a: rotateAbout(s.a, c, a),
  b: rotateAbout(s.b, c, a),
});

/**
 * Spárořez plochy: kusy (celé / odřezy) a spáry. Kusy a počty se spočítají až při prvním čtení (3D okno
 * a půdorys potřebují jen spáry). `pin` = pevný počátek mřížky (navázání na sousední plochu – ostění, roh);
 * bod zarovnání je pak počátek minus posun, takže tažení křížku mění týž uložený posun.
 */
export function tileLayout(
  polys: readonly PlanePolygon[],
  tile: TileFormat,
  offset: Vec2,
  pin?: Vec2,
): TileLayout {
  const anchor = pin ? { x: pin.x - offset.x, y: pin.y - offset.y } : alignAnchor(polys, tile);
  const origin = pin ?? { x: anchor.x + offset.x, y: anchor.y + offset.y };
  const shift = alignShift(tile);
  const corner = { x: origin.x + shift.x, y: origin.y + shift.y };
  const a = tileAngle(tile);
  const co = crossOffset(tile);
  const place = { anchor, origin, cross: { x: origin.x + co.x, y: origin.y + co.y } };
  if (Math.abs(a) < 1e-12) {
    const g = gridOf(polys, tile, corner);
    return lazyLayout(place, jointsOf(polys, tile, g), () => piecesOf(polys, tile, g));
  }
  const local = polys.map((p) => rotatePolygon(p, origin, -a));
  const g = gridOf(local, tile, corner);
  const joints = jointsOf(local, tile, g).map((s) => turnSegment(s, origin, a));
  return lazyLayout(place, joints, () =>
    piecesOf(local, tile, g).map((p) => ({
      ...p,
      polygons: p.polygons.map((q) => rotatePolygon(q, origin, a)),
    })),
  );
}
