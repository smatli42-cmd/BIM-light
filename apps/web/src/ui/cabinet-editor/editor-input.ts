// Myš a klávesy velkého pohledu editoru skříně (vyčleněno z EditorCanvas.tsx, velikost souboru): klik na
// číslo kóty, výběr části, tah řezu v půdorysu, Tab / Esc.
import { editorCutOf, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { pickParentSpace, pickSpaces } from '../../session/cabinet-board.ts';
import {
  dimToolClick,
  dimToolFinish,
  dimToolOn,
  dimToolSnap,
  escapeDimTool,
  pickDim,
  pickedDimOf,
} from '../../session/cabinet-dim-tool.ts';
import { pickAutoDim, pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { editorPick } from '../../session/cabinet-editor-pick.ts';
import type { Session } from '../../session/session.ts';
import { startBoardDrag } from './board-drag.ts';
import { startUserDimDrag } from './user-dim-drag.ts';
import { cutAt, cutHit } from './cut-drag.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { dimLabelAt, type DimLabel } from './front-overlay.ts';

/** Klik do pohledu: číslo kóty → políčko; jinak výběr části (editorPick – Ctrl / Shift přidá). */
export function click(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  e: MouseEvent,
  ui: Ui,
) {
  const w = v.toWorld(q);
  if (dimToolOn(id)) return dimToolClick(s, id, kind, w, 8 / v.s);
  const label = dimLabelAt(ui.labels, q.x, q.y);
  const t = label?.dim.target;
  // Vlastní a automatické kóty se nevybírají najednou (Delete by smazal i zapomenutý výběr).
  if (t?.kind === 'user') {
    pickAutoDim(s, id, null);
    return pickDim(s, id, t.id);
  }
  if (pickedDimOf(id)) pickDim(s, id, null);
  const add = e.ctrlKey || e.metaKey || e.shiftKey;
  if (t?.kind === 'auto') {
    // Klik kótu vybere (Ctrl / Shift přidá); klik na jedinou vybranou otevře políčko čísla.
    const only = pickedAutoDimsOf(id);
    if (add || only.length !== 1 || only[0] !== t.key) return pickAutoDim(s, id, t.key, add);
    e.preventDefault();
    return ui.onDim(label as DimLabel);
  }
  if (pickedAutoDimsOf(id).length) pickAutoDim(s, id, null);
  if (label) {
    e.preventDefault(); // fokus zůstane políčku kóty, ne plátnu
    return ui.onDim(label);
  }
  editorPick(s, id, kind, w, add, 5 / v.s);
}

/** Tah čáry řezu v půdorysu: náhled během tahu, při puštění příkaz cabinet.setEditorCut. */
function startCutDrag(
  canvas: HTMLCanvasElement,
  s: Session,
  id: string,
  v: Viewport,
  q: Vec2,
  ui: Ui,
  redraw: () => void,
) {
  const c = s.model.cabinets?.[id];
  if (!c || !cutHit(v, s.model, c, q)) return false;
  ui.cut = cutAt(v, s.model, c, q);
  const move = (e: MouseEvent) => ((ui.cut = cutAt(v, s.model, c, screenAt(canvas, e))), redraw());
  const up = () => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
    const at = ui.cut;
    ui.cut = null;
    if (at !== null && Math.abs(at - editorCutOf(c)) > 0.05)
      s.run('cabinet.setEditorCut', { cabinetId: id, at });
    else redraw();
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
  redraw();
  return true;
}

/** Stisk myši ve velkém pohledu: tah řezu v půdorysu, jinak klik (kóta, výběr). */
export function down(
  canvas: HTMLCanvasElement,
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  e: MouseEvent,
  ui: Ui,
  redraw: () => void,
) {
  if (e.button !== 0) return;
  const q = screenAt(canvas, e);
  if (kind === 'plan' && !dimToolOn(id) && startCutDrag(canvas, s, id, v, q, ui, redraw))
    return e.preventDefault();
  const tap = () => click(s, id, kind, v, q, e, ui);
  const at = (ev: MouseEvent) => screenAt(canvas, ev);
  if (!dimToolOn(id) && !dimLabelAt(ui.labels, q.x, q.y) && startUserDimDrag(s, id, kind, v, q, at, tap))
    return e.preventDefault();
  const free = kind === 'front' && !dimToolOn(id) && !dimLabelAt(ui.labels, q.x, q.y);
  if (free && startBoardDrag(s, id, v, q, at, tap)) return e.preventDefault();
  tap();
}

/** Tab = nadřazená přihrádka (Revit), Esc = zrušit výběr přihrádek i dílců, Enter = usadit řetěz kóty. */
export function keyDown(s: Session, id: string, e: KeyboardEvent, ui?: Ui) {
  if (e.key === 'Enter' && dimToolFinish(s, id, ui?.hover ?? null)) return e.preventDefault();
  if (e.key === 'Tab' && pickParentSpace(s, id)) e.preventDefault();
  if (e.key === 'Escape' && !escapeDimTool(s, id)) pickSpaces(s, id, []);
}

/** Pohyb myši: s nástrojem Kóta náhled přichyceného bodu. */
export function hover(s: Session, id: string, kind: EditorViewKind, v: Viewport, q: Vec2, ui: Ui): boolean {
  const next = dimToolOn(id) ? dimToolSnap(s, id, kind, v.toWorld(q), 8 / v.s) : null;
  if (!next && !ui.hover) return false;
  ui.hover = next;
  return true;
}

export interface Ui {
  labels: DimLabel[];
  onDim: (l: DimLabel) => void;
  /** Přichycený bod nástroje Kóta pod kurzorem (null = nástroj vypnutý). */
  hover: Vec2 | null;
  /** Poloha řezu během tahu v půdorysu (null = netáhne se). */
  cut: number | null;
}

export function screenAt(canvas: HTMLCanvasElement, e: MouseEvent): Vec2 {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
