// Dělicí čáry a hranice zón jako úsečky v rovině úseku líce (u po líci, v nad čistou podlahou): poloha
// z vazby (`at`), konce z odkazů (`ends`) – okraj, hranice zóny, jiná čára. Počítá se vždy znovu z modelu.
import type { ZoneBand } from '../covering/zones.ts';
import type { Divider, DividerEnd } from './types.ts';

/** Rozměry úseku plochy: délka u, spodek a vršek v, výškové pásy zón. */
export interface RunExtent {
  readonly length: number;
  readonly vb: number;
  readonly vt: number;
  readonly bands: readonly ZoneBand[];
}

/**
 * Úsečka: svislá (`v`) v u = pos od v = a do b, vodorovná (`h`) ve v = pos od u = a do b. Hranice zóny
 * má id `z<i>` (horní hrana zóny i) a vede přes celou délku.
 */
export interface Seg {
  readonly id: string;
  readonly dir: 'v' | 'h';
  readonly pos: number;
  readonly a: number;
  readonly b: number;
}

export const EPS = 0.5;

/** Hranice zón uvnitř úseku (bez spodku a vršku líce). */
export function zoneSegs(ext: RunExtent): Seg[] {
  return ext.bands
    .filter((b) => b.v1 > ext.vb + EPS && b.v1 < ext.vt - EPS)
    .map((b) => ({ id: `z${b.index}`, dir: 'h' as const, pos: b.v1, a: 0, b: ext.length }));
}

/** Poloha čáry (u svislé, v vodorovné). */
export function dividerPos(d: Divider, ext: RunExtent): number {
  if (d.dir === 'v') return d.at.from === 'end' ? ext.length - d.at.d : d.at.d;
  return d.at.from === 'ceiling' ? ext.vt - d.at.d : d.at.d;
}

function endPos(
  ref: DividerEnd,
  dir: 'v' | 'h',
  edge: number,
  zones: ReadonlyMap<string, number>,
  others: ReadonlyMap<string, Divider>,
  ext: RunExtent,
): number {
  if (ref.startsWith('zone:')) return dir === 'v' ? (zones.get(`z${ref.slice(5)}`) ?? edge) : edge;
  const o = others.get(ref);
  return o && o.dir !== dir ? dividerPos(o, ext) : edge;
}

/** Úsečky čar úseku (oříznuté na úsek, bez nulové délky) a hranic zón. */
export function runSegs(dividers: readonly Divider[], ext: RunExtent): Seg[] {
  const zs = zoneSegs(ext);
  const zones = new Map(zs.map((z) => [z.id, z.pos]));
  const byId = new Map(dividers.map((d) => [d.id, d]));
  const own = dividers.flatMap((d): Seg[] => {
    const pos = dividerPos(d, ext);
    const [lo, hi] = d.dir === 'v' ? [ext.vb, ext.vt] : [0, ext.length];
    const max = d.dir === 'v' ? ext.length : ext.vt;
    const min = d.dir === 'v' ? 0 : ext.vb;
    if (!(pos > min + EPS && pos < max - EPS)) return [];
    const p = endPos(d.ends[0], d.dir, lo, zones, byId, ext);
    const q = endPos(d.ends[1], d.dir, hi, zones, byId, ext);
    const a = Math.max(lo, Math.min(p, q));
    const b = Math.min(hi, Math.max(p, q));
    return b - a > EPS ? [{ id: d.id, dir: d.dir, pos, a, b }] : [];
  });
  return [...own, ...zs];
}
