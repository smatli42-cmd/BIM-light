// Plátno plochy malých 2D tvarů: velikost podle okna, kreslení v dalším snímku, myš a klávesy do ShapeSurface
// (kolečko zoom, prostřední tlačítko posun, Home přiblíží na celek). Klávesy jen při fokusu na plátně.
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { paintSurface } from './paint.ts';
import type { ShapeSurface } from './surface.ts';

type Handlers = Record<string, (e: never) => void>;

function fit(f: ShapeSurface) {
  const b = f.doc().frame();
  f.v.zoomToBox(b.x0, b.y0, b.x1, b.y1);
}

function handlers(canvas: HTMLCanvasElement, f: ShapeSurface, schedule: () => void) {
  const at = (e: MouseEvent): Vec2 => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const on: Handlers = {
    wheel: (e: WheelEvent) => (
      e.preventDefault(),
      f.v.zoomAt(at(e), e.deltaY < 0 ? 1.15 : 1 / 1.15),
      schedule()
    ),
    // Fokus ručně a bez výchozí akce: pole čísla kóty otevřené stiskem si fokus nechá.
    mousedown: (e: MouseEvent) => {
      e.preventDefault();
      canvas.focus();
      f.down(at(e), e.button, e.shiftKey, e.altKey);
      schedule();
    },
    dblclick: () => (f.dbl(), schedule()),
    mouseleave: () => (f.leave(), schedule()),
    contextmenu: (e: MouseEvent) => e.preventDefault(),
  };
  const onWin: Handlers = {
    mousemove: (e: MouseEvent) => (f.move(at(e), e.shiftKey, e.altKey), schedule()),
    mouseup: () => (f.up(), schedule()),
  };
  return { on, onWin };
}

/** Klávesy plátna: Home přiblíží na celek, ostatní plocha (použitá klávesa nejde dál do okna). */
function keyHandler(s: Session, f: ShapeSurface) {
  return (e: KeyboardEvent) => {
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    const done = e.key === 'Home' ? (fit(f), true) : f.key(k);
    if (!done) return;
    e.preventDefault();
    e.stopPropagation();
    s.changed();
  };
}

/** Připojí plochu k plátnu; vrátí úklid. */
export function attachShapeCanvas(canvas: HTMLCanvasElement, s: Session, f: ShapeSurface): () => void {
  const ctx = canvas.getContext('2d');
  let fitted = false;
  let frame = 0;
  const paint = () => {
    if (!ctx) return;
    if (!fitted && f.v.width > 0) {
      fit(f);
      fitted = true;
    }
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    canvas.dataset['view'] = JSON.stringify({ s: f.v.s, ox: f.v.ox, oy: f.v.oy });
    paintSurface(ctx, f);
    f.onPaint();
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint()));
  };
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    f.v.resize(width, height);
    schedule();
  };
  const onKey = keyHandler(s, f);
  const { on, onWin } = handlers(canvas, f, schedule);
  for (const [k, h] of Object.entries(on))
    canvas.addEventListener(k, h as EventListener, k === 'wheel' ? { passive: false } : undefined);
  for (const [k, h] of Object.entries(onWin)) window.addEventListener(k, h as EventListener);
  canvas.addEventListener('keydown', onKey);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const off = s.subscribe(schedule);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    off();
    for (const [k, h] of Object.entries(on)) canvas.removeEventListener(k, h as EventListener);
    for (const [k, h] of Object.entries(onWin)) window.removeEventListener(k, h as EventListener);
    canvas.removeEventListener('keydown', onKey);
  };
}
