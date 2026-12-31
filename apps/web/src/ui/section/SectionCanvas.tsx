// Plátno řezu / pohledu v pracovním okně – hostitel společné služby interakce (standard ručního kreslení, RK3):
// převádí události prohlížeče pro Controller nad plochou řezu (interaction/section/surface.ts) a překresluje.
// Při otevření se kresba vejde do okna; překreslí se při každé změně modelu (řez se počítá z modelu).
import { useEffect, useRef } from 'preact/hooks';
import { planKey, registerSurface } from '../../ai/live/live-surfaces.ts';
import { Viewport } from '../../canvas/viewport.ts';
import { canvasEvents } from '../../interaction/canvas-events.ts';
import { Controller } from '../../interaction/controller.ts';
import { attachSurface, SectionSurface } from '../../interaction/section/surface.ts';
import type { TrackerField } from '../../interaction/types.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { sectionNeedsPaint } from '../../render/window-paint.ts';
import { hoverLayerAt } from '../../session/footing-detail.ts';
import { onHistoryStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { dropStroke } from '../../session/stroke.ts';
import { activate } from '../../session/windows.ts';
import type { Vec2 } from '@bim-light/core';
import { cardTimer, type CardState } from './section-card.ts';
import { sectionPainter } from './section-paint.ts';
import { fitCanvas } from '../../canvas/canvas-size.ts';

/** Pole trackeru u kurzoru okna řezu. */
export interface SectionTrackerState {
  readonly fields: readonly TrackerField[];
  readonly at: Vec2;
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
  let forced = false;
  const schedule = (force = true) => {
    forced ||= force;
    const fields = surface.cursor.inside ? surface.tool.tracker() : null;
    p.onTracker(fields && { fields, at: surface.cursor.screen });
    if (!frame)
      frame = requestAnimationFrame(() => {
        const all = forced;
        [frame, forced] = [0, false];
        paint(all);
      });
  };
  const surface = new SectionSurface(s, sectionId, v, schedule);
  const controller = new Controller(s, surface);
  const paint = sectionPainter(
    { canvas, s, v, index, surface, panning: () => controller.panning },
    ctx,
    sectionId,
  );
  const resize = () => {
    fitCanvas(canvas, v);
    schedule();
  };
  const now = () => {
    cancelAnimationFrame(frame);
    [frame, forced] = [0, false];
    paint(true);
    return canvas;
  };
  const card = cardTimer(
    s,
    () => surface.tool.hoverId?.() ?? null,
    p.onCard,
    () => surface.tool.hoverTab?.() ?? null,
  );
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const offs = [
    // Pohyb kurzoru a výřez půdorysu se okna řezu netýkají (revize 58-1).
    s.subscribe((kind) => sectionNeedsPaint(kind) && schedule(false)),
    onDrawingFontLoaded(() => schedule()),
    canvasEvents({
      ...{ canvas, s, index, surface, controller },
      moved: (at, buttons) => {
        if (at) card.move(at, buttons);
        else card.hide();
        hoverLayerAt(s, sectionId, at ? v.toWorld(at) : null);
      },
      typed: () => card.sync(),
    }),
    onHistoryStep(s, () => surface.modelChanged()),
    attachSurface(s, index, surface),
    // Snímek pro AI (most naživo M2): překreslit hned a přečíst ve stejném snímku.
    registerSurface(s, planKey(index), { kind: '2d', sectionId, draw: now }),
    () => (cancelAnimationFrame(frame), observer.disconnect(), dropStroke(s, surface)),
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
