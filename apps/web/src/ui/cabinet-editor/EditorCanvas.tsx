// Plátno editoru skříně (navrh-editor-skrine 2.2, E1): čelo, svislý řez nebo půdorys skříně. Kresba z jádra
// (drawCabinetEditorView, drawView) přes stejné vykreslení primitiv jako řez; zvolený dílec je zvýrazněný.
// Velké plátno: klik vybere část (session/cabinet-editor-pick.ts), kolečko přiblíží. Malé: klik ho prohodí
// s velkým.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { SELECT } from '../../render/overlay.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { dimStyle, localMarks, paintFrontOverlay, paintPlanDims, type DimLabel } from './front-overlay.ts';
import { paintAutoDims } from './auto-dim-overlay.ts';
import { boardDragOn } from './board-drag.ts';
import { resetAutoDimPick } from '../../session/cabinet-auto-dims.ts';
import type { Cabinet } from '@bim-light/core';
import { DimInput } from './DimInput.tsx';
import { paintCut } from './cut-drag.ts';
import { down, hover, keyDown, screenAt, type Ui } from './editor-input.ts';
import { paintUserDims } from './user-dim-overlay.ts';
import { resetDimTool } from '../../session/cabinet-dim-tool.ts';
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
  // Během tahu police / příčky bez kót (připomínka uživatele – police 3).
  const drag = boardDragOn();
  drawDrawing(r, drag ? { ...d, primitives: d.primitives.filter((p) => !p.source.dimensionId) } : d);
  const labels = drag ? [] : overlays(ctx, v, s, c, kind, ui);
  if (kind === 'plan') {
    const mid = paintCut(ctx, v, s.model, c, ui.cut);
    canvas.dataset['cut'] = JSON.stringify([Math.round(mid.x), Math.round(mid.y)]);
  }
  // Čísla kót pro testy a čtečky (poloha na plátně, hodnota).
  const xy = (l: DimLabel) => [Math.round(l.x), Math.round(l.y), l.dim.value];
  const key = (l: DimLabel) => (l.dim.target.kind === 'auto' ? l.dim.target.key : null);
  canvas.dataset['dims'] = JSON.stringify(labels.filter((l) => !key(l)).map(xy));
  canvas.dataset['auto'] = JSON.stringify(labels.filter(key).map((l) => [...xy(l), key(l)]));
  // Převod pro testy: lokální (0, 0) a (1000, 1000) skříně na plátně čela (kóty po dílcích už nejsou).
  if (kind === 'front') canvas.dataset['local'] = JSON.stringify(localMarks(v, s.model, c));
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

/** Kóty nad kresbou: kóty-políčka čela, automatické kóty (klik, výběr) a vlastní kóty. */
function overlays(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
  ui: Ui,
): DimLabel[] {
  const labels =
    kind === 'front' ? paintFrontOverlay(ctx, v, s.model, c) : paintPlanDims(ctx, v, s.model, c, kind);
  if (kind !== 'plan') labels.push(...paintAutoDims(ctx, v, s.model, c, kind));
  dimStyle(ctx);
  labels.push(...paintUserDims(ctx, v, s.model, c, kind, ui.hover));
  return labels;
}

function fitCanvas(canvas: HTMLCanvasElement, v: Viewport) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

/** Přidá posluchače událostí plátna; vrací úklid. */
function listen(canvas: HTMLCanvasElement, on: Record<string, (e: never) => unknown>) {
  const all = Object.entries(on) as [string, EventListener][];
  for (const [k, f] of all) canvas.addEventListener(k, f);
  return () => all.forEach(([k, f]) => canvas.removeEventListener(k, f));
}

/** Kolečko myši přibližuje k místu kurzoru (jen velký pohled). */
function wheelZoom(canvas: HTMLCanvasElement, v: Viewport, redraw: () => void) {
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    v.zoomAt(screenAt(canvas, e), e.deltaY < 0 ? 1.15 : 1 / 1.15);
    redraw();
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });
  return () => canvas.removeEventListener('wheel', onWheel);
}

/** Prostřední tlačítko posouvá pohled (jako v půdorysu programu; připomínka uživatele 7) – všechna okna. */
function middlePan(canvas: HTMLCanvasElement, v: Viewport, redraw: () => void) {
  const onDown = (e: MouseEvent) => {
    if (e.button !== 1) return;
    e.preventDefault();
    let last = screenAt(canvas, e);
    const move = (ev: MouseEvent) => {
      const p = screenAt(canvas, ev);
      v.pan(p.x - last.x, p.y - last.y);
      last = p;
      redraw();
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };
  // Prohlížeč by na prostřední tlačítko zapnul automatické posouvání stránky.
  const noAuto = (e: MouseEvent) => e.button === 1 && e.preventDefault();
  return listen(canvas, { mousedown: onDown, auxclick: noAuto });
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
  const onDown = (e: MouseEvent) => main && down(canvas, s, id, kind, v, e, ui, schedule);
  const onMove = (e: MouseEvent) => main && hover(s, id, kind, v, at(e), ui) && schedule();
  const onKey = (e: KeyboardEvent) => keyDown(s, id, e, ui);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const off = s.subscribe(() => schedule());
  const offFont = onDrawingFontLoaded(schedule);
  const offKeys = main ? attachEditorKeys(canvas, s, id) : () => undefined;
  const offMouse = [
    listen(canvas, { mousedown: onDown, mousemove: onMove, keydown: onKey }),
    middlePan(canvas, v, schedule),
    ...(main ? [wheelZoom(canvas, v, schedule)] : []),
  ];
  return () => {
    cancelAnimationFrame(frame);
    offMouse.forEach((f) => f());
    observer.disconnect();
    off();
    offFont();
    offKeys();
    if (main) {
      resetDimTool();
      resetAutoDimPick();
    }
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
  const ui = useRef<Ui>({ labels: [], onDim: setDim, cut: null, hover: null });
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
      {dim && <DimInput s={p.s} id={p.id} view={p.kind} l={dim} done={() => setDim(null)} />}
    </>
  );
}
