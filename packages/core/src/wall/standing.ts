// Stěna, která u konce stojí nad nižší napojenou stěnou, aniž by s ním byla napojená: zeď vikýře nebo patra nad
// nízkou obvodovou zdí (docs/STAV-napojeni.md bod 16). Konec nad nižší stěnou pak dojde jen k jejímu bližšímu líci.
import { clipSegment } from '../covering/clip-line.ts';
import { cross, dist, dot, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { absence, type Absence, type Standing } from '../junction/absence.ts';
import { meet } from '../junction/curve.ts';
import { armOf, curveAt, frameNear, type Arm, type Frame } from '../junction/frame.ts';
import { endNode } from '../junction/nodes.ts';
import { wallBox } from '../junction/outline.ts';
import { crossOrder, nearFace } from '../junction/travel.ts';
import type { Model } from '../model/types.ts';
import { layeredTop, wallHeight } from '../wall-height/resolve.ts';
import { canJoinStatus } from './auto-connect.ts';
import { NO_OPENINGS, wallGeometry } from './geometry.ts';
import { allWalls, getWall, wallSection } from './queries.ts';
import type { Wall } from './types.ts';

export interface Stander {
  readonly end: PathEnd;
  /** Napojená stěna, v jejíž tloušťce (nad ní nebo pod ní) stěna stojí. */
  readonly over: Id;
  readonly id: Id;
  readonly bottom: number;
  readonly top: number;
  /** Vzdálenost bližšího líce ve směru ven z konce (mm); konec zastaví ta nejbližší. */
  readonly near: number;
}

/** Stěna skoro rovnoběžná s koncem (do 15°) ho nezastaví. */
const PARALLEL = Math.sin(Math.PI / 12);

/** Konec stěny a stěny, na které je napojený. */
function partners(model: Model, wall: Wall, end: PathEnd): { arm: Arm; others: Frame[] } | null {
  const node = endNode(model, wall.id, end);
  if (node.kind === 'free') return null;
  const arm = armOf(model, wall, end);
  if (node.kind === 'tee')
    return { arm, others: [frameNear(model, getWall(model, node.hostId), arm.origin)] };
  const rest = node.arms.filter((a) => a.wallId !== wall.id);
  return { arm, others: rest.map((a) => armOf(model, getWall(model, a.wallId), a.end)) };
}

const building = (m: Model, w: Wall) => m.storeys[w.storeyId]?.buildingId;

/** Stěny, které spolu s `wall` stojí a jejichž obálka obsahuje místo `at`. */
const wallsAt = (model: Model, wall: Wall, at: Vec2, skip: ReadonlySet<Id>) =>
  allWalls(model).filter((w) => {
    if (w.outline || skip.has(w.id) || w.variant.kind !== wall.variant.kind) return false;
    if (!canJoinStatus(w.status, wall.status) || building(model, w) !== building(model, wall)) return false;
    const [x0, y0, x1, y1] = wallBox(model, w);
    return at.x >= x0 && at.x <= x1 && at.y >= y0 && at.y <= y1;
  });

/** Úsek osy konce v tloušťce napojené stěny; null = souběžná stěna. */
function crossing(arm: Arm, axis: number, other: Frame): [Vec2, Vec2] | null {
  if (Math.abs(cross(arm.out, other.tangent)) < PARALLEL) return null;
  const line = curveAt(arm, axis);
  const a = meet(line, curveAt(other, nearFace(arm, other)), arm.origin);
  const b = meet(line, curveAt(other, crossOrder(arm, other).far), arm.origin);
  return a && b ? [a, b] : null;
}

/** Stěny nad (pod) napojenými stěnami `over` u konců stěny; napojené se vynechají. */
export function standersAt(
  model: Model,
  wall: Wall,
  over: ReadonlySet<Id>,
  joined: readonly Id[],
): Stander[] {
  if (!over.size || wall.outline) return [];
  const skip = new Set([wall.id, ...joined]);
  const { axis } = wallSection(model, wall).faces;
  return (['start', 'end'] as const).flatMap((end) => {
    const p = partners(model, wall, end);
    return (p?.others ?? []).flatMap((other) => {
      const seg = p && over.has(other.wall.id) ? crossing(p.arm, axis, other) : null;
      if (!p || !seg) return [];
      const mid = { x: (seg[0].x + seg[1].x) / 2, y: (seg[0].y + seg[1].y) / 2 };
      return wallsAt(model, wall, mid, skip).flatMap((w) => {
        const hit = standing(model, p.arm, axis, w, seg);
        return hit === null ? [] : [{ end, over: other.wall.id, id: w.id, near: hit, ...levels(model, w) }];
      });
    });
  });
}

function levels(model: Model, w: Wall) {
  const h = wallHeight(model, w);
  return { bottom: h.bottom, top: layeredTop(h) };
}

/** Protíná stěna `w` úsek osy? Vzdálenost jejího bližšího líce od uzlu, jinak null. */
function standing(model: Model, arm: Arm, axis: number, w: Wall, [a, b]: [Vec2, Vec2]): number | null {
  const f = frameNear(model, w, arm.origin);
  if (Math.abs(cross(arm.out, f.tangent)) < PARALLEL || dist(a, b) < 1) return null;
  const body = wallGeometry(model, w, NO_OPENINGS).outlines.map((outer) => ({ outer, holes: [] }));
  if (!clipSegment(body, a, b).length) return null;
  const q = meet(curveAt(arm, axis), curveAt(f, nearFace(arm, f)), arm.origin);
  return q && -dot({ x: q.x - arm.origin.x, y: q.y - arm.origin.y }, arm.out);
}

/** Chybějící stěny ve výšce `z`, co tam u konců stojí místo nich a stěny v rohu jen s vytaženými vrstvami. */
export function absenceAt(
  missing: readonly Id[],
  standers: readonly Stander[],
  z: number,
  bare: readonly Id[] = [],
  clad: readonly Id[] = [],
): Absence {
  const best: Partial<Record<PathEnd, Stander>> = {};
  for (const s of standers) {
    if (!missing.includes(s.over) || s.bottom > z || s.top < z) continue;
    const old = best[s.end];
    if (!old || s.near < old.near) best[s.end] = s;
  }
  const ends: Standing = {
    ...(best.start ? { start: best.start.id } : {}),
    ...(best.end ? { end: best.end.id } : {}),
  };
  return absence(
    missing,
    ends,
    bare,
    clad.filter((id) => missing.includes(id)),
  );
}
