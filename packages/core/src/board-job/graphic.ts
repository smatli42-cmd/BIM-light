// Grafika na ploše dílce rukou (atyp A6): přichycení k hranám, osám a sousedům, řídicí kóta a náhled obrysu. Klik do kresby
// i tah hotové grafiky berou místo odsud, takže výsledek je stejný jako příkaz z náhledu.
import { cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { graphicLines } from '../cabinet/graphic-decals.ts';
import type { CabinetGraphic, GraphicAt } from '../cabinet/graphic-types.ts';
import {
  atFromCentre,
  boardFace,
  graphicBox,
  graphicCentre,
  graphicExtent,
  graphicProblem,
  graphicsOf,
  onFacePoint,
  toFacePoint,
  type BoardFace,
  type GraphicFitting,
} from '../cabinet/graphic.ts';
import { alongAxis } from '../cabinet/fitting-side.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { UpholsterySide } from '../cabinet/upholstery-types.ts';
import { graphicFrom } from '../commands/cabinet/graphic-fields.ts';
import { CommandFailure } from '../commands/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { centreFromEdges } from '../item/face-edges.ts';
import { snapRect, type FaceGuide, type FaceSpan } from '../item/face-snap.ts';
import { boardSides, type FaceSpot } from '../item/face-spot.ts';
import type { MountSide } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';
import { boxSolid } from './ghost.ts';
import { neighbours, rectSpans, toCabinet } from './rect.ts';
import type { GraphicJob, JobAim, JobPlan } from './types.ts';

/** Bod plochy v soustavě projektu. */
export function graphicSpace(m: Model, c: Cabinet, b: Board, side: UpholsterySide): (p: Vec2) => Vec3 {
  const [f, face] = [cabinetFrame(m, c), boardFace(b, side)];
  return (p) => {
    const q = onFacePoint(face, p);
    return { ...toPlan(f, q.x, q.y), z: f.z0 + q.z };
  };
}

/** Místo (u, v) ručního umístění na ploše grafiky (x doprava, y nahoru) a zpět. */
function spotMap(b: Board, face: BoardFace) {
  const flat = b.orientation === 'flat';
  const o = face.origin;
  return {
    to(u: number, v: number): Vec2 {
      if (flat) return toFacePoint(face, { x: b.x + u, y: b.y + v, z: o.z });
      const { along, z } = toCabinet(b, u, v);
      return toFacePoint(face, alongAxis(b) === 'x' ? { x: along, y: o.y, z } : { x: o.x, y: along, z });
    },
    from(p: Vec2): Vec2 {
      const q = onFacePoint(face, p);
      if (flat) return { x: q.x - b.x, y: q.y - b.y };
      return { x: q[alongAxis(b)] - b[alongAxis(b)], y: q.z - uncutBoard(b).z };
    },
  };
}

/** Grafika jako uložení na ploše (rozvinutá deska); null = je na hraně, ta se nerozvíjí. */
export function graphicSpot(c: Cabinet, b: Board, f: GraphicFitting) {
  if (!boardSides(b).includes(f.side)) return null;
  const face = boardFace(b, f.side);
  const at = spotMap(b, face).from(graphicCentre(face, f.graphic));
  return { host: { board: [c.id, b.id] as const }, side: f.side as MountSide, u: at.x, v: at.y };
}

/** Jiná grafika, výřezy a kusy na téže ploše. */
function beside(m: Model, c: Cabinet, b: Board, side: UpholsterySide, except?: string): FaceSpan[] {
  const face = boardFace(b, side);
  const own = graphicsOf(c)
    .filter((x) => x.b.id === b.id && x.f.side === side && x.f.id !== except)
    .map(({ f }): FaceSpan => {
      const [p, e] = [graphicCentre(face, f.graphic), graphicExtent(f.graphic)];
      return { u: [p.x - e.w / 2, p.x + e.w / 2], v: [p.y - e.h / 2, p.y + e.h / 2] };
    });
  if (!boardSides(b).includes(side)) return own;
  const { to } = spotMap(b, face);
  const others = neighbours(m, { host: { board: [c.id, b.id] }, side }, b).map((s): FaceSpan => {
    const [p, q] = [to(s.u[0], s.v[0]), to(s.u[1], s.v[1])];
    return { u: [Math.min(p.x, q.x), Math.max(p.x, q.x)], v: [Math.min(p.y, q.y), Math.max(p.y, q.y)] };
  });
  return [...own, ...others];
}

export interface GraphicPlace {
  readonly at: GraphicAt;
  readonly centre: Vec2;
  readonly guides: readonly FaceGuide[];
  readonly label: string | null;
  readonly count: number;
}

/** Místo grafiky se středem u `p`: psaná vzdálenost zleva a shora má přednost, jinak přichycení; volně na celé mm. */
export function placeGraphic(
  m: Model,
  c: Cabinet,
  b: Board,
  f: Pick<GraphicFitting, 'side' | 'graphic'> & { readonly id?: string },
  p: Vec2,
  aim: JobAim & { readonly keep?: 'u' | 'v' | undefined },
): GraphicPlace {
  const [face, e] = [boardFace(b, f.side), graphicExtent(f.graphic)];
  const x = { ...{ u0: 0, u1: face.w, v0: 0, v1: face.h, flip: false }, ...e };
  const { tol, pick = 0, keep, left = null, top = null } = aim;
  // Kurzor za krajem desky = doraz na kraj.
  const stop = (at: number, size: number, all: number) =>
    tol && size < all ? Math.min(all - size / 2, Math.max(size / 2, at)) : at;
  const near = {
    u: keep === 'u' ? p.x : stop(p.x, e.w, face.w),
    v: keep === 'v' ? p.y : stop(p.y, e.h, face.h),
  };
  const snap = snapRect(x, beside(m, c, b, f.side, f.id), near, { tol, pick, keep });
  const own = centreFromEdges(x, { ...(left !== null && { left }), ...(top !== null && { top }) });
  const held = (axis: 'u' | 'v') => !tol || keep === axis || snap.guides.some((g) => g.axis === axis);
  const whole = (mid: number, size: number) => Math.round(mid - size / 2) + size / 2;
  // Celý milimetr drží ta mezera, od které vede řídicí kóta.
  const [far, low] = [f.graphic.at.x.from === 'right', f.graphic.at.y.from === 'bottom'];
  const [u, v] = [
    far ? face.w - whole(face.w - snap.u, e.w) : whole(snap.u, e.w),
    low ? whole(snap.v, e.h) : face.h - whole(face.h - snap.v, e.h),
  ];
  const centre = {
    x: left !== null ? own.u : held('u') ? snap.u : u,
    y: top !== null ? own.v : held('v') ? snap.v : v,
  };
  const typed = left !== null || top !== null;
  return {
    ...{ centre, at: atFromCentre(face, e, centre, f.graphic.at), count: snap.count },
    ...{ guides: typed ? [] : snap.guides, label: typed ? null : snap.label },
  };
}

const X = { left: 'left', right: 'right', center: 'centerX' } as const;
const Y = { top: 'top', bottom: 'bottom', center: 'centerY' } as const;
/** Řídicí kóty jako pole příkazů cabinet.addGraphic a cabinet.updateGraphic. */
export const atParams = ({ x, y }: GraphicAt): Readonly<Record<string, number>> => ({
  [X[x.from]]: x.mm,
  [Y[y.from]]: y.mm,
});

type Made = Partial<JobPlan> & Pick<JobPlan, 'command'>;
const no = (problem: string): Made => ({ command: { name: '', params: {} }, problem });

/** Grafika v ruce: přesouvaná, nebo nová s výchozí velikostí podle plochy; text = proč to nejde. */
function inHand(
  m: Model,
  c: Cabinet,
  b: Board,
  side: UpholsterySide,
  j: GraphicJob,
): CabinetGraphic | string {
  if (j.moving) {
    const own = graphicsOf(c).find((x) => x.f.id === j.moving);
    const { angle } = j.graphic;
    return own ? { ...own.f.graphic, ...(angle !== undefined && { angle }) } : 'Grafika mezitím zmizela.';
  }
  try {
    return graphicFrom(m, b, side, j.graphic);
  } catch (e) {
    if (e instanceof CommandFailure) return e.message;
    throw e;
  }
}

/** Plán kliku s grafikou v ruce. */
export function graphicPlan(
  { m, c, b, spot, aim }: { m: Model; c: Cabinet; b: Board; spot: FaceSpot; aim: JobAim },
  j: GraphicJob,
): Made {
  const side = spot.side as UpholsterySide;
  const g = inHand(m, c, b, side, j);
  if (typeof g === 'string') return no(g);
  const face = boardFace(b, side);
  const { to, from } = spotMap(b, face);
  const f: GraphicFitting = { id: j.moving ?? '', kind: 'graphic', host: b.id, side, graphic: g };
  const r = placeGraphic(m, c, b, f, to(spot.u, spot.v), aim);
  const made: GraphicFitting = { ...f, graphic: { ...g, at: r.at } };
  const own = { host: b.id, side, ...atParams(r.at) };
  const e = graphicExtent(g);
  const spans = rectSpans(
    { u0: 0, u1: face.w, v0: 0, v1: face.h, flip: false },
    { u: r.centre.x, v: r.centre.y, ...e },
  );
  return {
    spans: spans.map((s) => ({ ...s, a: from(s.a), b: from(s.b) })),
    guides: r.guides.map(({ axis, at }) => ({
      axis,
      at: axis === 'u' ? from({ x: at, y: 0 }).x : from({ x: 0, y: at }).y,
    })),
    ...{ label: r.label, count: r.count, problem: graphicProblem(m, b, side, made.graphic) },
    command: j.moving
      ? {
          name: 'cabinet.updateGraphic',
          params: { cabinetId: c.id, graphicId: j.moving, ...j.graphic, ...own },
        }
      : { name: 'cabinet.addGraphic', params: { cabinetId: c.id, ...j.graphic, ...own } },
    solids: [boxSolid(m, c, graphicBox(b, made))],
    lines: graphicLines(m, c, made),
  };
}
