// Plátno editoru skříně (navrh-editor-skrine 2.2, E1): čelo, svislý řez nebo půdorys skříně. Kresba z jádra
// (drawCabinetEditorView, drawView) přes stejné vykreslení primitiv jako řez; zvolený dílec je zvýrazněný.
// Velké plátno: klik vybere část (session/cabinet-editor-pick.ts), kolečko přiblíží. Malé: klik ho prohodí
// s velkým.
import { editorCutOf, type Vec2 } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { SELECT } from '../../render/overlay.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import { pickedBoardsOf, pickParentSpace, pickSpaces } from '../../session/cabinet-board.ts';
import { editorPick } from '../../session/cabinet-editor-pick.ts';
import { dimLabelAt, paintFrontOverlay, type DimLabel } from './front-overlay.ts';
import { DimInput } from './DimInput.tsx';
import { cutAt, cutHit, paintCut } from './cut-drag.ts';
import { attachEditorKeys } from './editor-keys.ts';
import type { Session } from '../../session/session.ts';

export type { EditorViewKind } from './editor-drawing.ts';
import { boardRing, drawingOf, fit, type EditorViewKind } from './editor-drawing.ts';

function paint(
  canvas: HTMLCanvasElement,
  s: Session,
  v: Viewport,
  id: string,
  kind: EditorViewKind,
  ui: Ui,
): DimLabel[] {
  const ctx = canvas.getContext('2d');
  const d = drawingOf(s.model, id, kind);
  const c = s.model.cabinets?.[id];
  if (!ctx || !d || !c) return [];
  canvas.dataset['primitives'] = String(d.primitives.length);
  const ratio = globalThis.devicePixelRatio || 1;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(0, 0, v.width, v.height);
  const r: RenderContext = { ctx, v, pens: s.model.display.penTable, scale: d.scale, paper: s.paper };
  drawDrawing(r, d);
  const labels = kind === 'front' ? paintFrontOverlay(ctx, v, s.model, c) : [];
  if (kind === 'plan') {
    const mid = paintCut(ctx, v, s.model, c, ui.cut);
    canvas.dataset['cut'] = JSON.stringify([Math.round(mid.x), Math.round(mid.y)]);
  }
  // Čísla kót pro testy a čtečky (poloha na plátně, hodnota).
  canvas.dataset['dims'] = JSON.stringify(labels.map((l) => [Math.round(l.x), Math.round(l.y), l.dim.value]));
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 2;
  for (const b of pickedBoardsOf(id)) {
    const ring = boardRing(s.model, id, kind, b);
    if (!ring) continue;
    ctx.beginPath();
    ring.forEach((p, i) => {
      const q = v.toScreen(p);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  return labels;
}

function fitCanvas(canvas: HTMLCanvasElement, v: Viewport) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

/** Klik do pohledu: číslo kóty → políčko; jinak výběr části (editorPick – Ctrl / Shift přidá). */
function click(s: Session, id: string, kind: EditorViewKind, v: Viewport, q: Vec2, e: MouseEvent, ui: Ui) {
  const label = dimLabelAt(ui.labels, q.x, q.y);
  if (label) {
    e.preventDefault(); // fokus zůstane políčku kóty, ne plátnu
    return ui.onDim(label);
  }
  editorPick(s, id, kind, v.toWorld(q), e.ctrlKey || e.metaKey || e.shiftKey, 5 / v.s);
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
function down(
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
  if (kind === 'plan' && startCutDrag(canvas, s, id, v, q, ui, redraw)) return e.preventDefault();
  click(s, id, kind, v, q, e, ui);
}

/** Tab = nadřazená přihrádka (Revit), Esc = zrušit výběr přihrádek i dílců. */
function keyDown(s: Session, id: string, e: KeyboardEvent) {
  if (e.key === 'Tab' && pickParentSpace(s, id)) e.preventDefault();
  if (e.key === 'Escape') pickSpaces(s, id, []);
}

interface Ui {
  labels: DimLabel[];
  onDim: (l: DimLabel) => void;
  /** Poloha řezu během tahu v půdorysu (null = netáhne se). */
  cut: number | null;
}

function screenAt(canvas: HTMLCanvasElement, e: MouseEvent): Vec2 {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function attach(
  canvas: HTMLCanvasElement,
  s: Session,
  id: string,
  kind: EditorViewKind,
  main: boolean,
  ui: Ui,
) {
  const v = new Viewport();
  let frame = 0;
  let fitted = false;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!fitted) fit(v, s.model, id, kind);
      fitted = true;
      ui.labels = paint(canvas, s, v, id, kind, ui);
    });
  };
  const resize = () => (fitCanvas(canvas, v), (fitted = false), schedule());
  const at = (e: MouseEvent) => screenAt(canvas, e);
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    v.zoomAt(at(e), e.deltaY < 0 ? 1.15 : 1 / 1.15);
    schedule();
  };
  const onDown = (e: MouseEvent) => main && down(canvas, s, id, kind, v, e, ui, schedule);
  const onKey = (e: KeyboardEvent) => keyDown(s, id, e);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const off = s.subscribe(() => schedule());
  const offFont = onDrawingFontLoaded(schedule);
  const offKeys = main ? attachEditorKeys(canvas, s, id) : () => undefined;
  if (main) canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('keydown', onKey);
  return () => {
    cancelAnimationFrame(frame);
    canvas.removeEventListener('keydown', onKey);
    observer.disconnect();
    off();
    offFont();
    offKeys();
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('mousedown', onDown);
  };
}

/** Plátno jednoho pohledu editoru; malé (main = false) se klikem prohodí s velkým (`onSwap`). */
export function EditorCanvas(p: {
  s: Session;
  id: string;
  kind: EditorViewKind;
  main: boolean;
  onSwap?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [dim, setDim] = useState<DimLabel | null>(null);
  const ui = useRef<Ui>({ labels: [], onDim: setDim, cut: null });
  useEffect(
    () => (ref.current ? attach(ref.current, p.s, p.id, p.kind, p.main, ui.current) : undefined),
    [p.s, p.id, p.kind, p.main],
  );
  const canvas = (
    <canvas
      ref={ref}
      class={p.main ? 'drawing cab-editor-main' : 'drawing cab-editor-small'}
      data-testid={p.main ? 'cab-editor-main' : `cab-editor-small-${p.kind}`}
      title={p.main ? undefined : 'Klik: prohodit s velkým pohledem'}
      onClick={p.main ? undefined : p.onSwap}
      tabIndex={p.main ? 0 : -1}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
  if (!p.main) return canvas;
  return (
    <>
      {canvas}
      {dim && <DimInput s={p.s} id={p.id} l={dim} done={() => setDim(null)} />}
    </>
  );
}
