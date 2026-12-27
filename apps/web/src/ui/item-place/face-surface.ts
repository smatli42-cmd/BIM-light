// Rozvinutá deska čelem k uživateli: x zleva doprava při pohledu na plochu, y od spodní hrany (u ležící desky od přední).
import {
  boardIn,
  faceFrame,
  faceRange,
  FITTING_PREFIX,
  graphicsOf,
  itemPickId,
  itemsOnFace,
  toFace,
  type Cabinet,
  type Face,
  type Item,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { itemOnScreen, paintItem } from '../../interaction/item-paint.ts';
import { paintEdges, paintPlace } from '../../interaction/place-paint.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { graphicRing } from './face-graphics.ts';
import type { SurfaceView } from './SurfaceStage.tsx';

export interface FaceMap {
  readonly w: number;
  readonly h: number;
  readonly flip: boolean;
  /** Bod plochy (u, v) → rozvinutá deska a zpět. */
  readonly to: (p: Vec2) => Vec2;
  readonly from: (p: Vec2) => Vec2;
}

export function faceMap(m: Model, face: Face): FaceMap | null {
  const r = faceRange(m, face.host, face.side);
  if (!r) return null;
  const x = (u: number) => (r.flip ? r.u1 - u : u - r.u0);
  return {
    ...{ w: r.u1 - r.u0, h: r.v1 - r.v0, flip: r.flip },
    to: (p) => ({ x: x(p.x), y: p.y - r.v0 }),
    from: (p) => ({ x: r.flip ? r.u1 - p.x : p.x + r.u0, y: p.y + r.v0 }),
  };
}

const within = (pts: readonly Vec2[], p: Vec2) => {
  const [xs, ys] = [pts.map((q) => q.x), pts.map((q) => q.y)];
  return p.x >= Math.min(...xs) && p.x <= Math.max(...xs) && p.y >= Math.min(...ys) && p.y <= Math.max(...ys);
};

/** Grafika na téhle straně desky pod bodem; později přidaná leží navrchu. */
function graphicAt(m: Model, face: Face, p: Vec2) {
  const c = 'board' in face.host ? m.cabinets[face.host.board[0]] : undefined;
  const b = c && boardIn(c, face);
  if (!c || !b) return null;
  const hit = graphicsOf(c)
    .filter((x) => x.b.id === b.id && x.f.side === face.side && within(graphicRing(m, c, x, face), p))
    .at(-1);
  return hit ? { pick: FITTING_PREFIX + hit.f.id, id: null } : null;
}

export function faceView(s: Session, c: Cabinet, face: Face): SurfaceView | null {
  const m = s.model;
  const f = faceFrame(m, face.host, face.side);
  const map = faceMap(m, face);
  if (!f || !map) return null;
  const { host, side } = face;
  const plane: SurfaceView['surface']['plane'] = (p) => map.to(toFace(f, side, p));
  const items = itemsOnFace(m, face);
  const moving = placeToolOf(c.id)?.moving;
  const still = (it: Item) => it.id !== moving && !pickedBoardsOf(c.id).includes(itemPickId(m, it) ?? '');
  return {
    box: { x0: 0, x1: map.w, z0: 0, z1: map.h },
    surface: {
      plane,
      cursor: (p, tol) => {
        const at = map.from(p);
        return { spot: { host, side, u: at.x, v: at.y, seen: 'both' }, gap: null, tol };
      },
      itemAt: (p) => {
        const hit = items.find((it) => within(itemOnScreen(m, it, plane)?.front ?? [], p));
        const pick = hit && itemPickId(m, hit);
        return pick ? { pick, id: hit.id } : graphicAt(m, face, map.from(p));
      },
    },
    paint: (ctx, to) => {
      for (const it of items) paintItem(ctx, to, m, it, still(it) ? 'klid' : 'vybrany');
      for (const it of items)
        if (it.id !== moving && !still(it) && it.mount?.kind === 'face') paintEdges(ctx, to, m, it, it.mount);
      const plan = paintPlace(ctx, to, s, c.id);
      ctx.canvas.dataset['place'] = plan ? JSON.stringify(plan.mount) : '';
    },
  };
}
