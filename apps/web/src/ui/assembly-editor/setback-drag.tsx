// Tah zapuštění soklu v půdorysu editoru sestavy (připomínka uživatele k A5d: sokl nešel napozicovat):
// úchop na čele soklu jde jen dozadu / dopředu přes společnou službu tahu (PlaneDrag – klik zvedne úchop,
// číslo = zapuštění, Enter, Esc, Alt bez přichycení). Polohu a přichycení k líci korpusu a čel počítá jádro
// (dragPlinthSetback); jediný příkaz assembly.updateSharedPart { overhang } až na konci tahu.
import { dragPlinthSetback, type Id, type PlinthSetbackDrag } from '@bim-light/core';
import { PlaneDrag, type PlaneDragHost } from '../../interaction/plane-drag.ts';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { StageDrag } from './shared-end-drag.ts';

export interface SetbackDragState extends StageDrag {
  readonly kind: 'setback';
  readonly id: Id;
  /** Původní poloha čela soklu (dozadu) a jeho rozsah po ose. */
  readonly y0: number;
  readonly x0: number;
  readonly x1: number;
  last: PlinthSetbackDrag | null;
}

export function startSetbackDrag(
  s: Session,
  id: Id,
  grip: { y: number; x0: number; x1: number; x: number },
  px: { x: number; y: number },
  tolMm: number,
): SetbackDragState {
  const st = { kind: 'setback', id, y0: grip.y, x0: grip.x0, x1: grip.x1, last: null } as Omit<
    SetbackDragState,
    'drag'
  > & { drag?: PlaneDrag };
  const host: PlaneDragHost = {
    axis: 'y',
    pickUp: true,
    begin: () => undefined,
    rollback: () => undefined,
    apply(d, free) {
      const typed = st.drag?.view().typed;
      const value = typed ? Number(typed) : NaN;
      const exact = Number.isFinite(value) ? { exact: value } : {};
      const r = dragPlinthSetback(s.model, id, grip.y + d.y, { tol: tolMm, free, ...exact });
      st.last = r;
      return r && !r.error ? { at: { x: grip.x, y: r.y }, label: r.snap?.label ?? null } : null;
    },
    cancel: () => {
      st.last = null;
      s.changed();
    },
    commit: () => {
      const r = st.last;
      st.last = null;
      if (r && !r.error) s.run('assembly.updateSharedPart', r.params);
      else s.changed();
    },
    click: () => undefined,
  };
  st.drag = new PlaneDrag(host, { x: grip.x, y: grip.y }, px);
  return st as SetbackDragState;
}

/** Náhled: duch původního čela, nové čelo a popisek přichycení. */
export function SetbackView({ st, at }: { st: SetbackDragState; at: Place }) {
  const r = st.last;
  const [X0, X1] = [at.x + st.x0 * at.k, at.x + st.x1 * at.k];
  const Y = (y: number) => at.y - y * at.k;
  return (
    <g data-testid="asm-setback-drag">
      <line x1={X0} x2={X1} y1={Y(st.y0)} y2={Y(st.y0)} class="d-ghost" />
      {r && !r.error && (
        <line x1={X0} x2={X1} y1={Y(r.y)} y2={Y(r.y)} class="d-prev" data-testid="asm-setback-preview" />
      )}
      {r?.snap && (
        <text x={X1 + 8} y={Y(r.y) + 4} class="d-snapt">
          {r.snap.label}
        </text>
      )}
    </g>
  );
}

/** Okénko u čela soklu: Zapuštění (rozepsané číslo), nebo proč tah nejde. */
export function SetbackTracker(p: { st: SetbackDragState; at: Place; scale: number }) {
  const { st, at } = p;
  const r = st.last;
  if (!r) return null;
  const typed = st.drag.view().typed;
  const left = (at.x + ((st.x0 + st.x1) / 2) * at.k + 16) * p.scale;
  const top = (at.y - r.y * at.k + 24) * p.scale;
  return (
    <div class="tracker asm-tracker" style={{ left: `${left}px`, top: `${top}px` }} data-testid="asm-tracker">
      {r.error ? (
        <div class="field err">{r.error}</div>
      ) : (
        <div class="field on" data-testid="asm-tracker-setback">
          Zapuštění <b>{typed ?? r.overhang}</b>
        </div>
      )}
    </div>
  );
}
