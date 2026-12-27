// Řádky hran a ukončení u stěn v souhrnu podhledu (P4): délka, výška a plocha po dvojicích úrovní a po stěnách. Totéž
// čte panel, dotaz ceiling.get i výměry.
import type { FaceSide } from '../covering/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { profiledRuns } from './edge-bodies.ts';
import { chainLength } from './edge-chain.ts';
import type { CeilingEdgeType } from './edge-types.ts';
import { upperKey } from './edge-use.ts';
import { runMiddle } from './pick.ts';
import type { CeilingSolved } from './solve.ts';
import { BASE_LEVEL_NAME } from './types.ts';
import type { CeilingWallSide } from './walls.ts';

/** Všechna čela téhož tvaru mezi stejnou dvojicí úrovní. */
export interface EdgeSummary {
  readonly type: CeilingEdgeType;
  readonly lower: { readonly id: Id; readonly name: string };
  /** Vyšší strana: úroveň, sousední podhled, nebo null = volný okraj až ke stropu. */
  readonly upper: { readonly id: Id; readonly name: string } | null;
  /** Dvojice stran pro volbu tvaru (ceiling.setEdge a, b). */
  readonly pair: readonly [Id, Id];
  /** Délka v půdorysu, výška čela (mm) a rozvinutá plocha čel (mm²). */
  readonly length: number;
  readonly height: number;
  readonly area: number;
  /** Úseky mezi rohy: bod uprostřed (výjimka tvaru `at`) a délka (mm). */
  readonly runs: readonly { readonly at: Vec2; readonly length: number }[];
}

/** Ukončení podhledu u jedné stěny. */
export interface WallEdgeSummary {
  readonly wallId: Id;
  readonly side: FaceSide;
  readonly type: CeilingEdgeType;
  /** Světová strana stěny z pohledu místnosti (sever nahoře) a jestli má v místnosti okno. */
  readonly facing: string;
  readonly windows: boolean;
  /** Délka u stěny, výška kaslíku (0 = bez kaslíku, mm) a rozvinutá plocha jeho desek (mm²). */
  readonly length: number;
  readonly height: number;
  readonly area: number;
}

const FACING = [
  'východní',
  'severovýchodní',
  'severní',
  'severozápadní',
  'západní',
  'jihozápadní',
  'jižní',
  'jihovýchodní',
] as const;

/** Kterou stranu místnosti stěna uzavírá; místnost je od jejího líce vlevo. */
function facingOf({ a, b }: CeilingWallSide): string {
  const angle = Math.atan2(a.x - b.x, b.y - a.y);
  return FACING[(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? '';
}

const hasWindow = (m: Model, wallId: Id): boolean =>
  Object.values(m.openings).some(
    (o) => o.hostId === wallId && !!o.fill && m.windowTypes[o.fill.typeId]?.kind === 'window',
  );

/** Čela podle dvojic úrovní a tvaru v pořadí, v jakém v podhledu jsou. */
export function edgeRows(m: Model, s: CeilingSolved): EdgeSummary[] {
  const nameOf = (id: Id) => s.levels.find((l) => l.id === id)?.name ?? BASE_LEVEL_NAME;
  const rows = new Map<string, EdgeSummary>();
  for (const { run, profile } of profiledRuns(m, s)) {
    if (run.place === 'wall' || run.wall) continue;
    const own = run.upper?.ceilingId === s.ceiling.id;
    const height = run.top - run.bottom;
    const upper = run.upper && {
      id: own ? run.upper.levelId : `${run.upper.ceilingId}/${run.upper.levelId}`,
      name: own ? nameOf(run.upper.levelId) : 'sousední podhled',
    };
    const key = [run.levelId, upper?.id, Math.round(height), run.type.id].join('|');
    const length = chainLength(run.chain);
    const was = rows.get(key);
    rows.set(key, {
      type: run.type,
      lower: { id: run.levelId, name: nameOf(run.levelId) },
      upper,
      pair: [run.levelId, upperKey(s.ceiling.id, run.upper)],
      height,
      length: (was?.length ?? 0) + length,
      area: (was?.area ?? 0) + length * profile.spread,
      runs: [...(was?.runs ?? []), { at: runMiddle(run), length }],
    });
  }
  return [...rows.values()];
}

/** Ukončení u stěn po stěnách; stěna, u které podhled neleží, v seznamu není. */
export function wallRows(m: Model, s: CeilingSolved): WallEdgeSummary[] {
  const rows = new Map<string, WallEdgeSummary>();
  for (const { run, profile } of profiledRuns(m, s)) {
    if (!run.wall) continue;
    const { wallId, side } = run.wall;
    const key = `${wallId}|${side}`;
    const length = chainLength(run.chain);
    const was = rows.get(key);
    rows.set(key, {
      ...{ wallId, side, type: run.type },
      facing: facingOf(run.wall),
      windows: hasWindow(m, wallId),
      height: Math.max(was?.height ?? 0, run.place === 'edge' ? run.top - run.bottom : 0),
      length: (was?.length ?? 0) + length,
      area: (was?.area ?? 0) + length * profile.spread,
    });
  }
  return [...rows.values()];
}
