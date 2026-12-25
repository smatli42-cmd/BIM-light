// Pas po délce: kam smí odskok a prostup, modul odskoku a přenos obojího na jiný pas (rozdělení a sloučení stěn).
import { insidePolygons } from '../covering/clip-line.ts';
import { pathLength, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, pointAtStation } from '../opening/along.ts';
import { foundation, stripExtentOf, type FootingSolved } from './foundation.ts';
import type { FoldedSection, Footing, FootingOpening, FootingStep, FootingType } from './types.ts';

/** Mezi čím smí ležet odskok (mm od začátku pasu): mezi konci čáry středu, roh a T patří krajnímu úseku. */
export function stepRange(m: Model, s: FootingSolved): readonly [number, number] | null {
  const x = stripExtentOf(m, s);
  return x ? [Math.ceil(1 - x.start), Math.floor(pathLength(s.base) - 1 - x.start)] : null;
}

/** Modul výšky typu (tvárnice ztraceného bednění); null = odskok smí být libovolný. */
export const stepModule = (t: FootingType): number | null =>
  t.parts.find((p) => p.height === 'rest')?.module || null;

/** Nejbližší výšky odskoku, které vyjdou na modul; prázdné = zadaná vyhovuje. */
export function stepChoices(t: FootingType, drop: number): number[] {
  const module = stepModule(t);
  if (!module || Math.abs(drop / module - Math.round(drop / module)) < 1e-6) return [];
  const low = Math.floor(Math.abs(drop) / module) * module;
  return [low, low + module].filter(Boolean).map((x) => x * Math.sign(drop));
}

/** Základová spára ve vzdálenosti `at` od začátku pasu (mm nad ±0,000). */
export const soleAt = (s: FootingSolved, at: number): number =>
  (s.segments.find((x) => at < x.to) ?? s.segments[s.segments.length - 1])?.bottom ?? s.range.bottom;

export const setBottom = (f: Footing, bottom: number): Footing =>
  f.manual?.bottom === undefined ? { ...f, bottom } : { ...f, manual: { ...f.manual, bottom } };

export function withAlong(
  f: Footing,
  steps: readonly FootingStep[],
  openings: readonly FootingOpening[],
): Footing {
  const { steps: _s, openings: _o, ...rest } = f;
  const by = (a: { at: number }, b: { at: number }) => a.at - b.at;
  return {
    ...rest,
    ...(steps.length && { steps: [...steps].sort(by) }),
    ...(openings.length && { openings: [...openings].sort(by) }),
  };
}

/** Pas se sklopenými řezy a vývody zemnicího pásku na nových místech. */
export function withMarks(
  f: Footing,
  sections: readonly FoldedSection[],
  outlets: readonly { readonly at: number }[],
): Footing {
  const { foldedSections: _s, earthOutlets: _o, ...rest } = f;
  return {
    ...rest,
    ...(sections.length && { foldedSections: [...sections].sort((a, b) => a.at - b.at) }),
    ...(outlets.length && { earthOutlets: outlets.map((x) => x.at).sort((a, b) => a - b) }),
  };
}

export const outletsOf = (f: Footing): { readonly at: number }[] =>
  (f.earthOutlets ?? []).map((at) => ({ at }));

/** Má pas něco, co se měří od jeho začátku? */
export const hasAlong = (f: Footing): boolean =>
  !!(f.steps || f.openings || f.foldedSections || f.earthOutlets);

/** Další volné označení PR1, PR2… v projektu. */
export function freeMark(footings: readonly Footing[]): string {
  const taken = new Set(footings.flatMap((f) => (f.openings ?? []).map((o) => o.mark)));
  for (let i = 1; ; i++) if (!taken.has(`PR${i}`)) return `PR${i}`;
}

const tenth = (v: number) => Math.round(v * 10) / 10;

/** Převod vzdálenosti od začátku pasu `from` na vzdálenost od začátku pasu `to` (v jiném modelu) přes bod v půdorysu. */
export function rebase(mf: Model, from: FootingSolved, mt: Model, to: FootingSolved): (at: number) => number {
  const [a, b] = [stripExtentOf(mf, from), stripExtentOf(mt, to)];
  const point = (at: number): Vec2 => pointAtStation(from.base, at + (a?.start ?? 0), 0);
  return (at) => tenth(lengthAt(to.base, point(at)) - (b?.start ?? 0));
}

export interface StripSpot {
  readonly strip: FootingSolved;
  /** Vzdálenost od začátku pasu (mm). */
  readonly at: number;
}

/** Pas podlaží pod bodem půdorysu a vzdálenost od jeho začátku (nástroj Prostup základem). */
export function stripUnder(m: Model, storeyId: Id, p: Vec2): StripSpot | null {
  const strip = foundation(m).find(
    (s) => !s.pad && s.footing.storeyId === storeyId && s.bodies.some((b) => insidePolygons(p, b.shape)),
  );
  const x = strip && stripExtentOf(m, strip);
  return x ? { strip, at: lengthAt(strip.base, p) - x.start } : null;
}
