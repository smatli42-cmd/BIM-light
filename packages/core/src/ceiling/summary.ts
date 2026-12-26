// Souhrn podhledu jako data: totéž čte panel, AI i výkaz (plochy v m² na 2 místa, výšky v mm).
import { polygonsArea } from '../covering/polygon.ts';
import { elevationText } from '../level-dim/format.ts';
import type { Model } from '../model/types.ts';
import { roomGeometry } from '../room/geometry.ts';
import { ceilingIssues, lowShare, type CeilingIssue } from './check.ts';
import { ceilingArea, type CeilingSolved } from './solve.ts';
import { MAX_CEILING_DROP, MIN_CEILING_DROP, MIN_CLEAR_HEIGHT } from './types.ts';

export interface CeilingSummary {
  /** Světlá výška od čisté podlahy a snížení pod stropem (mm). */
  readonly clearHeight: number;
  readonly drop: number;
  /** Výška stropu nad podlahou (mm). */
  readonly structureHeight: number;
  /** Výška spodního líce k ±0,000 („+2,650“). */
  readonly level: string;
  /** Viditelná plocha (mm²). */
  readonly area: number;
  /** Drží se obrysu místnosti. */
  readonly bound: boolean;
  /** Nejmenší světlá výška místnosti (mm), podíl plochy pod 2 500 mm (0–1), objem (mm³); null = mimo místnost. */
  readonly room: { readonly clear: number; readonly lowShare: number; readonly volume: number } | null;
  readonly issues: readonly CeilingIssue[];
}

export function ceilingSummary(m: Model, s: CeilingSolved): CeilingSummary {
  const g = s.room && roomGeometry(m, s.room);
  return {
    clearHeight: s.bottom - s.floor,
    drop: s.structure - s.bottom,
    structureHeight: s.structure - s.floor,
    level: elevationText(s.bottom),
    area: ceilingArea(s),
    bound: s.ceiling.outline.kind === 'room',
    room: g && { clear: g.height, lowShare: lowShare(m, s), volume: g.volume },
    issues: ceilingIssues(m, s),
  };
}

/** Meze polí výšky pro strop ve výšce `structure` nad podlahou (mm). */
export const heightLimits = (structure: number) => ({
  clear: { min: MIN_CLEAR_HEIGHT, max: Math.max(MIN_CLEAR_HEIGHT, structure - MIN_CEILING_DROP) },
  drop: { min: MIN_CEILING_DROP, max: MAX_CEILING_DROP },
});

export const planArea = (s: CeilingSolved): number => polygonsArea(s.plan);
