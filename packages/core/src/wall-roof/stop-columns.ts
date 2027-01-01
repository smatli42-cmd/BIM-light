// Co trámy a kaslíky ze stěny vyříznou: půdorys stěny se rozdělí na místa mimo ně a v nich, v každém zůstanou volné výšky.
// Pozednice drží korunu (nad ní zdivo není), trám nebo kaslík skrz stěnu má otvor jen ve svém průřezu a zdivo nad ním
// pokračuje (nález z praxe 31. 12. 2026).
import { clipRect, difference, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';

/** Výřez ze stěny: půdorys, spodek a vršek (mm nad ±0); vršek nekonečno = nad ním už zdivo není. */
export interface WallGap {
  readonly polygon: readonly Vec2[];
  readonly z: number;
  readonly over: number;
  /** Koruna v rohu pod štítem, ne trám sám (beam-stops.ts). */
  readonly corner?: true;
}

export interface StopColumn {
  readonly base: readonly PlanePolygon[];
  /** Volné výšky od spodku stěny nahoru; `to` null = až po střechu nebo vršek stěny. */
  readonly free: readonly { readonly from: number; readonly to: number | null }[];
}

/** Nižší zbytek zdiva se neuvažuje (mm). */
const EPS = 1;
/** Proužky půdorysu užší než tohle (mm) jsou jen nepřesnost výpočtu (líc trámu v líci stěny nebo vrstvy). */
const SLIVER = 0.5;

const perimeter = (r: readonly Vec2[]): number =>
  r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return s + Math.hypot(q.x - p.x, q.y - p.y);
  }, 0);

export const isSliver = (p: PlanePolygon): boolean => (2 * polygonsArea([p])) / perimeter(p.outer) <= SLIVER;

/** Kousky ploch po ořezu trámem bez proužků u jeho líce; vrstva sama tak tenká (fólie) zůstane. */
const pieces = (base: readonly PlanePolygon[], cut: (p: PlanePolygon) => PlanePolygon[]): PlanePolygon[] =>
  base.flatMap((p) => (isSliver(p) ? cut(p) : cut(p).filter((x) => !isSliver(x))));

function freeHeights(gaps: readonly WallGap[], bottom: number): StopColumn['free'] {
  const free: { from: number; to: number | null }[] = [];
  let from = bottom;
  for (const g of [...gaps].sort((a, b) => a.z - b.z)) {
    if (g.over <= from) continue;
    // Pás, který začíná až nad spodkem trámu (3D), v místě trámu chybí.
    if (g.z > from + EPS) free.push({ from, to: g.z });
    from = g.over;
  }
  return Number.isFinite(from) ? [...free, { from, to: null }] : free;
}

/** Místa stěny od spodku `bottom` rozdělená výřezy; první jsou ta s výřezem. */
export function stopColumns(
  base: readonly PlanePolygon[],
  gaps: readonly WallGap[],
  bottom: number,
): StopColumn[] {
  let list: { base: readonly PlanePolygon[]; gaps: readonly WallGap[] }[] = [{ base, gaps: [] }];
  for (const g of gaps)
    list = list.flatMap((c) => {
      const inside = pieces(c.base, (p) => clipRect([p], g.polygon));
      if (!inside.length) return [c];
      const rest = pieces(c.base, (p) => difference([p], [g.polygon]));
      return [{ base: inside, gaps: [...c.gaps, g] }, ...(rest.length ? [{ ...c, base: rest }] : [])];
    });
  return list.map((c) => ({ base: c.base, free: freeHeights(c.gaps, bottom) }));
}
