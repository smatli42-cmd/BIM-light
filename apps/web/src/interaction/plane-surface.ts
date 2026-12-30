// Vstup plochy kreslené mimo půdorys (standard-rucni-kresleni 3): převod událostí na body plochy, kolečko, posun
// prostředním tlačítkem a spuštění tahu PlaneDrag. Společné pro pohledy editoru skříně, rozvinutou desku a řadu skříní.
import type { Vec2 } from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { PlaneDrag, type PlaneDragHost } from './plane-drag.ts';
import { wheelZoomStep } from '../canvas/wheel.ts';

/** Kam se ukládá běžící tah, aby ho plocha nakreslila a uměla zrušit. */
export interface DragSlot {
  drag?: PlaneDrag | null;
  /** Zruší běžící tah a odebere jeho posluchače. */
  stopDrag?: () => void;
  /** Kurzor v px. */
  dragPx?: Vec2 | null;
}

export function screenAt(el: HTMLElement, e: MouseEvent): Vec2 {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** Přidá posluchače událostí plátna; vrací úklid. */
export function listen(canvas: HTMLElement, on: Record<string, (e: never) => unknown>) {
  const all = Object.entries(on) as [string, EventListener][];
  for (const [k, f] of all) canvas.addEventListener(k, f);
  return () => all.forEach(([k, f]) => canvas.removeEventListener(k, f));
}

/** Kolečko myši přibližuje k místu kurzoru (jen velký pohled). */
export function wheelZoom(canvas: HTMLElement, v: Viewport, redraw: () => void) {
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    v.zoomAt(screenAt(canvas, e), wheelZoomStep(e));
    redraw();
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });
  return () => canvas.removeEventListener('wheel', onWheel);
}

/** Prostřední tlačítko posouvá pohled (jako v půdorysu programu; připomínka uživatele 7) – všechna okna. */
export function middlePan(canvas: HTMLElement, v: Viewport, redraw: () => void) {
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

/** Tah přes společnou službu (standard RK2): myš a klávesy jdou do PlaneDrag, dokud tah neskončí. */
export function runPlaneDrag(
  canvas: HTMLElement,
  v: Viewport,
  host: PlaneDragHost,
  q: Vec2,
  ui: DragSlot,
  redraw: () => void,
) {
  const drag = new PlaneDrag(host, v.toWorld(q), q);
  ui.drag = drag;
  ui.dragPx = q;
  const finish = () => {
    if (ui.drag === drag) ui.drag = null;
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('mousedown', away, true);
  };
  const end = () => {
    redraw();
    if (!drag.active) finish();
  };
  ui.stopDrag = () => {
    if (drag.active) drag.key('Escape');
    finish();
  };
  // Tah čekající na číslo zruší stisk mimo kresbu: práce v panelu by se jinak s tahem vrátila.
  const away = (e: MouseEvent) => {
    if (e.target === canvas) return;
    ui.stopDrag?.();
    redraw();
  };
  const move = (e: MouseEvent) => {
    const p = screenAt(canvas, e);
    ui.dragPx = p;
    drag.move(v.toWorld(p), p, e.altKey);
    end();
  };
  const up = () => (drag.up(), end());
  const key = (e: KeyboardEvent) => {
    if (!drag.key(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    end();
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
  window.addEventListener('keydown', key, true);
  window.addEventListener('mousedown', away, true);
}
