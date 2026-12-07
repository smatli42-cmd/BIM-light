// Osově rovnoběžná mřížka spárořezu (prvky stavby 9): kusy dlaždic ořezané obrysem plochy a osy spár.
// Řada `row` je posunutá podle vazby (na půl, na třetinu); na střih jsou svislé spáry průběžné přímky.
// Natočení řeší volající (`tiling.ts`) otočením plochy do os dlaždice.
import type { Vec2 } from '../geometry/index.ts';
import { clipSegment, type Segment } from './clip-line.ts';
import { clipRect, polygonsArea, rect, type PlanePolygon } from './polygon.ts';
import { bondShift, rowShift } from './tile-frame.ts';
import type { TileFormat } from './types.ts';

export interface TilePiece {
  /** Sloupec a řada v mřížce (0, 0 = dlaždice v počátku). */
  readonly col: number;
  readonly row: number;
  readonly polygons: readonly PlanePolygon[];
  /** Plocha kusu (mm²). */
  readonly area: number;
  /** Rozměr kusu (obálka, mm) ve směru šířky a výšky dlaždice (u natočené mřížky v osách dlaždice). */
  readonly width: number;
  readonly height: number;
  readonly whole: boolean;
  /** Řez užší než mez (`narrowLimit`). */
  readonly narrow: boolean;
}

/**
 * Mez úzkého řezu ve směru s rozměrem dlaždice `size` (mm): třetina formátu, aspoň 50 mm, ale nejvýš
 * polovina formátu (mozaika). Praxe obkladačů: řez pod třetinu dlaždice se láme a vypadá jako chyba.
 */
export const narrowLimit = (size: number): number => Math.min(size / 2, Math.max(50, size / 3));

export interface Grid {
  /** Roh dlaždice (0, 0). */
  readonly corner: Vec2;
  readonly pu: number;
  readonly pv: number;
  /** Posun řady (podíl rozteče u). */
  readonly shift: number;
  readonly b: { u0: number; v0: number; u1: number; v1: number };
  readonly cols: { from: number; to: number };
  readonly rows: { from: number; to: number };
}

/** Rozsah indexů mřížky, které zasahují do intervalu [a0, a1]. */
const range = (a0: number, a1: number, start: number, pitch: number) => ({
  from: Math.floor((a0 - start) / pitch) - 1,
  to: Math.ceil((a1 - start) / pitch) + 1,
});

export function gridOf(polys: readonly PlanePolygon[], tile: TileFormat, corner: Vec2): Grid {
  const pts = polys.flatMap((p) => p.outer);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const b = { u0: Math.min(...xs), v0: Math.min(...ys), u1: Math.max(...xs), v1: Math.max(...ys) };
  const pu = tile.width + tile.joint;
  const pv = tile.height + tile.joint;
  return {
    corner,
    pu,
    pv,
    shift: bondShift(tile),
    b,
    cols: range(b.u0, b.u1, corner.x, pu),
    rows: range(b.v0, b.v1, corner.y, pv),
  };
}

function piece(polys: readonly PlanePolygon[], tile: TileFormat, col: number, row: number, r: Vec2[]) {
  const cut = clipRect(polys, r);
  if (!cut.length) return null;
  const area = polygonsArea(cut);
  const pts = cut.flatMap((p) => p.outer);
  const width = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  const height = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
  if (width < 1 || height < 1) return null;
  const whole = area >= tile.width * tile.height - 1;
  const narrowU = width < tile.width - 0.5 && width < narrowLimit(tile.width);
  const narrowV = height < tile.height - 0.5 && height < narrowLimit(tile.height);
  return { col, row, polygons: cut, area, width, height, whole, narrow: !whole && (narrowU || narrowV) };
}

/** Začátek řady `row` ve směru u (roh + posun vazby). */
const rowStart = (g: Grid, row: number) => g.corner.x + rowShift(row, g.shift, g.pu);

/** Kusy dlaždic (celé / odřezy): ořez každé dlaždice obrysem plochy – drahé u mozaiky. */
export function piecesOf(polys: readonly PlanePolygon[], tile: TileFormat, g: Grid): TilePiece[] {
  const pieces: TilePiece[] = [];
  for (let row = g.rows.from; row <= g.rows.to; row++) {
    const u0 = rowStart(g, row);
    for (let col = g.cols.from - 1; col <= g.cols.to; col++) {
      const u = u0 + col * g.pu;
      const v = g.corner.y + row * g.pv;
      if (u > g.b.u1 || v > g.b.v1 || u + tile.width < g.b.u0 || v + tile.height < g.b.v0) continue;
      const p = piece(polys, tile, col, row, rect(u, v, u + tile.width, v + tile.height));
      if (p) pieces.push(p);
    }
  }
  return pieces;
}

/** Svislé spáry: na střih průběžné přímky, s vazbou úseky po řadách. */
function verticalJoints(polys: readonly PlanePolygon[], g: Grid, half: number): Segment[] {
  const out: Segment[] = [];
  const cut = (u: number, v0: number, v1: number) => {
    if (u > g.b.u0 && u < g.b.u1) out.push(...clipSegment(polys, { x: u, y: v0 }, { x: u, y: v1 }));
  };
  if (!g.shift) {
    for (let col = g.cols.from; col <= g.cols.to; col++) cut(g.corner.x + col * g.pu - half, g.b.v0, g.b.v1);
    return out;
  }
  for (let row = g.rows.from; row <= g.rows.to; row++) {
    const v0 = Math.max(g.b.v0, g.corner.y + row * g.pv - half);
    const v1 = Math.min(g.b.v1, g.corner.y + (row + 1) * g.pv - half);
    if (v1 <= v0) continue;
    const u0 = rowStart(g, row);
    for (let col = g.cols.from - 1; col <= g.cols.to; col++) cut(u0 + col * g.pu - half, v0, v1);
  }
  return out;
}

/** Osy spár: čáry mřížky oříznuté obrysem plochy (levné – jen úsečky). */
export function jointsOf(polys: readonly PlanePolygon[], tile: TileFormat, g: Grid): Segment[] {
  const half = tile.joint / 2;
  const joints = verticalJoints(polys, g, half);
  for (let row = g.rows.from; row <= g.rows.to; row++) {
    const v = g.corner.y + row * g.pv - half;
    if (v > g.b.v0 && v < g.b.v1)
      joints.push(...clipSegment(polys, { x: g.b.u0, y: v }, { x: g.b.u1, y: v }));
  }
  return joints;
}
