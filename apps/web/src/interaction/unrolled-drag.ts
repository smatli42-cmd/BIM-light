// Tažení v okně Rozvinutý pas (Z3, návrh základů 3.5, maketa N5): svislá hrana odskoku do stran mění vzdálenost od
// začátku, nahoru a dolů výšku po modulu; prostup jde za myší. Tah vede plane-drag.ts, mění příkazy footing.*.
import {
  draggedDrop,
  snapAlong,
  solvedFooting,
  stepRange,
  unrolledFooting,
  type Id,
  type UnrolledFooting,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { gripAt } from '../render/unrolled-footing.ts';
import { SNAP_PX, type Session } from '../session/session.ts';
import type { PlaneDragHost, PlaneDragStep } from './plane-drag.ts';

export type AlongHit = { readonly kind: 'step' | 'opening'; readonly id: Id };

/** Odskok (svislá hrana i úchyt) nebo prostup pod bodem okna (px). */
export function hitAlong(u: UnrolledFooting, v: Viewport, p: Vec2): AlongHit | null {
  const step = u.steps.find((st) => {
    const [g, half] = [gripAt(st, v), Math.max(8, ((st.high - st.low) * v.s) / 2 + 6)];
    return Math.abs(p.x - g.x) <= 9 && Math.abs(p.y - g.y) <= half;
  });
  if (step) return { kind: 'step', id: step.id };
  const w = v.toWorld(p);
  const tol = v.px(4);
  const o = u.openings.find(
    ({ opening: x, z0, z1 }) =>
      Math.abs(w.x - x.at) <= x.width / 2 + tol && w.y >= z0 - tol && w.y <= z1 + tol,
  );
  return o ? { kind: 'opening', id: o.opening.id } : null;
}

interface Move {
  readonly command: string;
  readonly params: object;
  readonly step: PlaneDragStep;
}

/** Krok tahu odskoku: větší z obou posunů rozhodne, zda se mění vzdálenost, nebo výška. */
function stepMove(
  s: Session,
  u: UnrolledFooting,
  id: Id,
  v: Viewport,
  d: Vec2,
  free: boolean,
  typed: boolean,
) {
  const st = u.steps.find((x) => x.id === id);
  const strip = solvedFooting(s.model, u.id);
  if (!st || !strip) return null;
  const middle = (st.low + st.high) / 2;
  const make = (p: object, at: Vec2, label: string | null): Move => ({
    command: 'footing.updateStep',
    params: { footingId: u.id, stepId: id, ...p },
    step: { at, label },
  });
  if (Math.abs(d.y) > Math.abs(d.x)) {
    const drop = typed ? Math.round(st.drop - d.y) : draggedDrop(u, st, d.y);
    return drop ? make({ drop }, { x: st.at, y: middle + d.y }, `výška ${drop}`) : null;
  }
  const snap = typed
    ? { at: st.at + d.x, label: null }
    : snapAlong(u, st.at + d.x, v.px(SNAP_PX), { free, except: id });
  const [lo, hi] = stepRange(s.model, strip) ?? [0, u.length];
  const at = Math.max(lo, Math.min(hi, snap.at));
  return make({ at }, { x: at, y: middle }, snap.label ?? `${Math.round(at)} od začátku`);
}

function openingMove(u: UnrolledFooting, id: Id, v: Viewport, d: Vec2, free: boolean, typed: boolean) {
  const o = u.openings.find((x) => x.opening.id === id);
  if (!o) return null;
  const { opening: x, z0, z1 } = o;
  const along = Math.abs(d.x) >= Math.abs(d.y);
  const by = typed || free ? 1 : 10;
  const snap = typed
    ? { at: x.at + d.x, label: null }
    : snapAlong(u, x.at + (along ? d.x : 0), v.px(SNAP_PX), { free, except: id, width: x.width });
  const at = along ? Math.max(x.width / 2, Math.min(u.length - x.width / 2, snap.at)) : x.at;
  const bottom = along ? x.bottom : Math.round((x.bottom + d.y) / by) * by;
  const move: Move = {
    command: 'footing.updateOpening',
    params: { footingId: u.id, openingId: id, ...(along ? { at } : { bottom }) },
    step: {
      at: { x: at, y: (z0 + z1) / 2 + bottom - x.bottom },
      label: along ? (snap.label ?? `${Math.round(at)} od začátku`) : `dno ${bottom}`,
    },
  };
  return move;
}

/** Hostitel tahu: náhled dělá příkaz sám, puštění je jeden krok Zpět. */
export function alongDragHost(s: Session, footingId: Id, hit: AlongHit, v: Viewport): PlaneDragHost | null {
  const u = unrolledFooting(s.model, footingId);
  if (!u) return null;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  let last: Vec2 = { x: 1, y: 0 };
  let typed = false;
  return {
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    cancel: () => s.changed(),
    commit() {
      if (mark) s.editor.squash(mark, hit.kind === 'step' ? 'Posun odskoku' : 'Posun prostupu');
      s.changed();
    },
    click: () => s.changed(),
    // Číslo = posun po ose, kterou se právě táhne.
    typedDelta(n) {
      typed = true;
      const across = Math.abs(last.y) > Math.abs(last.x);
      return across ? { x: 0, y: Math.sign(last.y) * n } : { x: (Math.sign(last.x) || 1) * n, y: 0 };
    },
    apply(d, free) {
      last = d;
      const move =
        hit.kind === 'step'
          ? stepMove(s, u, hit.id, v, d, free, typed)
          : openingMove(u, hit.id, v, d, free, typed);
      if (!move) return null;
      // Při tahu se nemožná poloha jen nepoužije, u čísla program řekne proč.
      if (typed) s.run(move.command, move.params);
      else s.editor.execute(move.command, move.params);
      s.changed();
      return move.step;
    },
  };
}
