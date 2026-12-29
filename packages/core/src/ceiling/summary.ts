// Souhrn podhledu jako data: totéž čte panel, AI i výkaz (plochy v m² na 2 místa, výšky v mm).
import { polygonsArea } from '../covering/polygon.ts';
import { elevationText } from '../level-dim/format.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roomGeometry } from '../room/geometry.ts';
import { edgeRows, wallRows, type EdgeSummary, type WallEdgeSummary } from './edge-rows.ts';
import { atticSizes, type AtticSizes } from './attic-sizes.ts';
import { ceilingIssues, lowShare, type CeilingIssue } from './check.ts';
import { profiledRuns } from './edge-bodies.ts';
import { ringBox } from './edge-carry.ts';
import { chainLength } from './edge-chain.ts';
import { levelGaps, type LevelGaps } from './level-box.ts';
import { islandOf, islandSizes, type IslandSizes } from './island.ts';
import { panelGrid, panelCounts, type TileCounts } from './panel-grid.ts';
import { hasArcs, maxRadius } from './ring.ts';
import { ceilingArea, roomPolys, type CeilingSolved, type SolvedLevel } from './solve.ts';
import {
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
  /** Poloměr rohů vlastního tvaru, největší možný (mm) a jestli má tvar vlastní oblouky. */
  readonly radius?: number;
  readonly radiusMax?: number;
  readonly arcs?: boolean;
  /** Opsaný obdélník vlastního tvaru a jeho odstupy od okrajů podhledu, u základní úrovně od stěn místnosti (mm). */
  readonly box?: { readonly width: number; readonly depth: number; readonly gaps: LevelGaps | null };
  /** Rastr kazet: počátek, sloupce a řady, celé a řezané kusy. */
  readonly tiles?: TileCounts;
  /** Ostrůvek s LED: jeho šest mír na jednom místě. */
  readonly island?: IslandSizes;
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
  readonly wallEdges: readonly WallEdgeSummary[];
  /** Rozvinutá plocha čel a kaslíků (mm²) a délka LED pásku (mm). */
  readonly faceArea: number;
  readonly ledLength: number;
  /** Drží se obrysu místnosti. */
  readonly bound: boolean;
  /** Nejmenší světlá výška místnosti (mm), podíl plochy pod 2 500 mm (0–1), objem (mm³); null = mimo místnost. */
  readonly room: { readonly clear: number; readonly lowShare: number; readonly volume: number } | null;
  readonly issues: readonly CeilingIssue[];
  /** Podkroví: šikminy, kolínka a zlomy; null = podhled po šikminách nevede. */
  readonly attic: AtticSizes | null;
}

function levelRow(m: Model, s: CeilingSolved, l: SolvedLevel): LevelSummary {
  const island = islandOf(m, s, l.id);
  const { outline } = s.ceiling;
  const shape = l.level?.shape ?? (outline.kind === 'own' ? outline : undefined);
  const b = shape?.kind === 'own' ? ringBox(shape) : null;
  const grid = panelGrid(s, l.id);
  const tiles = grid && panelCounts(grid);
  const around = l.level ? s.plan : s.room ? roomPolys(m, s.room) : [];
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
    ...(shape?.kind === 'own' && {
      radius: shape.radius ?? 0,
      radiusMax: maxRadius(shape),
      arcs: hasArcs(shape),
    }),
    ...(tiles && { tiles }),
    ...(island && { island: islandSizes(island) }),
    ...(b && {
      box: { width: b.x1 - b.x0, depth: b.y1 - b.y0, gaps: around.length ? levelGaps(around, b) : null },
    }),
  };
}

export function ceilingSummary(m: Model, s: CeilingSolved): CeilingSummary {
  const g = s.room && roomGeometry(m, s.room);
  const edges = edgeRows(m, s);
  const wallEdges = wallRows(m, s);
  const attic = s.apex === null ? null : atticSizes(m, s);
  const lit = profiledRuns(m, s).filter((p) => p.run.type.light);
  return {
    clearHeight: s.bottom - s.floor,
    drop: s.structure - s.bottom,
    structureHeight: s.top - s.floor,
    level: elevationText(s.bottom),
    area: ceilingArea(s) + (attic?.knee ?? 0),
    levels: s.levels.map((l) => levelRow(m, s, l)),
    edges,
    wallEdges,
    faceArea: [...edges, ...wallEdges].reduce((a, e) => a + e.area, 0),
    ledLength: lit.reduce((a, p) => a + chainLength(p.run.chain), 0),
    bound: s.ceiling.outline.kind === 'room',
    room: g && { clear: g.height, lowShare: lowShare(m, s), volume: g.volume },
    issues: ceilingIssues(m, s),
    attic,
  };
}

/** Meze polí výšky (mm): strop místnosti `structure` a nejvyšší místo konstrukce `highest` nad podlahou. */
export const heightLimits = (structure: number, highest = structure) => ({
  clear: { min: MIN_CLEAR_HEIGHT, max: Math.max(MIN_CLEAR_HEIGHT, highest - MIN_CEILING_DROP) },
  drop: { min: MIN_CEILING_DROP, max: MAX_CEILING_DROP },
});

export const planArea = (s: CeilingSolved): number => polygonsArea(s.plan);
