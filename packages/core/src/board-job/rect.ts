// Obdélník na desce (háčky, lišta, zrcadlo, polička, výřez): přichycení, psané míry od hran a převod do soustavy skříně.
import { alongAxis } from '../cabinet/fitting-side.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { centreFromEdges, faceExtent, faceRange, type FaceRange } from '../item/face-edges.ts';
import { itemsOnFace, snapRect, type FaceSnap, type FaceSpan } from '../item/face-snap.ts';
import type { FaceSpot } from '../item/face-spot.ts';
import { faceOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';
import type { JobAim, JobSpan } from './types.ts';

export type RectAt = Omit<FaceSnap, 'mount'> & {
  readonly u: number;
  readonly v: number;
  readonly spans: readonly JobSpan[];
};

/** Výřezy desky a kusy na téže straně, ke kterým se nový obdélník přichytí. */
export function neighbours(m: Model, spot: Pick<FaceSpot, 'host' | 'side'>, b: Board): FaceSpan[] {
  const low = uncutLow(b);
  const cuts = (b.cutouts ?? [])
    .filter((x) => !x.joint && !x.source)
    .map((x): FaceSpan => ({
      u: [x.x - x.width / 2, x.x + x.width / 2],
      v: [low + x.y - x.depth / 2, low + x.y + x.depth / 2],
    }));
  const items = itemsOnFace(m, spot).flatMap((it): FaceSpan[] => {
    const at = faceOf(it);
    const e = at && faceExtent(m, it, at);
    return e ? [{ u: [at.u - e.w / 2, at.u + e.w / 2], v: [at.v - e.h / 2, at.v + e.h / 2] }] : [];
  });
  return [...cuts, ...items];
}

/** O kolik je spodní hrana výš než u nezkráceného boku (společný sokl). */
export const uncutLow = (b: Board): number => (b.orientation === 'flat' ? 0 : b.z - uncutBoard(b).z);

/** Vzdálenosti levé a horní hrany obdélníku od hran plochy při pohledu na ni. */
export function rectSpans(x: FaceRange, at: { u: number; v: number; w: number; h: number }): JobSpan[] {
  const s = x.flip ? 1 : -1;
  const from = x.flip ? x.u1 : x.u0;
  const to = at.u + (s * at.w) / 2;
  const low = Math.max(x.v0, at.v - at.h / 2 - (x.v1 - x.v0) * 0.04);
  const top = at.v + at.h / 2;
  return [
    { key: 'left', a: { x: from, y: low }, b: { x: to, y: low }, mm: (from - to) * s },
    { key: 'top', a: { x: at.u, y: x.v1 }, b: { x: at.u, y: top }, mm: x.v1 - top },
  ];
}

/** Střed obdélníku w × h: psaná vzdálenost má přednost, jinak přichycení ke kurzoru. */
export function rectAt(m: Model, spot: FaceSpot, b: Board, size: { w: number; h: number }, aim: JobAim) {
  const r = faceRange(m, spot.host, spot.side);
  if (!r) return null;
  const x = { ...r, ...size };
  const { left, top } = { left: aim.left ?? null, top: aim.top ?? null };
  const typed = left !== null || top !== null;
  const snap = snapRect(x, neighbours(m, spot, b), spot, {
    tol: aim.tol,
    ...(aim.pick !== undefined && { pick: aim.pick }),
  });
  const own = centreFromEdges(x, { ...(left !== null && { left }), ...(top !== null && { top }) });
  const [u, v] = [left === null ? snap.u : own.u, top === null ? snap.v : own.v];
  const at: RectAt = {
    ...{ u, v, count: snap.count, guides: typed ? [] : snap.guides, label: typed ? null : snap.label },
    spans: rectSpans(r, { u, v, ...size }),
  };
  return at;
}

/** Bod plochy v soustavě skříně: podél desky (x, na boku y) a výška. */
export function toCabinet(b: Board, u: number, v: number): { along: number; z: number } {
  return { along: b[alongAxis(b)] + u, z: uncutBoard(b).z + v };
}

export const boardIn = (c: Cabinet, spot: Pick<FaceSpot, 'host'>): Board | undefined => {
  const { host } = spot;
  return 'board' in host && host.board[0] === c.id ? c.boards.find((b) => b.id === host.board[1]) : undefined;
};
