import { fieldKeepsKey } from '../keys/field.ts';
import { useEffect, useRef } from 'preact/hooks';
import type { Controller, RawPointer } from '../interaction/controller.ts';
import { planNeedsPaint, planPainter } from '../render/window-paint.ts';
import { activate } from '../session/windows.ts';
import type { Session } from '../session/session.ts';
import { onDrawingFontLoaded } from '../render/drawing-font.ts';
import { planKey, registerSurface } from '../ai/live/live-surfaces.ts';

const raw = (e: MouseEvent, el: HTMLElement): RawPointer => {
  const r = el.getBoundingClientRect();
  return {
    x: e.clientX - r.left,
    y: e.clientY - r.top,
    button: e.button,
    shift: e.shiftKey,
    ctrl: e.ctrlKey || e.metaKey,
    alt: e.altKey,
  };
};

/** Klávesy a puštění tlačítka myši (i mimo plátno) pro aktivní okno; vrací úklid. */
function attachKeys(canvas: HTMLCanvasElement, controller: Controller, isActive: () => boolean) {
  const onKey = (e: KeyboardEvent) => {
    if (fieldKeepsKey(e) || !isActive()) return;
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    if (controller.key(k)) e.preventDefault();
  };
  const onUp = (e: MouseEvent) => isActive() && controller.up(raw(e, canvas));
  window.addEventListener('keydown', onKey);
  window.addEventListener('mouseup', onUp);
  return () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('mouseup', onUp);
  };
}

/** Překreslování, velikost plátna a klávesy; vrací úklid. */
function attachCanvas(
  canvas: HTMLCanvasElement,
  session: Session,
  controller: Controller,
  index: number,
): () => void {
  const isActive = () => session.active === index;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const painter = planPainter(ctx, session, index);
  let frame = 0;
  // Smazané plátno (změna velikosti) a nově načtené písmo vynutí vykreslení i neaktivního okna.
  let forced = false;
  const paint = () => {
    frame = 0;
    const ratio = window.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    painter(forced);
    forced = false;
  };
  const schedule = (force = false) => {
    forced ||= force;
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    session.windows[index]?.viewport.resize(width, height);
    schedule(true);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  // Pohyb kurzoru, posun a zoom překreslí jen aktivní okno (revize 58-1).
  const off = session.subscribe((kind) => planNeedsPaint(session, index, kind) && schedule());
  const offFont = onDrawingFontLoaded(() => schedule(true));
  const offKeys = attachKeys(canvas, controller, isActive);
  // Snímek pro AI (most naživo M2): překreslit hned a přečíst ve stejném snímku.
  const now = () => (cancelAnimationFrame(frame), (forced = true), paint(), canvas);
  const offSurface = registerSurface(session, planKey(index), { kind: '2d', draw: now });
  // Zavřené okno (dvojklik otevře editor) událost odjezdu kurzoru nepošle a karta prvku by zůstala viset.
  const gone = () => session.cursor.inside && controller.leave();
  return () => (offSurface(), observer.disconnect(), off(), offFont(), offKeys(), gone());
}

/**
 * Plátno výkresu jednoho okna: převádí události na body a překresluje při změně, která se ho týká. Neaktivní okno
 * se klikem nebo kolečkem stane aktivním (koncepce rozhraní, část 2 E).
 */
export function DrawingCanvas(props: { session: Session; controller: Controller; index?: number }) {
  const { session, controller } = props;
  const index = props.index ?? 0;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(
    () => (ref.current ? attachCanvas(ref.current, session, controller, index) : undefined),
    [session, controller, index],
  );

  const el = () => ref.current as HTMLCanvasElement;
  const wake = () => activate(session, index);
  return (
    <canvas
      ref={ref}
      class="drawing"
      data-testid={index === session.active ? 'drawing-canvas' : 'drawing-canvas-passive'}
      tabIndex={0}
      onMouseDown={(e) => {
        e.preventDefault();
        wake();
        el().focus();
        controller.down(raw(e, el()));
      }}
      onMouseMove={(e) => index === session.active && controller.move(raw(e, el()))}
      onDblClick={(e) => controller.dblclick(raw(e, el()))}
      onMouseEnter={() => !session.valueEdit && el().focus()}
      onMouseLeave={() => controller.leave()}
      onContextMenu={(e) => e.preventDefault()}
      onWheel={(e) => {
        e.preventDefault();
        wake();
        const r = raw(e, el());
        controller.wheel(r.x, r.y, e.deltaY);
      }}
    />
  );
}
