// Plátno editoru razítka: velikost podle okna, kreslení v dalším snímku a předání myši / kláves do BlockInput.
import { blockOnSheet, type Vec2 } from '@bim-light/core';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import type { Session } from '../../session/session.ts';
import type { BlockInput } from './block-input.ts';
import { paintBlock } from './block-paint.ts';
import { onImageLoaded } from '../../render/image-cache.ts';
import { wheelZoomStep } from '../../canvas/wheel.ts';

type Handlers = Record<string, (e: never) => void>;

/** Přiblížení na celé razítko, s náhledem na listu na celý list (V3b). */
function fitBlock(input: BlockInput) {
  const z = input.size();
  if (!input.preview) return input.v.zoomToBox(-5, -5, z.w + 5, z.h + 5);
  const p = (input.place() ?? blockOnSheet(input.preview, z)).paper;
  input.v.zoomToBox(p.x - 5, p.y - 5, p.x + p.w + 5, p.y + p.h + 5);
}

/** Kreslení: poprvé přiblíží na celé razítko (s náhledem na list), pak jen překreslí. */
function painter(canvas: HTMLCanvasElement, s: Session, input: BlockInput): () => void {
  const ctx = canvas.getContext('2d');
  let fitted = false;
  return () => {
    if (!ctx) return;
    if ((!fitted || input.refit) && input.v.width > 0) {
      fitBlock(input);
      fitted = true;
      input.refit = false;
    }
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    canvas.dataset['view'] = JSON.stringify({ s: input.v.s, ox: input.v.ox, oy: input.v.oy });
    paintBlock(ctx, s, input);
    input.onPaint();
  };
}

function mouseHandlers(canvas: HTMLCanvasElement, input: BlockInput, schedule: () => void) {
  const at = (e: MouseEvent): Vec2 => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const on: Handlers = {
    wheel: (e: WheelEvent) => (e.preventDefault(), input.v.zoomAt(at(e), wheelZoomStep(e)), schedule()),
    mousedown: (e: MouseEvent) => (
      canvas.focus(),
      input.down(at(e), e.button, e.shiftKey, e.altKey, e.ctrlKey || e.metaKey),
      schedule()
    ),
    dblclick: () => (input.dbl(), schedule()),
    mouseleave: () => ((input.cursor = null), input.draft.edit.leave(), schedule()),
  };
  const onWin: Handlers = {
    // Mimo plátno bez tahu není co kreslit.
    mousemove: (e: MouseEvent) => {
      if (e.target !== canvas && !e.buttons) return;
      input.move(at(e), e.shiftKey, e.altKey);
      schedule();
    },
    mouseup: () => (input.up(), schedule()),
  };
  return { on, onWin };
}

/** Zapojí posluchače; vrátí jejich odpojení. */
function listen(canvas: HTMLCanvasElement, s: Session, input: BlockInput, schedule: () => void): () => void {
  const { on, onWin } = mouseHandlers(canvas, input, schedule);
  const onKey = (e: KeyboardEvent) => {
    if (document.activeElement !== canvas || !input.key(e)) return;
    e.preventDefault();
    e.stopPropagation();
    s.changed();
  };
  for (const [k, f] of Object.entries(on))
    canvas.addEventListener(k, f as EventListener, k === 'wheel' ? { passive: false } : undefined);
  for (const [k, f] of Object.entries(onWin)) window.addEventListener(k, f as EventListener);
  canvas.addEventListener('keydown', onKey);
  return () => {
    for (const [k, f] of Object.entries(on)) canvas.removeEventListener(k, f as EventListener);
    for (const [k, f] of Object.entries(onWin)) window.removeEventListener(k, f as EventListener);
    canvas.removeEventListener('keydown', onKey);
  };
}

/** Připojí editor razítka k plátnu; vrátí úklid. */
export function attachBlockCanvas(canvas: HTMLCanvasElement, s: Session, input: BlockInput): () => void {
  const paint = painter(canvas, s, input);
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint()));
  };
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    input.v.resize(width, height);
    schedule();
  };
  const unlisten = listen(canvas, s, input, schedule);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const offs = [s.subscribe(schedule), onDrawingFontLoaded(schedule), onImageLoaded(schedule), unlisten];
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    offs.forEach((f) => f());
  };
}
