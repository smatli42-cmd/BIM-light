// Plátno okna Editoru 2D (ED2): velikost podle okna, kreslení v dalším snímku, myš a klávesy do hostitele
// (host.ts). Kolečko zoomuje ke kurzoru, prostřední tlačítko posouvá, Home = celé.
import { fieldKeepsKey } from '../../keys/field.ts';
import type { Vec2 } from '@bim-light/core';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import type { Session } from '../../session/session.ts';
import type { Editor2DInput } from './host.ts';
import { paintEditor2D } from './paint.ts';
import { wheelZoomStep } from '../../canvas/wheel.ts';

type Handlers = Record<string, (e: never) => void>;

function painter(canvas: HTMLCanvasElement, s: Session, h: Editor2DInput): () => void {
  const ctx = canvas.getContext('2d');
  return () => {
    if (!ctx) return;
    if (h.refit && h.v.width > 0) {
      h.fit();
      h.refit = false;
    }
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    canvas.dataset['view'] = JSON.stringify({ s: h.v.s, ox: h.v.ox, oy: h.v.oy });
    paintEditor2D(ctx, s, h);
    h.onPaint();
  };
}

function mouseHandlers(canvas: HTMLCanvasElement, h: Editor2DInput, schedule: () => void) {
  const at = (e: MouseEvent): Vec2 => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const on: Handlers = {
    wheel: (e: WheelEvent) => (e.preventDefault(), h.v.zoomAt(at(e), wheelZoomStep(e)), schedule()),
    mousedown: (e: MouseEvent) => (
      canvas.focus(),
      e.button === 1 && e.preventDefault(),
      h.down(at(e), e.button, e.shiftKey, e.altKey, e.ctrlKey || e.metaKey),
      schedule()
    ),
    dblclick: () => (h.dbl(), schedule()),
    mouseleave: () => ((h.cursor = null), h.draft.edit.leave(), schedule()),
  };
  const onWin: Handlers = {
    // Mimo plátno bez tahu není co kreslit.
    mousemove: (e: MouseEvent) => {
      if (e.target !== canvas && !e.buttons) return;
      h.move(at(e), e.shiftKey, e.altKey);
      schedule();
    },
    mouseup: () => (h.up(), schedule()),
  };
  return { on, onWin };
}

function listen(canvas: HTMLCanvasElement, s: Session, h: Editor2DInput, schedule: () => void): () => void {
  const { on, onWin } = mouseHandlers(canvas, h, schedule);
  // Klávesy celého okna (i po kliku do lišty nebo panelu), jen ne při psaní do pole.
  const onKey = (e: KeyboardEvent) => {
    if (fieldKeepsKey(e)) return;
    const done = e.key === 'Home' ? (h.fit(), true) : h.key(e);
    if (!done) return;
    e.preventDefault();
    e.stopPropagation();
    s.changed();
  };
  for (const [k, f] of Object.entries(on))
    canvas.addEventListener(k, f as EventListener, k === 'wheel' ? { passive: false } : undefined);
  for (const [k, f] of Object.entries(onWin)) window.addEventListener(k, f as EventListener);
  window.addEventListener('keydown', onKey);
  return () => {
    for (const [k, f] of Object.entries(on)) canvas.removeEventListener(k, f as EventListener);
    for (const [k, f] of Object.entries(onWin)) window.removeEventListener(k, f as EventListener);
    window.removeEventListener('keydown', onKey);
  };
}

/** Připojí okno Editoru 2D k plátnu; vrátí úklid. */
export function attachEditor2DCanvas(canvas: HTMLCanvasElement, s: Session, h: Editor2DInput): () => void {
  const paint = painter(canvas, s, h);
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint()));
  };
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    h.v.resize(width, height);
    schedule();
  };
  const unlisten = listen(canvas, s, h, schedule);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const offs = [s.subscribe(schedule), onDrawingFontLoaded(schedule), unlisten];
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    offs.forEach((f) => f());
  };
}
