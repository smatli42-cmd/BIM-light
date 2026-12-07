// Kde vést řez schodištěm (K5, navrh-schodiste-2 část 5.1 „Řez vede se nástupním ramenem“; Rozhodl Code
// 139, 143): čára v ose nástupního ramene ve směru výstupu, přesahuje schodiště o 1 m na obě strany a dívá
// se ke zbytku schodiště (u U k druhému rameni). Točité a vřetenové (nástupní rameno po oblouku) je vždy
// v pohledu: čára leží 500 mm vně schodiště rovnoběžně se směrem nástupu a dívá se na ně.
import { add, dot, leftNormal, mid, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionDirection } from '../section/types.ts';
import { flightDir, flightZones, isArcFlight } from './footprint.ts';
import { stairGeometry } from './geometry.ts';
import type { Stair } from './types.ts';

export interface StairSectionLine {
  readonly points: readonly [Vec2, Vec2];
  readonly direction: SectionDirection;
  /** Hloubka pohledu (mm) – celé schodiště a 300 mm za ním. */
  readonly depth: number;
  /** Rameno po oblouku – schodiště je celé v pohledu (neřeže se). */
  readonly inView: boolean;
}

const OVER = 1000;
const OUTSIDE = 500;

/** Body půdorysu schodiště (stupně a podesty z kostry). */
function stairPoints(model: Model, s: Stair): Vec2[] {
  const g = stairGeometry(model, s);
  if (typeof g === 'string') return [];
  return [...g.layout.treads.flatMap((t) => t.outline), ...g.layout.landings.flatMap((l) => l.outline)];
}

/** Čára řezu schodištěm, nebo null (schodiště nejde postavit). */
export function stairSectionLine(model: Model, s: Stair): StairSectionLine | null {
  const first = flightZones(s.footprint)[0];
  const pts = stairPoints(model, s);
  if (!first || !pts.length) return null;
  const d = flightDir(first.z);
  const n = leftNormal(d);
  const us = pts.map((p) => dot(p, d));
  const vs = pts.map((p) => dot(p, n));
  const [u0, u1] = [Math.min(...us) - OVER, Math.max(...us) + OVER];
  const [vMin, vMax] = [Math.min(...vs), Math.max(...vs)];
  const inView = isArcFlight(first.z);
  const c = mid(first.z.left[0] as Vec2, first.z.right[0] as Vec2);
  // V ose nástupního ramene; točité vně (vpravo od směru výstupu, dívá se doleva na schodiště).
  const v = inView ? vMin - OUTSIDE : dot(c, n);
  const at = (u: number) => add(mul(d, u), mul(n, v));
  const left = vMax - v;
  const right = v - vMin;
  const direction: SectionDirection = left >= right - 1 ? 'left' : 'right';
  const depth = Math.ceil((direction === 'left' ? left : right) + 300);
  return { points: [at(u0), at(u1)], direction, depth, inView };
}
