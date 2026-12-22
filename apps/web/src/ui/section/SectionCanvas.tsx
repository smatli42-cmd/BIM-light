// Plátno řezu / pohledu v pracovním okně – hostitel společné služby interakce (standard ručního kreslení, RK3):
// převádí události prohlížeče pro Controller nad plochou řezu (interaction/section/surface.ts) a překresluje.
// Při otevření se kresba vejde do okna; překreslí se při každé změně modelu (řez se počítá z modelu).
import { useEffect, useRef } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { Controller, type RawPointer } from '../../interaction/controller.ts';
import { attachSurface, SectionSurface } from '../../interaction/section/surface.ts';
import type { TrackerField } from '../../interaction/types.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { sectionNeedsPaint } from '../../render/window-paint.ts';
import { onHistoryStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import type { Vec2 } from '@bim-light/core';
import { cardTimer, type CardState } from './section-card.ts';
import { sectionPainter } from './section-paint.ts';

/** Pole trackeru u kurzoru okna řezu. */
export interface SectionTrackerState {
  readonly fields: readonly TrackerField[];
  readonly at: Vec2;
}

interface Host {
  readonly canvas: HTMLCanvasElement;
  readonly s: Session;
  readonly index: number;
  readonly surface: SectionSurface;
  readonly controller: Controller;
  readonly onCard: (c: CardState) => void;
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

const isField = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

/** Myš, kolečko a klávesy; vrací úklid. */
function events({ canvas, s, index, surface, controller, onCard }: Host): () => void {
  /** Tlačítka stisknutá na plátně: tažení běží dál i mimo něj. */
  const held = new Set<number>();
  const card = cardTimer(
    s,
    () => surface.tool.hoverId?.() ?? null,
    onCard,
    () => surface.tool.hoverTab?.() ?? null,
  );
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = raw(canvas, e);
    controller.wheel(p.x, p.y, e.deltaY);
  };
  const onDown = (e: MouseEvent) => {
    held.add(e.button);
    controller.down(raw(canvas, e));
  };
  const onMove = (e: MouseEvent) => {
    const p = raw(canvas, e);
    const inside = p.x >= 0 && p.y >= 0 && p.x <= canvas.clientWidth && p.y <= canvas.clientHeight;
    if (inside || held.size) controller.move(p);
    else if (surface.cursor.inside) controller.leave();
    if (inside) card.move(p, e.buttons);
    else card.hide();
  };
  const onUp = (e: MouseEvent) => {
    if (held.delete(e.button)) controller.up(raw(canvas, e));
  };
  const onDbl = (e: MouseEvent) => controller.dblclick(raw(canvas, e));
  const onKey = (e: KeyboardEvent) => {
    if (s.active !== index || isField(e.target)) return;
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    if (!controller.key(k)) return;
    e.preventDefault();
    card.sync();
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

interface CanvasProps {
  readonly s: Session;
  readonly sectionId: string;
  readonly index: number;
  readonly onCard: (c: CardState) => void;
  readonly onTracker: (t: SectionTrackerState | null) => void;
}

/** Překreslování, velikost plátna a ovládání; vrací úklid. */
function attach(canvas: HTMLCanvasElement, p: CanvasProps): () => void {
  const { s, sectionId, index } = p;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const v = new Viewport();
  let frame = 0;
  const schedule = () => {
    const fields = surface.cursor.inside ? surface.tool.tracker() : null;
    p.onTracker(fields && { fields, at: surface.cursor.screen });
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint()));
  };
  const surface = new SectionSurface(s, sectionId, v, schedule);
  const controller = new Controller(s, surface);
  const paint = sectionPainter({ canvas, s, v, surface, panning: () => controller.panning }, ctx, sectionId);
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    v.resize(width, height);
    schedule();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const offs = [
    // Pohyb kurzoru a výřez půdorysu se okna řezu netýkají (revize 58-1).
    s.subscribe((kind) => sectionNeedsPaint(kind) && schedule()),
    onDrawingFontLoaded(schedule),
    events({ canvas, s, index, surface, controller, onCard: p.onCard }),
    onHistoryStep(s, () => surface.modelChanged()),
    attachSurface(s, index, surface),
    () => (cancelAnimationFrame(frame), observer.disconnect()),
  ];
  return () => offs.forEach((off) => off());
}

/** Plátno řezu v pracovním okně `index`; klik nebo kolečko udělá okno aktivním. */
export function SectionCanvas(p: CanvasProps) {
  const { s, sectionId, index } = p;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? attach(ref.current, p) : undefined), [s, sectionId, index]);
  return (
    <canvas
      ref={ref}
      class="drawing section-canvas"
      data-testid={index === s.active ? 'section-canvas' : 'section-canvas-passive'}
      onMouseDown={() => activate(s, index)}
      onWheel={() => activate(s, index)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
