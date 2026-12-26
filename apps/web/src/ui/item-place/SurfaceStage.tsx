// Velká kresba plochy s ručním umístěním: obrázek v SVG (deska čelem, řada skříní) a nad ním plátno se vstupem, náhledem
// a kusy. Přiblížení, posun a klávesy jsou stejné jako u pohledů editoru.
import type { Id, Vec3 } from '@bim-light/core';
import { EDITOR_SCALE } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { DragSlot } from '../../interaction/plane-surface.ts';
import { paintPlaneDrag } from '../../interaction/plane-drag-paint.ts';
import { attachPlaceSurface, type PlaceSurface } from '../../interaction/place-surface.ts';
import type { Project } from '../../interaction/item-paint.ts';
import type { Ctx } from '../../render/overlay.ts';
import { PX_PER_PAPER_MM } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { useEditorKeys } from '../cabinet-editor/use-editor-keys.ts';
import { LocalViewport, ptPx } from '../cabinet-editor/local-viewport.ts';
import { setMainView } from '../cabinet-editor/main-view.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { Rect } from '../cabinet-panel/elevation.ts';

export interface SurfaceView {
  readonly box: Rect;
  readonly surface: PlaceSurface;
  readonly paint: (ctx: Ctx, to: Project) => void;
}

interface Placed {
  readonly at: Place;
  readonly w: number;
  readonly h: number;
}
const same = (a: Placed | null, b: Placed) => !!a && JSON.stringify(a) === JSON.stringify(b);

function sizeTo(canvas: HTMLCanvasElement, v: LocalViewport) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

function attach(
  canvas: HTMLCanvasElement,
  p: { s: Session; id: Id; win: number },
  view: () => SurfaceView,
  show: (x: Placed) => void,
) {
  const v = new LocalViewport();
  const slot: DragSlot = {};
  let frame = 0;
  let fitted = false;
  const draw = () => {
    frame = 0;
    const x = view();
    if (!fitted || (!slot.drag && v.untouched())) v.fitBox(x.box);
    fitted = true;
    const u = ptPx();
    show({ at: v.place(), w: v.width / u, h: v.height / u });
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, v.width, v.height);
    x.paint(ctx, (q: Vec3) => v.toScreen(x.surface.plane(q)));
    if (slot.drag) paintPlaneDrag(ctx, (q) => v.toScreen(q), slot.drag.view(), slot.dragPx ?? null);
    // Převod pro testy: bod plochy (0, 0) a (1000, 1000) na plátně.
    const [a, b] = [v.toScreen({ x: 0, y: 0 }), v.toScreen({ x: 1000, y: 1000 })];
    canvas.dataset['local'] = JSON.stringify([a.x, a.y, b.x, b.y].map(Math.round));
  };
  const redraw = () => void (frame ||= requestAnimationFrame(draw));
  const observer = new ResizeObserver(() => (sizeTo(canvas, v), (fitted = false), redraw()));
  observer.observe(canvas);
  sizeTo(canvas, v);
  redraw();
  const offs = [
    p.s.subscribe(redraw),
    attachPlaceSurface(canvas, p.s, p.id, v, slot, () => view().surface, redraw),
    setMainView(p.win, {
      zoom: (k) => (v.zoomAt({ x: v.width / 2, y: v.height / 2 }, k), redraw()),
      fit: () => ((fitted = false), redraw()),
      percent: () => (v.s * EDITOR_SCALE) / PX_PER_PAPER_MM,
    }),
  ];
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    offs.forEach((f) => f());
  };
}

const NOWHERE = { current: null };

export function SurfaceStage(p: {
  s: Session;
  id: Id;
  win: number;
  testid: string;
  label: string;
  view: SurfaceView;
  pic: (x: Placed) => ComponentChildren;
  /** Kresba stojí v editoru sestavy, ne v editoru skříně. */
  alien?: boolean | undefined;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [st, setSt] = useState<Placed | null>(null);
  const last = useRef<Placed | null>(null);
  const view = useRef(p.view);
  view.current = p.view;
  // V editoru sestavy klávesy drží jeho okno (assembly-keys.ts).
  useEditorKeys(p.alien ? NOWHERE : ref, p.s, p.id);
  useEffect(() => {
    if (!ref.current) return undefined;
    return attach(
      ref.current,
      p,
      () => view.current,
      (x) => {
        if (same(last.current, x)) return;
        last.current = x;
        setSt(x);
      },
    );
  }, [p.s, p.id, p.win]);
  return (
    <>
      {st && (
        <svg class="cp-dr cab-pic" viewBox={`0 0 ${st.w} ${st.h}`} role="img" aria-label={p.label}>
          {p.pic(st)}
        </svg>
      )}
      <canvas
        ref={ref}
        class="drawing cab-editor-main"
        data-testid={p.testid}
        tabIndex={0}
        onContextMenu={(e) => e.preventDefault()}
      />
    </>
  );
}
