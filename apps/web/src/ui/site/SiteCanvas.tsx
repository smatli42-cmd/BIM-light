// Plátno situace v pracovním okně – hostitel společné služby interakce nad plochou interaction/site/surface.ts.
import { useEffect, useRef } from 'preact/hooks';
import { planKey, registerSurface } from '../../ai/live/live-surfaces.ts';
import { Viewport } from '../../canvas/viewport.ts';
import { canvasEvents } from '../../interaction/canvas-events.ts';
import { Controller } from '../../interaction/controller.ts';
import { attachSite, SiteSurface } from '../../interaction/site/surface.ts';
import { warmPdfExport } from '../../platform/pdf-export.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { onImageLoaded } from '../../render/image-cache.ts';
import { sectionNeedsPaint } from '../../render/window-paint.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import type { SectionTrackerState } from '../section/SectionCanvas.tsx';
import { sitePainter } from './site-paint.ts';

/** Tisk situace má jít i bez internetu: jeho knihovny se načtou v klidu po otevření okna. */
function warmPrint(): () => void {
  const t = setTimeout(warmPdfExport, 1500);
  return () => clearTimeout(t);
}

/** Místo pro okénko délky a úhlu u kurzoru (px). */
const TRACKER_PX = 180;

interface CanvasProps {
  readonly s: Session;
  readonly viewId: string;
  readonly index: number;
  readonly onTracker: (t: SectionTrackerState | null) => void;
}

function attach(canvas: HTMLCanvasElement, { s, viewId, index, onTracker }: CanvasProps): () => void {
  let frame = 0;
  const schedule = () => {
    const fields = surface.cursor.inside ? surface.tool.tracker() : null;
    // U pravého kraje okna by délka zmizela za okrajem.
    const { x, y } = surface.cursor.screen;
    onTracker(fields && { fields, at: { x: Math.min(x, canvas.clientWidth - TRACKER_PX), y } });
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint()));
  };
  const v = new Viewport();
  const surface = new SiteSurface(s, viewId, v, schedule);
  const controller = new Controller(s, surface);
  const paint = sitePainter(canvas, surface, () => controller.panning);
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
  const now = () => (cancelAnimationFrame(frame), (frame = 0), paint(), canvas);
  const offs = [
    s.subscribe((kind) => sectionNeedsPaint(kind) && schedule()),
    onDrawingFontLoaded(schedule),
    onImageLoaded(schedule),
    canvasEvents({ canvas, s, index, surface, controller }),
    attachSite(s, index, surface),
    warmPrint(),
    registerSurface(s, planKey(index), { kind: '2d', draw: now }),
    () => (cancelAnimationFrame(frame), observer.disconnect()),
  ];
  return () => offs.forEach((off) => off());
}

export function SiteCanvas(p: CanvasProps) {
  const { s, viewId, index } = p;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? attach(ref.current, p) : undefined), [s, viewId, index]);
  return (
    <canvas
      ref={ref}
      class="drawing section-canvas"
      data-testid={index === s.active ? 'site-canvas' : 'site-canvas-passive'}
      onMouseDown={() => activate(s, index)}
      onWheel={() => activate(s, index)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
