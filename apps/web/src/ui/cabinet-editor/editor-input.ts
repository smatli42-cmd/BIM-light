// Myš a klávesy velkého pohledu editoru skříně (hostitel plochy pro společnou službu tahu – standard-rucni-
// kresleni RK2): klik na číslo kóty, výběr části, tahy (řez, kóta, úchytka, výřez, dílec), Tab / Esc.
import { userDimAt, type EditorSnapHit, type Vec2 } from '@bim-light/core';
import type { PlaneDragHost } from '../../interaction/plane-drag.ts';
import type { DragSlot } from '../../interaction/plane-surface.ts';
import { boardCutoutPlacing, startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { placeBoardCutout } from './board-cutout-place.ts';
import { cutDragHost, cutoutDragHost, handleDragHost } from './part-drags.ts';
import type { Viewport } from '../../canvas/viewport.ts';
import { pickParentSpace, pickSpaces } from '../../session/cabinet-board.ts';
import {
  dimToolClick,
  dimToolFinish,
  dimToolOn,
  dimToolHit,
  escapeDimTool,
  pickDim,
  pickedDimOf,
} from '../../session/cabinet-dim-tool.ts';
import { pickAutoDim, pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { editorHas, editorPick } from '../../session/cabinet-editor-pick.ts';
import type { Session } from '../../session/session.ts';
import { boardDragHost } from './board-drag.ts';
import { railDragHost } from './rail-drag.ts';
import { legDragHost } from './leg-drag.ts';
import { faceDragHost } from './face-drag.ts';
import { userDimDragHost } from './user-dim-drag.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { dimLabelAt, type DimLabel } from './front-overlay.ts';
import { escapeFaceTool, faceToolOf } from '../../session/cabinet-face-tool.ts';
import { editorToolOn } from '../../session/cabinet-tools.ts';
import { lockTap, userDimTap, type DimMove } from './dim-drive.ts';
import { edgeDragHost } from './edge-drag.ts';
import { faceToolClick } from './face-tool.ts';
import { insideToolClick } from './inside-tool.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { legToolOf } from '../../session/cabinet-leg-tool.ts';
import { legToolClick } from './leg-tool.ts';
import { tableLegDragHost } from './table-leg-drag.ts';
import { menuPageOpen } from '../../session/cabinet-menu.ts';
import { itemUnder, itemViewDrag, placeDown, placeMove } from '../../interaction/place-editor-view.ts';
import { editorView } from './item-view.ts';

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
  if (lockTap(s, id, ui.labels, q)) return;
  const label = dimLabelAt(ui.labels, q.x, q.y);
  const t = label?.dim.target;
  // Vlastní a automatické kóty se nevybírají najednou (Delete by smazal i zapomenutý výběr).
  if (t?.kind === 'user') {
    pickAutoDim(s, id, null);
    pickDim(s, id, t.id);
    // Řídicí kóta (A1a): číslo k přepsání u vybraného dílce, jinak nabídka dílců.
    const open = { input: ui.onDim, menu: (m: DimMove) => ui.onMove?.(m) };
    if (label && userDimTap(s, id, label, open)) e.preventDefault();
    return;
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
  const view = editorView(s, id, kind, v);
  const item = view && itemUnder(view, q);
  // Shift / Ctrl vybírá: číslo se přeskočí, když je pod ním co vybrat (pravidla-interakce: Výběr).
  if (label && !(add && editorHas(s, id, kind, w, 5 / v.s, item))) {
    e.preventDefault(); // fokus zůstane políčku kóty, ne plátnu
    return ui.onDim(label);
  }
  // Klik na čáru vlastní kóty ji vybere (A1: Delete ji pak smaže).
  const line = lineDimAt(s, id, kind, w, 5 / v.s);
  if (line) return pickDim(s, id, line);
  editorPick(s, id, kind, w, add, 5 / v.s, item, !!view?.bare);
}

function lineDimAt(s: Session, id: string, kind: EditorViewKind, w: Vec2, tol: number) {
  const c = s.model.cabinets?.[id];
  return c ? userDimAt(s.model, c, kind, w, tol) : null;
}

/** Hostitel tahu pod kurzorem: řez (půdorys, čelo), kóta, úchytka (čelo), výřez dílce, dílec (čelo). */
function dragHost(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  ui: Ui,
  tap: () => void,
) {
  const preview = (at: number | null) => (ui.cut = at);
  // Noha stolu má přednost před čárou řezu a číslem míry, které přes ni vedou (klik bez tahu je dál jejich).
  // Panel nebo díl před nohou se chytí místo ní, dokud noha není vybraná.
  const view = editorView(s, id, kind, v);
  const bar = tableLegDragHost(s, id, kind, v, q, tap, !!view && !!itemUnder(view, q));
  if (bar) return bar;
  // Číslo míry pod koncem značky řezu zůstává k přepsání, značku jde chytit vedle něj.
  if (dimLabelAt(ui.labels, q.x, q.y)) return null;
  if (kind !== 'section') {
    const cut = cutDragHost(s, id, kind, v, q, preview, tap);
    if (cut) return cut;
  }
  return (
    (view && itemViewDrag(view, q, tap)) ??
    legDragHost(s, id, kind, v, q, tap) ??
    edgeDragHost(s, id, kind, v, q, tap) ??
    userDimDragHost(s, id, kind, v, q, tap) ??
    (kind === 'front' ? handleDragHost(s, id, v, q, tap) : null) ??
    railDragHost(s, id, kind, v, q, tap) ??
    (kind === 'front' ? faceDragHost(s, id, v, q, tap) : null) ??
    cutoutDragHost(s, id, kind, v, q, tap) ??
    (kind === 'front' ? boardDragHost(s, id, v, q, tap) : null)
  );
}

/**
 * Stisk myši ve velkém pohledu: umístění výřezu, jinak hostitel tahu pro službu (spustí ho editor-host.ts),
 * jinak klik (kóta, výběr).
 */
export function down(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  e: MouseEvent,
  ui: Ui,
): PlaneDragHost | null {
  if (e.button !== 0) return null;
  if (placeBoardCutout(s, id, kind, v, q, e.altKey)) return (e.preventDefault(), null);
  if (faceToolClick(s, id, kind, v, q, e.shiftKey)) return (e.preventDefault(), null);
  if (insideToolClick(s, id, kind, v, q)) return (e.preventDefault(), null);
  if (legToolClick(s, id, kind, v, q, e.altKey)) return (e.preventDefault(), null);
  const view = editorView(s, id, kind, v);
  if (view && placeDown(view, q, e.altKey)) return (e.preventDefault(), null);
  const tap = () => click(s, id, kind, v, q, e, ui);
  const host = dimToolOn(id) ? null : dragHost(s, id, kind, v, q, ui, tap);
  if (!host) return (tap(), null);
  e.preventDefault();
  return host;
}

/** Tab = nadřazená přihrádka (Revit), Esc = zrušit výběr přihrádek i dílců, Enter = usadit řetěz kóty. */
export function keyDown(s: Session, id: string, e: KeyboardEvent, ui?: Ui) {
  // A1: nástroje vypíná Esc okna editoru (editor-keys.ts), i když fokus není na plátně.
  if (e.key === 'Escape' && editorToolOn(id)) return;
  if (e.key === 'Escape' && boardCutoutPlacing(id)) return startBoardCutoutPlacing(s, null);
  if (e.key === 'Escape' && escapeFaceTool(s, id)) return;
  if (e.key === 'Enter' && dimToolFinish(s, id, ui?.hover ?? null)) return e.preventDefault();
  if (e.key === 'Tab' && pickParentSpace(s, id)) e.preventDefault();
  // Otevřenou stránku panelu zavře Esc okna, výběr zruší až další.
  if (e.key === 'Escape' && menuPageOpen(id)) return;
  if (e.key === 'Escape' && !escapeDimTool(s, id)) pickSpaces(s, id, []);
}

/** Pohyb myši: s nástrojem Kóta náhled přichyceného bodu. */
export function hover(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  ui: Ui,
  alt = false,
  shift = false,
): boolean {
  if (boardCutoutPlacing(id)) return ((ui.place = q), (ui.placeAlt = alt), true);
  if (legToolOf(id)) return ((ui.facePx = q), (ui.placeAlt = alt), true);
  if (faceToolOf(id) || insideToolOf(id)) return ((ui.facePx = q), (ui.faceShift = shift), true);
  const view = editorView(s, id, kind, v);
  if (view && placeMove(view, q, alt)) return true;
  const w = v.toWorld(q);
  const hit = dimToolOn(id) ? dimToolHit(s, id, kind, w, 8 / v.s) : null;
  const next = dimToolOn(id) ? (hit?.p ?? w) : null;
  if (!next && !ui.hover) return false;
  ui.hover = next;
  ui.snap = hit;
  return true;
}

export interface Ui extends DragSlot {
  labels: DimLabel[];
  onDim: (l: DimLabel) => void;
  /** Přichycený bod nástroje Kóta pod kurzorem (null = nástroj vypnutý). */
  hover: Vec2 | null;
  /** Poloha řezu během tahu (null = netáhne se). */
  cut: number | null;
  /** Kurzor při umisťování výřezu dílce (px). */
  place?: Vec2 | null;
  /** Alt při umisťování = bez přichycení. */
  placeAlt?: boolean;
  /** Nabídka „Vyberte dílec“ u čísla řídicí kóty (A1a). */
  onMove?: (m: DimMove) => void;
  /** Kurzor nástroje Na plochu (px) a Shift = druhý směr rozdělení (A1c). */
  facePx?: Vec2 | null;
  faceShift?: boolean;
  /** Přichycení nástroje Kóta pod kurzorem: značka, popisek, obrys a hrana (A1, standard 2.11). */
  snap?: EditorSnapHit | null;
}
