// Objem betonu a plocha bednění základů ze sloučeného obrysu: průnik v rohu a v T se počítá jednou.
import { polygonsArea } from '../covering/polygon.ts';
import { pathLength } from '../geometry/index.ts';
import type { FootingBody, FootingSolved } from './foundation.ts';

export interface FootingQuantities {
  /** Objem betonových částí (m³). */
  readonly concrete: number;
  /** Plocha ztraceného bednění ve směru stěny (m²) = objem / tloušťka tvárnice. */
  readonly formwork: number;
  /** Objem ztraceného bednění (m³). */
  readonly formworkVolume: number;
}

/** Objem a plocha na dvě místa; polovina vždy nahoru (14,775 → 14,78), ať okno, seznam i výkaz ukážou totéž. */
export const round2 = (v: number): number => Math.round(v * 100 + 1e-6) / 100;

export const bodyVolume = (b: FootingBody): number => (polygonsArea(b.shape) * (b.z1 - b.z0)) / 1e9;

const NONE: FootingQuantities = { concrete: 0, formwork: 0, formworkVolume: 0 };

export function footingQuantities(s: FootingSolved): FootingQuantities {
  return s.bodies.reduce((q, b) => {
    const v = bodyVolume(b);
    if (!b.part.formwork) return s.concreteParts.has(b.part.id) ? { ...q, concrete: q.concrete + v } : q;
    const t = s.widths[b.part.id] ?? 0;
    return {
      ...q,
      formwork: q.formwork + (t ? (v * 1000) / t : 0),
      formworkVolume: q.formworkVolume + v,
    };
  }, NONE);
}

export const totalQuantities = (list: readonly FootingSolved[]): FootingQuantities =>
  list.map(footingQuantities).reduce(
    (a, b) => ({
      concrete: a.concrete + b.concrete,
      formwork: a.formwork + b.formwork,
      formworkVolume: a.formworkVolume + b.formworkVolume,
    }),
    NONE,
  );

/** Délka pasu po ose mezi konci (mm). */
export const footingLength = (s: FootingSolved): number => pathLength(s.axis);
