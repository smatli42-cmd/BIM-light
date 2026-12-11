// Plátno editoru skříně (navrh-editor-skrine 2.2, E1): čelo, svislý řez nebo půdorys skříně. Kresba z jádra
// (drawCabinetEditorView, drawView) přes stejné vykreslení primitiv jako řez; zvolený dílec je zvýrazněný.
// Velké plátno: klik vybere dílec (nejbližší k pozorovateli), kolečko přiblíží. Malé: klik ho prohodí s velkým.
import { editorBoardAt, editorSpaceAt, type Vec2 } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { SELECT } from '../../render/overlay.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import { pickBoard, pickedBoardOf, pickParentSpace, pickSpaces } from '../../session/cabinet-board.ts';
import { dimLabelAt, paintFrontOverlay, type DimLabel } from './front-overlay.ts';
import { DimInput } from './DimInput.tsx';
import type { Session } from '../../session/session.ts';

export type { EditorViewKind } from './editor-drawing.ts';
import { boardRing, drawingOf, fit, type EditorViewKind } from './editor-drawing.ts';

function paint(
  canvas: HTMLCanvasElement,
  s: Session,
  v: Viewport,
  id: string,
  kind: EditorViewKind,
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
  // Čísla kót pro testy a čtečky (poloha na plátně, hodnota).
  canvas.dataset['dims'] = JSON.stringify(labels.map((l) => [Math.round(l.x), Math.round(l.y), l.dim.value]));
  const picked = pickedBoardOf(id);
  const ring = picked && boardRing(s.model, id, kind, picked);
  if (!ring) return labels;
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ring.forEach((p, i) => {
    const q = v.toScreen(p);
    if (i) ctx.lineTo(q.x, q.y);
    else ctx.moveTo(q.x, q.y);
  });
  ctx.closePath();
  ctx.stroke();
  return labels;
}

function fitCanvas(canvas: HTMLCanvasElement, v: Viewport) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

/** Klik do pohledu: číslo kóty → políčko; na čele přihrádka (Shift přidá), jinak dílec. */
function click(s: Session, id: string, kind: EditorViewKind, v: Viewport, q: Vec2, e: MouseEvent, ui: Ui) {
  const c = s.model.cabinets?.[id];
  if (!c || kind === 'plan') return;
  const label = dimLabelAt(ui.labels, q.x, q.y);
  if (label) {
    e.preventDefault(); // fokus zůstane políčku kóty, ne plátnu
    return ui.onDim(label);
  }
  const w = v.toWorld(q);
  const space = kind === 'front' ? editorSpaceAt(s.model, c, w) : null;
  // Přednost má dílec do 5 px od kurzoru mimo přihrádky (příčka, bok), jinak přihrádka.
  if (space) return pickSpaces(s, id, [space], e.shiftKey);
  pickBoard(s, id, editorBoardAt(s.model, c, kind, w, 5 / v.s));
}

/** Tab = nadřazená přihrádka (Revit), Esc = zrušit výběr přihrádek. */
function keyDown(s: Session, id: string, e: KeyboardEvent) {
  if (e.key === 'Tab' && pickParentSpace(s, id)) e.preventDefault();
  if (e.key === 'Escape') pickSpaces(s, id, []);
}

interface Ui {
  labels: DimLabel[];
  onDim: (l: DimLabel) => void;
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
      ui.labels = paint(canvas, s, v, id, kind);
    });
  };
  const resize = () => (fitCanvas(canvas, v), (fitted = false), schedule());
  const at = (e: MouseEvent) => screenAt(canvas, e);
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    v.zoomAt(at(e), e.deltaY < 0 ? 1.15 : 1 / 1.15);
    schedule();
  };
  const onDown = (e: MouseEvent) => {
    if (main && e.button === 0) click(s, id, kind, v, at(e), e, ui);
  };
  const onKey = (e: KeyboardEvent) => keyDown(s, id, e);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const off = s.subscribe(() => schedule());
  const offFont = onDrawingFontLoaded(schedule);
  if (main) canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('keydown', onKey);
  return () => {
    cancelAnimationFrame(frame);
    canvas.removeEventListener('keydown', onKey);
    observer.disconnect();
    off();
    offFont();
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
  const ui = useRef<Ui>({ labels: [], onDim: setDim });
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
