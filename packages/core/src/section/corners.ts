// Svislý roh v pohledu, který neběží rovnoběžně s fasádou (pootočený dům, zkušební stavby 9-1): přední líc se
// v místě u láme do jiného směru. Taková hrana je vidět, i když se v ní dva líce dotýkají v jedné hloubce.
import { clipRect, rect, type PlanePolygon } from '../covering/polygon.ts';
import { SMOOTH_DEG } from '../stair/solid-edges.ts';
import type { ViewMark } from '../window/view-marks.ts';
import type { FrontDepth } from './front.ts';

/** Vzorky líce vedle hrany (mm): dál než tolerance hran, blíž než nejužší líc. */
const NEAR = 2;
const FAR = 6;
/** Největší skok hloubky, který je ještě navazující líc (mm). */
const STEP = 1;
const SMOOTH = (SMOOTH_DEG * Math.PI) / 180;
/** Líc čelem k pohledu (rad). */
const FLAT = 0.01;
const BIG = 1e7;

/** Směr líce na jedné straně místa u a hloubka, kterou má prodloužený až do u; null = líc tu není. */
function side(front: (u: number) => number, u: number, dir: 1 | -1) {
  const [a, b] = [front(u + dir * NEAR), front(u + dir * FAR)];
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const slope = (b - a) / (dir * (FAR - NEAR));
  return { angle: Math.atan(slope), at: a - dir * NEAR * slope };
}

/** Láme se v místě u líc do jiného směru (bez skoku v hloubce)? */
export function bends(front: (u: number) => number, u: number): boolean {
  const [l, r] = [side(front, u, -1), side(front, u, 1)];
  return !!l && !!r && Math.abs(l.at - r.at) < STEP && Math.abs(l.angle - r.angle) > SMOOTH;
}

/** Pokos napojené stěny: líc čelem k pohledu přejde do šikmého řezu, který je uvnitř spoje – hrana tu není. */
const mitre = (front: (u: number) => number, u: number): boolean =>
  ([-1, 1] as const).some((dir) => Math.abs(side(front, u, dir)?.angle ?? 1) < FLAT);

/** Roh stěn, který není jen pokosem spoje v rovném líci (stěny domu pootočeného k pohledu). */
export const wallCorner = (front: (u: number) => number, u: number): boolean =>
  bends(front, u) && !mitre(front, u);

/** Rohy uvnitř obrysu prvku (deska, volný konec stěny) jako hrany tvaru; výšky podle plochy bez otvorů. */
export function cornerMarks(front: FrontDepth, shapes: readonly PlanePolygon[], wall = false): ViewMark[] {
  return (front.breaks ?? [])
    .filter((u) => (wall ? wallCorner(front, u) : bends(front, u)))
    .flatMap((u) =>
      clipRect(shapes, rect(u - 0.5, -BIG, u + 0.5, BIG)).map((p): ViewMark => {
        const ys = p.outer.map((q) => q.y);
        return {
          role: 'hrana tvaru',
          points: [
            { x: u, y: Math.min(...ys) },
            { x: u, y: Math.max(...ys) },
          ],
          closed: false,
          dashed: false,
        };
      }),
    );
}
