// Tah konce společného dílu v půdorysu editoru sestavy (A5d akceptační list 6–8, standard-rucni-kresleni 2.3–2.12):
// hostitel pro společnou službu tahu (PlaneDrag – 4 px, Alt bez přichycení, Esc, jeden krok Zpět). Poloha konce,
// přichycení k hranám kusů a stěn, navázání na kus a délku počítá jádro (dragSharedEnd); během tahu se kreslí
// jen náhled, jediný příkaz assembly.updateSharedPart až po puštění (Rozhodl Code A5d-4, riziko A5c-1). Číslo psané během tahu = odsazení (Tab přepne na délku dílu), Enter potvrdí.
import {
  dragSharedEnd,
  type Id,
  type SharedEnd,
  type SharedEndDrag,
  type SharedEndGrip,
} from '@bim-light/core';
import { PlaneDrag, type PlaneDragHost } from '../../interaction/plane-drag.ts';
import { useEffect, useState } from 'preact/hooks';
import { setEndDragging, setEndLive } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';

/** Stav tahu, který kreslí velký pohled (náhled, přichycení, okénko s čísly). */
export interface EndDragState extends StageDrag {
  readonly kind: 'end';
  readonly id: Id;
  readonly end: SharedEnd;
  /** Osa pohledu, po které se konec táhne ('y' = kolmé rameno v půdorysu), a poloha úchopu na druhé ose. */
  readonly dir: 'x' | 'y';
  readonly across: number;
  /** Původní poloha konce po ose (duch). */
  readonly x0: number;
  field: 'offset' | 'length';
  last: SharedEndDrag | null;
  drag: PlaneDrag;
  key?(k: string): boolean;
}

/** Začne tah konce dílu `id`; souřadnice jsou v soustavě sestavy (x po ose, y dozadu, mm). */
export function startEndDrag(
  s: Session,
  id: Id,
  g: Pick<SharedEndGrip, 'end' | 'dir' | 'x'>,
  at: { x: number; y: number },
  px: { x: number; y: number },
  tolMm: number,
  click: () => void,
): EndDragState {
  const { end, dir, x: x0 } = g;
  const across = dir === 'x' ? at.y : at.x;
  const st = { kind: 'end', id, end, dir, across, x0, field: 'offset', last: null } as Omit<
    EndDragState,
    'drag'
  > & {
    drag?: PlaneDrag;
  };
  const host: PlaneDragHost = {
    axis: dir,
    pickUp: true,
    begin: () => undefined,
    rollback: () => undefined,
    apply(d, free) {
      const typed = st.drag?.view().typed;
      const value = typed ? Number(typed) : NaN;
      const exact = Number.isFinite(value) ? { field: st.field, value } : undefined;
      const r = dragSharedEnd(s.model, id, end, x0 + d[dir], { tol: tolMm, free, ...(exact && { exact }) });
      st.last = r;
      const ok = r && !r.error;
      setEndLive(s, ok ? { id, end, offset: Math.round(r.offset), length: Math.round(r.length) } : null);
      if (!r || r.error) return null;
      return { at: dir === 'x' ? { x: r.x, y: at.y } : { x: at.x, y: r.x }, label: r.snap?.label ?? null };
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
    click,
  };
  st.drag = new PlaneDrag(host, at, px);
  const done = st as EndDragState;
  done.key = (k) => endDragKey(done, k);
  return done;
}

/** Klávesa během tahu: Tab přepne pole (odsazení / délka), ostatní jde službě tahu. */
export function endDragKey(st: EndDragState, k: string): boolean {
  if (!st.drag.active) return false;
  if (k === 'Tab') {
    st.field = st.field === 'offset' ? 'length' : 'offset';
    return true;
  }
  return st.drag.key(k);
}

/** Bod pod myší v mm pohledu sestavy a v px stránky. */
export interface Mm {
  x: number;
  y: number;
  px: number;
  py: number;
}

/** Tah v půdorysu editoru (konec dílu nebo zapuštění soklu): služba tahu a klávesy navíc (Tab). */
export interface StageDrag {
  readonly drag: PlaneDrag;
  key?(k: string): boolean;
}

/** Tah: pohyb a puštění myši a klávesy (čísla, Tab, Enter, Esc) jdou do tahu, dokud běží. */
export function useDragEvents(
  s: Session,
  drag: StageDrag | null,
  toMm: (e: MouseEvent) => Mm | null,
  end: () => void,
) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!drag) return;
    setEndDragging(s, true);
    const move = (e: PointerEvent) => {
      const m = toMm(e);
      if (m) drag.drag.move({ x: m.x, y: m.y }, { x: e.clientX, y: e.clientY }, e.altKey);
      tick((n) => n + 1);
    };
    const up = () => {
      drag.drag.up();
      if (!drag.drag.active) end();
    };
    const key = (e: KeyboardEvent) => {
      if (!(drag.key ? drag.key(e.key) : drag.drag.key(e.key))) return;
      e.preventDefault();
      e.stopPropagation();
      if (!drag.drag.active) end();
      else tick((n) => n + 1);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key, true);
    return () => {
      setEndDragging(s, false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key, true);
    };
  }, [drag]);
}
