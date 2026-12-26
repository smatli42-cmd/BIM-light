// Tah panelu nebo dílu po jeho ploše (standard-rucni-kresleni 2.3–2.10, služba PlaneDrag): kus se mění živě příkazem
// item.update, celý tah je jeden krok Zpět. Pohled, který ukazuje jen jeden směr plochy (bok z čela), v druhém kusem
// nehne. Sedák a opěrák mezi skříněmi se táhnou jen nahoru a dolů.
import {
  betweenOf,
  faceFrame,
  faceOf,
  snapOnFace,
  spotPoint,
  type FaceMount,
  type FaceSnap,
  type Id,
  type Item,
  type Vec2,
  type Vec3,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import type { PlaneDragHost, PlaneDragStep } from './plane-drag.ts';

/** Převod bodu projektu na plochu, ve které se táhne (mm). */
export type OnPlane = (p: Vec3) => Vec2;

export interface ItemDragOpts {
  readonly plane: OnPlane;
  /** Dosah přichycení v mm. */
  readonly tol: number;
  readonly click: () => void;
  /** Po tahu zůstane kus vybraný. */
  readonly moved: () => void;
}

/** Osa plochy (u nebo v) promítnutá do roviny tahu. */
function axes(s: Session, mount: FaceMount, plane: OnPlane) {
  const f = faceFrame(s.model, mount.host, mount.side, mount.u);
  if (!f) return null;
  const at = (u: number, v: number) => plane(spotPoint(f, mount.side, u, v));
  const o = at(mount.u, mount.v);
  const dir = (p: Vec2) => ({ x: p.x - o.x, y: p.y - o.y });
  return { f, at, u: dir(at(mount.u + 1, mount.v)), v: dir(at(mount.u, mount.v + 1)) };
}
const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;
const seen = (a: Vec2) => Math.hypot(a.x, a.y) > 0.5;

type Move = (d: Vec2, free: boolean) => PlaneDragStep | null;

function onFace(s: Session, it: Item, mount: FaceMount, o: ItemDragOpts): Move | null {
  const x = axes(s, mount, o.plane);
  if (!x || !(seen(x.u) || seen(x.v))) return null;
  const base = s.model;
  const keep = seen(x.u) ? (seen(x.v) ? undefined : 'v') : 'u';
  const { host, side, angle, kind } = mount;
  const guide = (g: FaceSnap['guides'][number]): readonly [Vec2, Vec2] => {
    const pts = x.f.rings.flat();
    const other = pts.map((p) => (g.axis === 'u' ? p.y : p.x));
    const [a, b] = [Math.min(...other), Math.max(...other)];
    return g.axis === 'u' ? [x.at(g.at, a), x.at(g.at, b)] : [x.at(a, g.at), x.at(b, g.at)];
  };
  return (d, free) => {
    const spot = { host, side, seen: 'both' as const, u: mount.u + dot(d, x.u), v: mount.v + dot(d, x.v) };
    const snap = snapOnFace(base, it, spot, { angle, tol: free ? 0 : o.tol, keep });
    if (!snap) return null;
    const { u, v } = snap.mount;
    s.run('item.update', { itemId: it.id, mount: { kind, host, side, u, v, angle } });
    return { at: x.at(u, v), label: snap.label, guides: snap.guides.map(guide) };
  };
}

/** Hostitel tahu kusu; null = kus v téhle rovině tahem posunout nejde. */
export function itemDragHost(s: Session, itemId: Id, o: ItemDragOpts): PlaneDragHost | null {
  const it = s.model.items[itemId];
  const [face, between] = it ? [faceOf(it), betweenOf(it)] : [];
  if (!it || !(face || between)) return null;
  const up = o.plane({ ...it.point, z: 1 }).y - o.plane({ ...it.point, z: 0 }).y;
  const lift: Move = (d) => {
    if (!between) return null;
    const { kind, cabinets, pose } = between;
    const level = Math.round(between.level + d.y);
    s.run('item.update', { itemId, mount: { kind, cabinets, pose, level } });
    return { at: o.plane({ ...it.point, z: it.elevation + d.y }), label: null };
  };
  const move = face ? onFace(s, it, face, o) : up > 0.5 ? lift : null;
  if (!move) return null;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  return {
    axis: between ? 'y' : null,
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    apply: move,
    cancel: () => s.changed(),
    commit: () => {
      if (mark) s.editor.squash(mark, between ? 'Posunout výšku panelu' : 'Posunout po ploše');
      o.moved();
    },
    click: o.click,
  };
}
