// Hostitel plochy editoru skříně pro společnou službu interakce (standard-rucni-kresleni 3, RK2): převede
// události plátna (myš, kolečko, prostřední tlačítko, klávesy) na souřadnice pohledu a předá je rozvodu
// editoru (editor-input.ts – tahy přes interaction/plane-drag.ts, klik, umisťování výřezu).
import type { Viewport } from '../../canvas/viewport.ts';
import { viewMap, type Vec2 } from '@bim-light/core';
import { PlaneDrag, type PlaneDragHost } from '../../interaction/plane-drag.ts';
import type { Session } from '../../session/session.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { down, hover, keyDown, screenAt, type Ui } from './editor-input.ts';
import { setCursorAt } from './main-view.ts';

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

/** Tah přes společnou službu (standard RK2): myš a klávesy jdou do PlaneDrag, dokud tah neskončí. */
function runPlaneDrag(
  canvas: HTMLCanvasElement,
  v: Viewport,
  host: PlaneDragHost,
  q: Vec2,
  ui: Ui,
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

/** Poloha kurzoru v mm vlastní soustavy skříně pro spodní lištu okna (R7); null = mimo kresbu. */
function reportCursor(s: Session, id: string, kind: EditorViewKind, w: Vec2 | null) {
  const c = s.model.cabinets?.[id];
  setCursorAt(c && w ? viewMap(s.model, c, kind).from(w) : null);
  s.changed('cursor');
}

/** Posluchače plátna jednoho pohledu; vrací úklid. Velký pohled (main) má klik, tahy a kolečko. */
export function attachEditorInput(
  canvas: HTMLCanvasElement,
  s: Session,
  id: string,
  kind: EditorViewKind,
  main: boolean,
  v: Viewport,
  ui: Ui,
  schedule: () => void,
) {
  const at = (e: MouseEvent) => screenAt(canvas, e);
  const onDown = (e: MouseEvent) => {
    if (!main) return;
    // Tah čekající na číslo (myš puštěná při psaní) nový stisk zruší.
    ui.stopDrag?.();
    const q = at(e);
    const host = down(s, id, kind, v, q, e, ui);
    if (host) runPlaneDrag(canvas, v, host, q, ui, schedule);
  };
  const onMove = (e: MouseEvent) => {
    if (main) reportCursor(s, id, kind, v.toWorld(at(e)));
    if (main && hover(s, id, kind, v, at(e), ui, e.altKey, e.shiftKey)) schedule();
  };
  const onLeave = () => {
    if (main) reportCursor(s, id, kind, null);
    ui.place = null;
    ui.facePx = null;
    schedule();
  };
  const onKey = (e: KeyboardEvent) => keyDown(s, id, e, ui);
  const offs = [
    listen(canvas, { mousedown: onDown, mousemove: onMove, mouseleave: onLeave, keydown: onKey }),
    middlePan(canvas, v, schedule),
    ...(main ? [wheelZoom(canvas, v, schedule)] : []),
  ];
  return () => {
    ui.stopDrag?.();
    offs.forEach((f) => f());
  };
}
