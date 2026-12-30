// Plocha okna Rozvinutý pas (základ 20): myš, kolečko a klávesy plátna předává společnému tahu (plane-drag.ts).
import { unrolledFooting, type Id, type Vec2 } from '@bim-light/core';
import { Viewport } from '../canvas/viewport.ts';
import { onDrawingFontLoaded } from '../render/drawing-font.ts';
import { paintUnrolled, segmentDims, unrolledBox } from '../render/unrolled-footing.ts';
import { hoverAlong, hoveredAlong, windowFooting } from '../session/footing-along.ts';
import type { Session } from '../session/session.ts';
import { uiPx } from '../session/ui-scale.ts';
import { is3DFocused } from '../view3d/state.ts';
import { fieldKeepsKey } from '../keys/field.ts';
import { editKey, escapeKey } from './keyboard.ts';
import { paintPlaneDrag } from './plane-drag-paint.ts';
import { PlaneDrag } from './plane-drag.ts';
import { alongDragHost, hitAlong } from './unrolled-drag.ts';
import { wheelZoomStep } from '../canvas/wheel.ts';

/** Kóta úseku otevřená k přepsání: pořadí úseku a místo v okně (px). */
export interface SegmentEdit {
  readonly index: number;
  readonly value: number;
  readonly at: Vec2;
}

/** Okraj kolem kresby po otevření (px). */
const MARGIN = 34;

export class UnrolledSurface {
  private readonly v = new Viewport();
  private drag: PlaneDrag | null = null;
  private pan: Vec2 | null = null;
  private cursor: Vec2 | null = null;
  private frame = 0;
  private fitted = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly ctx: CanvasRenderingContext2D,
    private readonly s: Session,
    private readonly id: Id,
    private readonly onEdit: (e: SegmentEdit | null) => void,
  ) {}

  private get unrolled() {
    return unrolledFooting(this.s.model, this.id);
  }

  schedule = () => void (this.frame ||= requestAnimationFrame(this.paint));

  private readonly paint = () => {
    const { ctx, v, drag, cursor, unrolled: u } = this;
    this.frame = 0;
    if (!u) return;
    const ratio = window.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintUnrolled(ctx, v, u, hoveredAlong(this.s));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    if (drag) paintPlaneDrag(ctx, (p) => v.toScreen(p), drag.view(), cursor);
  };

  fit = () => {
    const u = this.unrolled;
    if (u) this.v.zoomToBox(...unrolledBox(u), MARGIN);
    this.schedule();
  };

  resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.v.resize(width, height);
    if (this.fitted || width <= 0) return this.schedule();
    this.fitted = true;
    this.fit();
  };

  private at(e: MouseEvent): Vec2 {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  /** Zruší tah, který čeká na číslo (stisk jinde, zavření okna). */
  stop = () => {
    if (this.drag?.active) this.drag.key('Escape');
    this.drag = null;
  };

  private settle() {
    if (this.drag && !this.drag.active) this.drag = null;
    this.schedule();
  }

  down = (e: MouseEvent) => {
    const { v, s, unrolled: u } = this;
    const p = this.at(e);
    if (e.button === 1) {
      e.preventDefault();
      this.pan = p;
    }
    if (e.button !== 0 || !u) return;
    this.stop();
    this.onEdit(null);
    const dims = segmentDims(u, v);
    const i = dims.findIndex((d) => Math.abs(d.at.x - p.x) < uiPx(18) && Math.abs(d.at.y - p.y) < uiPx(9));
    const dim = dims[i];
    // Délku celého pasu drží stěna, přepsat jde jen úsek mezi odskoky.
    if (dim && u.steps.length) return this.onEdit({ index: i, value: dim.value, at: dim.at });
    const hit = hitAlong(u, v, p);
    const host = hit && alongDragHost(s, this.id, hit, v);
    if (host) this.drag = new PlaneDrag(host, v.toWorld(p), p);
    this.schedule();
  };

  move = (e: MouseEvent) => {
    const { v, pan, drag } = this;
    const p = this.at(e);
    this.cursor = p;
    if (pan) {
      v.pan(p.x - pan.x, p.y - pan.y);
      this.pan = p;
      this.schedule();
    } else if (drag) {
      drag.move(v.toWorld(p), p, e.altKey);
      this.schedule();
    } else if (e.target === this.canvas) this.hover(p);
  };

  private hover(p: Vec2) {
    const u = this.unrolled;
    const hit = u && hitAlong(u, this.v, p);
    this.canvas.style.cursor = hit ? 'move' : '';
    hoverAlong(this.s, hit?.id ?? null);
  }

  up = () => {
    this.pan = null;
    this.drag?.up();
    this.settle();
  };

  key = (e: KeyboardEvent) => {
    if (!this.drag) return;
    // Během tahu se historie ani výběr nemění (Ctrl+Z, Del), tah by se jinak vrátil k cizímu kroku.
    const history = e.ctrlKey || e.metaKey || e.key === 'Delete' || e.key === 'Backspace';
    if (!this.drag.key(e.key) && !history) return;
    e.preventDefault();
    e.stopPropagation();
    this.settle();
  };

  /** Klávesy modelu, když se pracuje v tomto okně: Esc, Del, Ctrl+Z / Ctrl+Y (půdorys je pak nepřijímá). */
  modelKey = (e: KeyboardEvent) => {
    const { s } = this;
    if (e.defaultPrevented || is3DFocused(s) || windowFooting(s, s.active) !== this.id) return;
    if (fieldKeepsKey(e)) return;
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    if (!(k.key === 'Escape' ? escapeKey(s) : editKey(s, k))) return;
    e.preventDefault();
    s.changed();
  };

  wheel = (e: WheelEvent) => {
    e.preventDefault();
    this.onEdit(null);
    this.v.zoomAt(this.at(e), wheelZoomStep(e));
    this.schedule();
  };

  away = (e: MouseEvent) => void (this.drag && e.target !== this.canvas && this.stop());
  leave = () => void (this.drag || hoverAlong(this.s, null));
  dispose = () => {
    this.stop();
    cancelAnimationFrame(this.frame);
  };
}

/** Připojí plochu k plátnu; vrací úklid. */
export function attachUnrolled(
  canvas: HTMLCanvasElement,
  s: Session,
  id: Id,
  onEdit: (e: SegmentEdit | null) => void,
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const f = new UnrolledSurface(canvas, ctx, s, id, onEdit);
  const observer = new ResizeObserver(f.resize);
  observer.observe(canvas);
  f.resize();
  const life = new AbortController();
  const { signal } = life;
  canvas.addEventListener('mousedown', f.down, { signal });
  canvas.addEventListener('mouseleave', f.leave, { signal });
  canvas.addEventListener('dblclick', f.fit, { signal });
  canvas.addEventListener('wheel', f.wheel, { signal, passive: false });
  window.addEventListener('mousemove', f.move, { signal });
  window.addEventListener('mouseup', f.up, { signal });
  window.addEventListener('keydown', f.key, { signal, capture: true });
  window.addEventListener('keydown', f.modelKey, { signal });
  window.addEventListener('mousedown', f.away, { signal, capture: true });
  const offs = [s.subscribe((kind) => kind !== 'cursor' && f.schedule()), onDrawingFontLoaded(f.schedule)];
  return () => {
    f.dispose();
    life.abort();
    observer.disconnect();
    offs.forEach((off) => off());
  };
}
