// Plátno editoru skříně (navrh-editor-skrine 2.2, E1): čelo, svislý řez nebo půdorys skříně. Kresba z jádra
// (drawCabinetEditorView, drawView) přes stejné vykreslení primitiv jako řez; zvolený dílec je zvýrazněný.
// Velké plátno: klik vybere dílec (nejbližší k pozorovateli), kolečko přiblíží. Malé: klik ho prohodí s velkým.
import {
  boardBox,
  boxOutline,
  cabinetBox,
  cabinetFrame,
  drawCabinetEditorView,
  drawView,
  editorBoardAt,
  editorBoardRects,
  type EditorBoardRect,
  type Drawing,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { SELECT } from '../../render/overlay.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import { pickBoard, pickedBoardOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';

export type EditorViewKind = 'front' | 'section' | 'plan';

/** Půdorys podlaží skříně (první pohled toho podlaží). */
const planViewOf = (m: Model, storeyId: string) =>
  Object.values(m.views).find((v) => v.storeyId === storeyId)?.id;

/** Kresba a obdélníky dílců podle verze modelu – výběr dílce ani pohyb myši je nepřepočítává. */
const drawings = new WeakMap<Model, Map<string, Drawing | null>>();
const rects = new WeakMap<Model, Map<string, EditorBoardRect[]>>();

function memo<T>(cache: WeakMap<Model, Map<string, T>>, m: Model, key: string, make: () => T): T {
  let byKey = cache.get(m);
  if (!byKey) cache.set(m, (byKey = new Map()));
  if (!byKey.has(key)) byKey.set(key, make());
  return byKey.get(key) as T;
}

function rectsOf(m: Model, id: string, kind: 'front' | 'section'): EditorBoardRect[] {
  const c = m.cabinets?.[id];
  return c ? memo(rects, m, `${id}|${kind}`, () => editorBoardRects(m, c, kind)) : [];
}

function drawingOf(m: Model, id: string, kind: EditorViewKind): Drawing | null {
  return memo(drawings, m, `${id}|${kind}`, () => computeDrawing(m, id, kind));
}

function computeDrawing(m: Model, id: string, kind: EditorViewKind): Drawing | null {
  const c = m.cabinets?.[id];
  if (!c) return null;
  if (kind !== 'plan') return drawCabinetEditorView(m, id, kind);
  const v = planViewOf(m, c.storeyId);
  return v ? drawView(m, v) : null;
}

/** Obrys dílce v souřadnicích kresby pohledu. */
function boardRing(m: Model, id: string, kind: EditorViewKind, boardId: string): Vec2[] | null {
  const c = m.cabinets?.[id];
  const b = c?.boards.find((x) => x.id === boardId);
  if (!c || !b) return null;
  if (kind === 'plan') return boxOutline(cabinetFrame(m, c), boardBox(b));
  return rectsOf(m, id, kind).find((r) => r.boardId === boardId)?.ring ?? null;
}

/** Přiblížení na skříň s okrajem. */
function fit(v: Viewport, m: Model, id: string, kind: EditorViewKind) {
  const c = m.cabinets?.[id];
  if (!c) return;
  const pts =
    kind === 'plan'
      ? boxOutline(cabinetFrame(m, c), cabinetBox(c))
      : rectsOf(m, id, kind).flatMap((r) => r.ring);
  if (!pts.length) return;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  v.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 40);
}

function paint(canvas: HTMLCanvasElement, s: Session, v: Viewport, id: string, kind: EditorViewKind) {
  const ctx = canvas.getContext('2d');
  const d = drawingOf(s.model, id, kind);
  if (!ctx || !d) return;
  canvas.dataset['primitives'] = String(d.primitives.length);
  const ratio = globalThis.devicePixelRatio || 1;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(0, 0, v.width, v.height);
  const r: RenderContext = { ctx, v, pens: s.model.display.penTable, scale: d.scale, paper: s.paper };
  drawDrawing(r, d);
  const picked = pickedBoardOf(id);
  const ring = picked && boardRing(s.model, id, kind, picked);
  if (!ring) return;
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
}

function fitCanvas(canvas: HTMLCanvasElement, v: Viewport) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

function attach(canvas: HTMLCanvasElement, s: Session, id: string, kind: EditorViewKind, main: boolean) {
  const v = new Viewport();
  let frame = 0;
  let fitted = false;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!fitted) fit(v, s.model, id, kind);
      fitted = true;
      paint(canvas, s, v, id, kind);
    });
  };
  const resize = () => (fitCanvas(canvas, v), (fitted = false), schedule());
  const at = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    v.zoomAt(at(e), e.deltaY < 0 ? 1.15 : 1 / 1.15);
    schedule();
  };
  const onDown = (e: MouseEvent) => {
    const c = s.model.cabinets?.[id];
    if (!main || e.button !== 0 || !c || kind === 'plan') return;
    const hit = editorBoardAt(s.model, c, kind, v.toWorld(at(e)), 4 / v.s);
    pickBoard(s, id, hit);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const off = s.subscribe(() => schedule());
  const offFont = onDrawingFontLoaded(schedule);
  if (main) canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mousedown', onDown);
  return () => {
    cancelAnimationFrame(frame);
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
  useEffect(
    () => (ref.current ? attach(ref.current, p.s, p.id, p.kind, p.main) : undefined),
    [p.s, p.id, p.kind, p.main],
  );
  return (
    <canvas
      ref={ref}
      class={p.main ? 'drawing cab-editor-main' : 'drawing cab-editor-small'}
      data-testid={p.main ? 'cab-editor-main' : `cab-editor-small-${p.kind}`}
      title={p.main ? undefined : 'Klik: prohodit s velkým pohledem'}
      onClick={p.main ? undefined : p.onSwap}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
