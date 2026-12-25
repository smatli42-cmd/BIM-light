// Odskoky a prostupy pasu v půdorysu základů (návrh 3.6, 3.9; maketa N5 a R1): čára odskoku přes pas, prostup dvěma
// čarami a úhlopříčkami.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { pointAtStation } from '../opening/along.ts';
import type { FootingSolved } from './foundation.ts';
import type { FootingLine } from './plan-lines.ts';
import { mainWidth, ownWidth, partSpan } from './resolve.ts';

/** O kolik čára odskoku přesáhne okraje pasu, aby byla v obrysu vidět (mm). */
const OVER = 100;

/** Okraje pasu od čáry středu nosné vrstvy (mm, doleva kladně). */
export function stripEdges(s: FootingSolved): readonly [number, number] {
  const main = mainWidth(s.type, s.hostWidth);
  const base = { path: s.base, width: s.hostWidth, outward: s.outward };
  const { lo, hi } = partSpan(main, ownWidth(s.type, s.values, s.hostWidth, main), base, s.values);
  return [lo, hi];
}

/** Bod pasu ve vzdálenosti `at` od jeho začátku a `o` od čáry středu nosné vrstvy. */
export const stripPoint = (s: FootingSolved, at: number, o: number): Vec2 =>
  pointAtStation(s.base, at + (s.extent?.start ?? 0), o);

/** Čáry odskoků přes celou šířku pasu. */
export function stepLines(s: FootingSolved): FootingLine[] {
  const [lo, hi] = stripEdges(s);
  return s.segments.slice(1).map(({ from }) => ({
    footingId: s.footing.id,
    role: 'step',
    points: [stripPoint(s, from, lo - OVER), stripPoint(s, from, hi + OVER)],
    closed: false,
  }));
}

export interface OpeningLines {
  readonly id: Id;
  /** Boky prostupu přes pas a úhlopříčky mezi nimi. */
  readonly sides: readonly (readonly Vec2[])[];
  readonly cross: readonly (readonly Vec2[])[];
}

export const openingLines = (s: FootingSolved): OpeningLines[] =>
  s.openings.map(({ opening, plan }) => {
    const [a, b, c, d] = plan as [Vec2, Vec2, Vec2, Vec2];
    return {
      id: opening.id,
      sides: [
        [a, d],
        [b, c],
      ],
      cross: [
        [a, c],
        [b, d],
      ],
    };
  });
