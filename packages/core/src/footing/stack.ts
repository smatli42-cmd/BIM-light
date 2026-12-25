// Pas s odskoky po délce (návrh základů 3.6): úseky se stejnou základovou spárou a svislé skladby částí v nich. Horní
// líc je rovný; beton výš položeného úseku se o překrytí protáhne nad nižší, jinak skladbu drží pravidla levels.ts.
import type { FootingRange, PartLevel } from './levels.ts';
import { partLevels, taperOf } from './levels.ts';
import type { FootingPart, FootingStep, FootingType } from './types.ts';

/** Úsek pasu s jednou základovou spárou; `from`, `to` = mm od začátku pasu, `bottom` nad ±0,000. */
export interface StackSegment {
  readonly from: number;
  readonly to: number;
  readonly bottom: number;
  readonly parts: readonly PartLevel[];
  readonly rest: number;
}

/** Kus pasu se stejnou svislou skladbou. */
export interface StackCell {
  readonly from: number;
  readonly to: number;
  readonly segment: number;
  readonly parts: readonly PartLevel[];
}

export interface StripStack {
  readonly segments: readonly StackSegment[];
  readonly cells: readonly StackCell[];
}

interface StackInput {
  readonly type: FootingType;
  readonly range: FootingRange;
  readonly steps: readonly FootingStep[];
  readonly length: number;
  /** Mezi čím smí zlom ležet (mm od začátku). */
  readonly limits: readonly [number, number];
  readonly overlap: number;
  readonly main: FootingPart | null;
}

export const byPlace = (a: { readonly at: number }, b: { readonly at: number }): number => a.at - b.at;

/** Díly skladby mimo výšky `z0`–`z1`. */
function outside(p: PartLevel, z0: number, z1: number): PartLevel[] {
  if (p.z1 <= z0 || p.z0 >= z1) return [p];
  const slope = taperOf(p);
  const own = { step: (p.z0 + p.z1) / 2, ...p, ...(slope && { slope }) };
  return [
    { ...own, z1: Math.min(p.z1, z0) },
    { ...own, z0: Math.max(p.z0, z1) },
  ].filter((x) => x.z1 - x.z0 > 0.01);
}

/** Skladba s dílem `over` vloženým do své výšky (beton sousedního úseku). */
const withPart = (parts: readonly PartLevel[], over: PartLevel): PartLevel[] =>
  [...parts.flatMap((p) => outside(p, over.z0, over.z1)), over].sort((a, b) => b.z1 - a.z1);

function segmentsOf(s: StackInput): StackSegment[] {
  const [lo, hi] = s.limits;
  const steps = [...s.steps].sort(byPlace).filter((x) => x.at > lo && x.at < hi);
  let bottom = s.range.bottom;
  return [null, ...steps].map((step, i) => {
    bottom -= step?.drop ?? 0;
    const lv = partLevels(s.type, s.range.top, bottom);
    return { from: step?.at ?? 0, to: steps[i]?.at ?? s.length, bottom, ...lv };
  });
}

/** Kam až sahá beton úseku: nad nižšího souseda přesahuje o překrytí. */
function reach(segments: readonly StackSegment[], i: number, overlap: number): readonly [number, number] {
  const own = segments[i] as StackSegment;
  const deeper = (n?: StackSegment) => !!n && n.bottom < own.bottom;
  return [
    own.from - (deeper(segments[i - 1]) ? overlap : 0),
    own.to + (deeper(segments[i + 1]) ? overlap : 0),
  ];
}

export function stripStack(s: StackInput): StripStack {
  const segments = segmentsOf(s);
  const main = segments.map((x, i) => ({
    index: i,
    range: reach(segments, i, s.overlap),
    level: x.parts.find((p) => p.part === s.main),
  }));
  // Bez dílů nulové délky: začátek a konec pasu nejsou zlom.
  const [lo, hi] = [Math.max(0, s.limits[0]), Math.min(s.length, s.limits[1])];
  const inner = [...segments.map((x) => x.from), ...main.flatMap((x) => x.range)];
  const xs = [0, ...[...new Set(inner)].filter((x) => x > lo && x < hi).sort((a, b) => a - b), s.length];
  const cells = xs.slice(1).map((to, i): StackCell => {
    const from = xs[i] as number;
    const mid = (from + to) / 2;
    const segment = segments.filter((x) => x.from < mid).length - 1;
    const over = main.flatMap(({ index, range, level }) =>
      index !== segment && level && range[0] < mid && range[1] > mid ? [level] : [],
    );
    // Nejnižší beton první, výš položený ho překryje.
    const parts = [...over]
      .sort((a, b) => a.z0 - b.z0)
      .reduce((p, x) => withPart(p, x), segments[segment]?.parts ?? []);
    return { from, to, segment, parts };
  });
  return { segments, cells };
}
