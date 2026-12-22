// Tah nožky a soklové lišty v editoru skříně (navrh-nozky 3.7) přes společnou službu tahu: nožka mění
// odsazení od boku a od čela všem nožkám souměrně, lišta zapuštění. Přichycení k pravidlu počítá jádro
// (legDrag, setbackDrag), Alt = po 1 mm, číslo = posun o délku, Esc zruší, celý tah = jeden krok Zpět.
import {
  legAt,
  legBox,
  legDims,
  legDrag,
  plinthRail,
  plinthRailAt,
  setbackDrag,
  viewMap,
  type Cabinet,
  type EditorDim,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { PlaneDragHost, PlaneDragStep } from '../../interaction/plane-drag.ts';
import { SELECT } from '../../render/overlay.ts';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { dimStyle, paintDim, type DimLabel } from './front-overlay.ts';

/** Posun bodu ve vlastní soustavě pohledu od začátku tahu. */
type Step = (c: Cabinet, moved: Vec2, free: boolean, tol: number) => { at: Vec2; label: string } | null;

function railStep(s: Session, id: string, kind: EditorViewKind, rail: { y: number }, p0: Vec2): Step {
  return (c, d, free, tol) => {
    const r = setbackDrag(c, rail.y + (kind === 'plan' ? d.y : d.x), free, tol);
    s.run('cabinet.setPlinth', { cabinetId: id, setback: r.setback });
    return { at: kind === 'plan' ? { x: p0.x, y: r.y } : { x: r.y, y: p0.y }, label: r.label };
  };
}

function legStep(s: Session, id: string, kind: EditorViewKind, leg: string, p0: Vec2): Step {
  return (c, d, free, tol) => {
    const k = legBox(s.model, c, leg);
    if (!k) return null;
    const [x, y] = [k.x + k.dx / 2, k.y + k.dy / 2];
    const to =
      kind === 'plan' ? { x: x + d.x, y: y + d.y } : kind === 'front' ? { x: x + d.x } : { y: y + d.x };
    const r = legDrag(s.model, c, leg, to, free, tol);
    if (!r) return null;
    if (Object.keys(r.legs).length) s.run('cabinet.setCorpus', { cabinetId: id, legs: r.legs });
    const at = kind === 'plan' ? r.at : { x: kind === 'front' ? r.at.x : r.at.y, y: p0.y };
    return { at, label: r.label };
  };
}

/** Hostitel tahu nožky nebo lišty pod kurzorem (null = nic). */
export function legDragHost(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  const c = s.model.cabinets?.[id];
  if (!c) return null;
  const w0 = v.toWorld(q);
  const from = (w: Vec2) => viewMap(s.model, c, kind).from(w);
  const p0 = from(w0);
  const rail = plinthRailAt(c, kind, p0, 3 / v.s) ? plinthRail(c) : null;
  const leg = rail ? null : legAt(s.model, c, kind, p0, 2 / v.s);
  const step = rail ? railStep(s, id, kind, rail, p0) : leg ? legStep(s, id, kind, leg, p0) : null;
  if (!step) return null;
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  const label = rail ? 'Zapuštění soklu' : 'Posunout nožky';
  return {
    axis: kind === 'plan' ? null : 'x',
    begin: () => {
      mark = s.editor.mark();
      // Dočasné kóty taženého kusu.
      pickBoard(s, id, rail ? rail.id : leg);
    },
    rollback: () => void (mark && s.editor.rollback(mark)),
    apply(d, free): PlaneDragStep | null {
      const now = s.model.cabinets?.[id];
      const p = from({ x: w0.x + d.x, y: w0.y + d.y });
      const r = now && step(now, { x: p.x - p0.x, y: p.y - p0.y }, free, 8 / v.s);
      return r ? { at: viewMap(s.model, c, kind).to(r.at), label: r.label } : null;
    },
    cancel: () => s.changed(),
    commit: () => {
      if (mark) s.editor.squash(mark, label);
      s.changed();
    },
    click,
  };
}

const cache = new WeakMap<Model, Map<string, EditorDim[]>>();

/** Dočasné kóty vybrané nožky nebo lišty; číslo jde klikem přepsat (DimInput). */
export function paintLegDims(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  kind: EditorViewKind,
): DimLabel[] {
  const [one, more] = pickedBoardsOf(c.id);
  if (!one || more) return [];
  let by = cache.get(m);
  if (!by) cache.set(m, (by = new Map()));
  const key = `${c.id}|${kind}|${one}`;
  const dims = by.get(key) ?? legDims(m, c, kind, one);
  by.set(key, dims);
  if (!dims.length) return [];
  dimStyle(ctx, SELECT);
  return dims.map((d) => paintDim(ctx, v, d));
}
