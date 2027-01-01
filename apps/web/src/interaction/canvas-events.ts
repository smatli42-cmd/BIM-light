// Myš, kolečko a klávesy plátna s vlastním výřezem (okno řezu, situace) → Controller služby interakce. Tažení běží
// dál i mimo plátno, dokud se tlačítko nepustí.
import { pressCanvas } from '../canvas/press.ts';
import { fieldKeepsKey } from '../keys/field.ts';
import type { Session } from '../session/session.ts';
import type { Controller, RawPointer } from './controller.ts';
import type { Surface } from './surface.ts';

export interface CanvasHost {
  readonly canvas: HTMLCanvasElement;
  readonly s: Session;
  readonly index: number;
  readonly surface: Surface;
  readonly controller: Controller;
  /** Kurzor se pohnul nad plátnem; null = je mimo. */
  moved?(at: RawPointer | null, buttons: number): void;
  /** Plocha zpracovala klávesu. */
  typed?(): void;
}

const raw = (canvas: HTMLCanvasElement, e: MouseEvent): RawPointer => {
  const r = canvas.getBoundingClientRect();
  return {
    x: e.clientX - r.left,
    y: e.clientY - r.top,
    button: e.button,
    shift: e.shiftKey,
    ctrl: e.ctrlKey || e.metaKey,
    alt: e.altKey,
  };
};

/** Přihlásí události; vrací úklid. */
export function canvasEvents(h: CanvasHost): () => void {
  const { canvas, s, index, surface, controller } = h;
  /** Tlačítka stisknutá na plátně. */
  const held = new Set<number>();
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = raw(canvas, e);
    controller.wheel(p.x, p.y, e);
  };
  const onDown = (e: MouseEvent) => {
    pressCanvas(canvas, e);
    held.add(e.button);
    controller.down(raw(canvas, e));
  };
  const onMove = (e: MouseEvent) => {
    const p = raw(canvas, e);
    const inside = p.x >= 0 && p.y >= 0 && p.x <= canvas.clientWidth && p.y <= canvas.clientHeight;
    if (inside || held.size) controller.move(p);
    else if (surface.cursor.inside) controller.leave();
    h.moved?.(inside ? p : null, e.buttons);
  };
  const onUp = (e: MouseEvent) => {
    if (held.delete(e.button)) controller.up(raw(canvas, e));
  };
  const onDbl = (e: MouseEvent) => controller.dblclick(raw(canvas, e));
  const onKey = (e: KeyboardEvent) => {
    if (s.active !== index || fieldKeepsKey(e)) return;
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    if (!controller.key(k)) return;
    e.preventDefault();
    h.typed?.();
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('dblclick', onDbl);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  window.addEventListener('keydown', onKey);
  return () => {
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('mousedown', onDown);
    canvas.removeEventListener('dblclick', onDbl);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    window.removeEventListener('keydown', onKey);
  };
}
