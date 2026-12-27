// Souhrn podhledu jako data: totéž čte panel, AI i výkaz (plochy v m² na 2 místa, výšky v mm).
import { polygonsArea } from '../covering/polygon.ts';
import { elevationText } from '../level-dim/format.ts';
import { dist } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roomGeometry } from '../room/geometry.ts';
import { ceilingIssues, lowShare, type CeilingIssue } from './check.ts';
import { ceilingEdges } from './edges.ts';
import { boxOf, levelGaps, type LevelGaps } from './level-box.ts';
import { ceilingArea, type CeilingSolved, type SolvedLevel } from './solve.ts';
import {
  BASE_LEVEL_NAME,
  MAX_CEILING_DROP,
  MIN_CEILING_DROP,
  MIN_CLEAR_HEIGHT,
  type CeilingLevelKind,
  type CeilingType,
} from './types.ts';

export interface LevelSummary {
  readonly id: Id;
  readonly name: string;
  readonly kind: CeilingLevelKind | 'base';
  /** Světlá výška od čisté podlahy a snížení pod stropem (mm); výška spodního líce k ±0,000. */
  readonly clearHeight: number;
  readonly drop: number;
  readonly level: string;
  readonly type: CeilingType;
  /** Viditelná plocha (mm²). */
  readonly area: number;
  /** Šířka pásu po obvodu (mm). */
  readonly band?: number;
  /** Opsaný obdélník úrovně s vlastním tvarem a jeho odstupy od okrajů podhledu (mm). */
  readonly box?: { readonly width: number; readonly depth: number; readonly gaps: LevelGaps };
}

/** Všechna čela mezi stejnou dvojicí úrovní. */
export interface EdgeSummary {
  readonly lower: { readonly id: Id; readonly name: string };
  /** Vyšší strana: úroveň, sousední podhled, nebo null = volný okraj až ke stropu. */
  readonly upper: { readonly id: Id; readonly name: string } | null;
  /** Délka v půdorysu, výška čela (mm) a plocha čel (mm²). */
  readonly length: number;
  readonly height: number;
  readonly area: number;
}

export interface CeilingSummary {
  /** Základní úroveň: světlá výška od čisté podlahy a snížení pod stropem (mm). */
  readonly clearHeight: number;
  readonly drop: number;
  /** Výška stropu nad podlahou (mm). */
  readonly structureHeight: number;
  /** Výška spodního líce k ±0,000 („+2,650“). */
  readonly level: string;
  /** Viditelná plocha všech úrovní (mm²). */
  readonly area: number;
  readonly levels: readonly LevelSummary[];
  readonly edges: readonly EdgeSummary[];
  /** Plocha svislých čel (mm²). */
  readonly faceArea: number;
  /** Drží se obrysu místnosti. */
  readonly bound: boolean;
  /** Nejmenší světlá výška místnosti (mm), podíl plochy pod 2 500 mm (0–1), objem (mm³); null = mimo místnost. */
  readonly room: { readonly clear: number; readonly lowShare: number; readonly volume: number } | null;
  readonly issues: readonly CeilingIssue[];
}

function levelRow(s: CeilingSolved, l: SolvedLevel): LevelSummary {
  const shape = l.level?.shape;
  const b = shape?.kind === 'own' ? boxOf(shape.points) : null;
  return {
    id: l.id,
    name: l.name,
    kind: l.level?.kind ?? 'base',
    clearHeight: l.bottom - s.floor,
    drop: s.structure - l.bottom,
    level: elevationText(l.bottom),
    type: l.type,
    area: s.regions.filter((r) => r.levelId === l.id).reduce((a, r) => a + polygonsArea(r.polygons), 0),
    ...(shape?.kind === 'band' && { band: shape.width }),
    ...(b && { box: { width: b.x1 - b.x0, depth: b.y1 - b.y0, gaps: levelGaps(s.plan, b) } }),
  };
}

/** Čela podle dvojic úrovní v pořadí, v jakém v podhledu jsou. */
export function edgeRows(m: Model, s: CeilingSolved): EdgeSummary[] {
  const nameOf = (id: Id) => s.levels.find((l) => l.id === id)?.name ?? BASE_LEVEL_NAME;
  const rows = new Map<string, EdgeSummary>();
  for (const e of ceilingEdges(m, s)) {
    const own = e.upper?.ceilingId === s.ceiling.id;
    const height = e.top - e.bottom;
    const upper = e.upper && {
      id: own ? e.upper.levelId : `${e.upper.ceilingId}/${e.upper.levelId}`,
      name: own ? nameOf(e.upper.levelId) : 'sousední podhled',
    };
    const key = `${e.levelId}|${upper?.id}|${Math.round(height)}`;
    const length = dist(e.a, e.b);
    const was = rows.get(key);
    rows.set(key, {
      lower: { id: e.levelId, name: nameOf(e.levelId) },
      upper,
      height,
      length: (was?.length ?? 0) + length,
      area: (was?.area ?? 0) + length * height,
    });
  }
  return [...rows.values()];
}

export function ceilingSummary(m: Model, s: CeilingSolved): CeilingSummary {
  const g = s.room && roomGeometry(m, s.room);
  const edges = edgeRows(m, s);
  return {
    clearHeight: s.bottom - s.floor,
    drop: s.structure - s.bottom,
    structureHeight: s.structure - s.floor,
    level: elevationText(s.bottom),
    area: ceilingArea(s),
    levels: s.levels.map((l) => levelRow(s, l)),
    edges,
    faceArea: edges.reduce((a, e) => a + e.area, 0),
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
