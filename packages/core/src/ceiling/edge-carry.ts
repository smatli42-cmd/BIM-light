// Výjimka tvaru jednoho úseku hrany drží na svém místě: bod výjimky jde s úrovní, která hranici dělá (posun, rozměr),
// nebo s místností, když hranici dělá pás po obvodu.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { boxOf, type LevelBox } from './level-box.ts';
import { ringPoints } from './ring.ts';
import {
  BASE_LEVEL,
  FREE_EDGE,
  NEXT_CEILING,
  type Ceiling,
  type CeilingEdgeUse,
  type CeilingRing,
} from './types.ts';

/** Opsaný obdélník tvaru i s oblouky. */
export const ringBox = (r: CeilingRing): LevelBox =>
  boxOf(r.bulges ? ringPoints({ points: r.points, bulges: r.bulges }) : r.points);

/** Podhled s jinými volbami hran; prázdný seznam se neukládá. */
export function withEdges(c: Ceiling, edges: readonly CeilingEdgeUse[]): Ceiling {
  const { edges: _old, ...rest } = c;
  return edges.length ? { ...rest, edges } : rest;
}

/** Vlastní tvar, který hranici dvou úrovní dělá: ta z nich, která je v pořadí výš. */
function ownerShape(c: Ceiling, u: CeilingEdgeUse): CeilingRing | null {
  const l = [...(c.levels ?? [])].reverse().find((x) => x.id === u.a || x.id === u.b);
  if (l) return l.shape.kind === 'own' ? l.shape : null;
  return c.outline.kind === 'own' ? c.outline : null;
}

const mapped = (p: Vec2, from: LevelBox, to: LevelBox): Vec2 => ({
  x: to.x0 + ((p.x - from.x0) * (to.x1 - to.x0)) / (from.x1 - from.x0 || 1),
  y: to.y0 + ((p.y - from.y0) * (to.y1 - to.y0)) / (from.y1 - from.y0 || 1),
});

/** Výjimka na novém místě; nepohnutá zůstane táž, ať se podhled nehlásí jako změněný. */
const placed = (u: CeilingEdgeUse, at: Vec2): CeilingEdgeUse =>
  u.at && dist(u.at, at) < 1e-6 ? u : { ...u, at };

/** Výjimky po změně tvarů; `rooms` = obdélník místnosti před a po (hranice pásu). Bez výjimek vrací týž podhled. */
export function carryEdges(before: Ceiling, after: Ceiling, rooms?: readonly [LevelBox, LevelBox]): Ceiling {
  if (!after.edges?.some((u) => u.at)) return after;
  const edges = after.edges.map((u) => {
    const [was, now] = [ownerShape(before, u), ownerShape(after, u)];
    if (!u.at) return u;
    if (was && now) return was === now ? u : placed(u, mapped(u.at, ringBox(was), ringBox(now)));
    return !was && !now && rooms ? placed(u, mapped(u.at, ...rooms)) : u;
  });
  return edges.every((u, i) => u === after.edges?.[i]) ? after : { ...after, edges };
}

/** Bez voleb hran, jejichž úroveň v podhledu už není. */
export function keptEdges(c: Ceiling): Ceiling {
  if (!c.edges) return c;
  const ids = new Set<Id>([BASE_LEVEL, FREE_EDGE, NEXT_CEILING, ...(c.levels ?? []).map((l) => l.id)]);
  return withEdges(
    c,
    c.edges.filter((u) => ids.has(u.a) && ids.has(u.b)),
  );
}
