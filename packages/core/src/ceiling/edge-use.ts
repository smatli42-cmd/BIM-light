// Která uložená volba tvaru platí pro který úsek hrany: výjimka úseku (nejbližší k uloženému bodu), jinak volba celé
// hranice dvou úrovní, u stěny volba stěny.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { FIXED_EDGE, opensWall, STRAIGHT_EDGE, type CeilingEdgeType } from './edge-types.ts';
import type { Side } from './edges.ts';
import { lerp, toSegment } from './segments.ts';
import type { CeilingSolved } from './solve.ts';
import { FREE_EDGE, NEXT_CEILING, type CeilingEdgeUse } from './types.ts';
import { ON_WALL, wallAt, wallEdgeType, wallSides, type CeilingWallSide } from './walls.ts';

/** Jak daleko od uloženého bodu smí úsek ležet, aby mu výjimka zůstala (mm). */
export const USE_REACH = 500;

/** Druhá strana hrany tak, jak se ukládá. */
export const upperKey = (ceilingId: Id, upper: Side['upper']): Id =>
  !upper ? FREE_EDGE : upper.ceilingId === ceilingId ? upper.levelId : NEXT_CEILING;

export const isPair = (u: Pick<CeilingEdgeUse, 'a' | 'b'>, a: Id, b: Id): boolean =>
  (u.a === a && u.b === b) || (u.a === b && u.b === a);

const toRun = (p: Vec2, run: readonly { a: Vec2; b: Vec2 }[]): number =>
  Math.min(...run.map((e) => toSegment(p, [e.a, e.b])));

export interface RunType {
  readonly type: CeilingEdgeType;
  readonly wall: CeilingWallSide | null;
}

/** Stěna za otevřeným kaslíkem: okraj desek leží přesně na šířku kaslíku od jejího líce. */
function coveOf(m: Model, s: CeilingSolved, run: readonly Side[]): RunType | null {
  const [e] = run;
  if (!e || e.place !== 'edge' || e.upper || !s.ceiling.wallEdges?.length) return null;
  const mid = lerp(e.a, e.b, 0.5);
  const l = dist(e.a, e.b) || 1;
  const n = { x: (e.b.y - e.a.y) / l, y: (e.a.x - e.b.x) / l };
  for (const u of s.ceiling.wallEdges) {
    const type = m.ceilingEdgeTypes[u.edgeTypeId];
    if (!type || !opensWall(type.kind)) continue;
    const w = type.width ?? 0;
    const wall = wallAt(wallSides(m, s.room), { x: mid.x + n.x * w, y: mid.y + n.y * w }, ON_WALL);
    if (wall && wallEdgeType(m, s.ceiling, wall).id === type.id) return { type, wall };
  }
  return null;
}

/** Tvary úseků jedné plochy v pořadí úseků. */
export function typesOf(
  m: Model,
  s: CeilingSolved,
  levelId: Id,
  runs: readonly (readonly Side[])[],
): RunType[] {
  const c = s.ceiling;
  const keys = runs.map((r) => (r[0]?.place === 'edge' ? upperKey(c.id, r[0].upper) : null));
  const out = runs.map((r, i): RunType => {
    const wall = r[0]?.wall ?? null;
    if (r[0]?.place === 'wall') return { type: wall ? wallEdgeType(m, c, wall) : FIXED_EDGE, wall };
    const cove = coveOf(m, s, r);
    if (cove) return cove;
    const use = c.edges?.find((u) => !u.at && isPair(u, levelId, keys[i] as Id));
    return { type: (use && m.ceilingEdgeTypes[use.edgeTypeId]) ?? STRAIGHT_EDGE, wall: null };
  });
  for (const u of c.edges ?? []) {
    const type = u.at && m.ceilingEdgeTypes[u.edgeTypeId];
    if (!u.at || !type) continue;
    const at = u.at;
    const [near] = runs
      .map((r, i) => ({ i, d: toRun(at, r) }))
      .filter(({ i }) => keys[i] && !out[i]?.wall && isPair(u, levelId, keys[i] as Id))
      .sort((p, q) => p.d - q.d);
    if (near && near.d <= USE_REACH) out[near.i] = { type, wall: null };
  }
  return out;
}
