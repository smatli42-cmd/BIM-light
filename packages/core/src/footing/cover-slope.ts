// Izolace základu na zkoseném pasu: kde vrstva přesáhne jeho horní plochu, dojde dolů až na šikmý bok, aby pod ní nezůstala
// mezera.
import type { PlanePolygon } from '../covering/polygon.ts';
import { taperOf, type PartLevel } from './levels.ts';
import type { Loft } from './loft.ts';
import type { Prepared } from './prepare.ts';
import { ownWidth, partSpan, topSpan } from './resolve.ts';
import type { FootingWidth } from './types.ts';

/** Zkosený bok od vnějšího líce nosné vrstvy (mm ven): horní hrana `top` ve výšce `z1`, dolní `bottom` v `z0`. */
export interface CoverSlope {
  readonly top: number;
  readonly bottom: number;
  readonly z0: number;
  readonly z1: number;
}

export function coverSlope(p: Prepared, level: PartLevel): CoverSlope | null {
  const [taper, { width, topWidth }] = [taperOf(level), level.part];
  if (!taper || !topWidth) return null;
  const { base, values, type } = p;
  const span = (w: FootingWidth) => partSpan(w, ownWidth(type, values, base.width, w), base, values);
  const out = (s: { lo: number; hi: number }) => (base.outward > 0 ? s.hi : -s.lo) - base.width / 2;
  const [bottom, top] = [out(span(width)), out(topSpan(span(width), span(topWidth)))];
  return bottom - top > 0.5 ? { top, bottom, ...taper } : null;
}

const THIN = 0.5;

/** Výška boku ve vzdálenosti `d` od líce; za dolní hranou zůstane na ní. */
const heightAt = (s: CoverSlope, d: number): number =>
  s.z1 - (s.z1 - s.z0) * Math.min(1, Math.max(0, (d - s.top) / (s.bottom - s.top)));

/** Tělesa vrstvy mezi vzdálenostmi `d` od líce a výškami `z`; `band` = její půdorys mezi dvěma vzdálenostmi. */
export function coverLofts(
  band: (a: number, b: number) => PlanePolygon[],
  [d0, d1]: readonly [number, number],
  [low, high]: readonly [number, number],
  slope: CoverSlope | null,
): Loft[] {
  const whole = (z0: number): Loft => ({ z0, z1: high, shape: band(d0, d1) });
  if (!slope || slope.top > d1 - 0.5) return [whole(low)];
  const from = Math.max(d0, slope.top);
  const [z1, z0] = [heightAt(slope, from), heightAt(slope, d1)];
  if (z1 - z0 < 0.5) return [whole(z1)];
  // Dole se vrstva ztratí do hrany; půl milimetru drží obrys pohromadě.
  const [shape, top] = [band(Math.min(d1, slope.bottom) - THIN, d1), band(from, d1)];
  // Oblouky mají podle poloměru jiný počet tětiv – vrstva pak končí vodorovně v průměrné výšce.
  if (shape[0]?.outer.length !== top[0]?.outer.length) return [whole((z0 + z1) / 2)];
  return [whole(z1), { z0, z1, shape, top }];
}
