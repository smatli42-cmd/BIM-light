// Kresba jádra na bílém papíře přes celou šířku místa: stejné vykreslení jako výkres. Dlouhý výkaz se skládá z pásů,
// protože jedno plátno má v prohlížeči omezenou výšku.
import {
  penWidthMm,
  type Drawing,
  type PenTable,
  type Primitive,
  type SchedulePreview,
} from '@bim-light/core';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { PX_PER_PAPER_MM } from '../../render/line-width.ts';
import { drawDrawing } from '../../render/primitives.ts';

/** Kreslí se zvětšeně a zmenší plátnem: malá ukázka stylu tak nepřijde o text, který by výkres vynechal. */
const ZOOM = 4;

/** Výška jednoho pásu (px): celé body, ať plátno prohlížeč nepřevzorkuje a text zůstane ostrý. */
const STRIP = 1200;

/** Dotýká se prvek kresby pásu? Co není řádek tabulky (obrázek), kreslí se vždy. */
function inStrip(p: Primitive, low: number, high: number): boolean {
  const ys =
    p.kind === 'text'
      ? [p.at.y]
      : p.kind === 'line'
        ? p.points.map((q) => q.y)
        : p.kind === 'fill'
          ? p.polygon.map((q) => q.y)
          : null;
  return !ys || (Math.min(...ys) < high + 20 && Math.max(...ys) > low - 20);
}

/** Pera ve skutečné tloušťce papíru: náhled je zvětšený, čáry s ním. */
const scaledPens = (t: PenTable, k: number): PenTable => ({
  ...t,
  pens: t.pens.map((p) => ({
    ...p,
    widths: p.widths.map(() => (penWidthMm(t, p.pen, 1) * k) / PX_PER_PAPER_MM),
  })),
});

interface PaperProps {
  readonly drawing: Drawing;
  readonly pens: PenTable;
  /** Výřez kresby (mm, osa y nahoru). */
  readonly box: SchedulePreview['box'];
  /** Šířka papíru (px); chybí = podle místa. */
  readonly width?: number;
}

/** Pás od `top` px vysoký `high` px. */
function paint(el: HTMLCanvasElement, p: PaperProps, width: number, top: number, high: number) {
  const ctx = el.getContext('2d');
  if (!ctx || width <= 0) return;
  const dpr = window.devicePixelRatio || 1;
  const k = width / p.box.w;
  el.width = Math.round(width * dpr);
  el.height = Math.round(high * dpr);
  ctx.setTransform(dpr / ZOOM, 0, 0, dpr / ZOOM, 0, 0);
  const v = new Viewport();
  const s = k * ZOOM;
  const y = p.box.y + p.box.h - top / k;
  Object.assign(v, { s, ox: -p.box.x * s, oy: y * s, width: width * ZOOM, height: high * ZOOM });
  const primitives = p.drawing.primitives.filter((q) => inStrip(q, y - high / k, y));
  drawDrawing({ ctx, v, pens: scaledPens(p.pens, s), scale: 1 }, { ...p.drawing, primitives });
}

/** Šířka prvku v px; mění se s oknem. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, width };
}

export function PaperCanvas(p: PaperProps) {
  const room = useWidth();
  const ref = room.ref;
  const width = p.width ?? room.width;
  const [fonts, setFonts] = useState(0);
  useEffect(() => onDrawingFontLoaded(() => setFonts((n) => n + 1)), []);
  const total = Math.max(1, Math.round((p.box.h * width) / p.box.w));
  const strips = Array.from({ length: Math.ceil(total / STRIP) }, (_, i) =>
    Math.min(STRIP, total - i * STRIP),
  );
  useLayoutEffect(() => {
    ref.current?.querySelectorAll('canvas').forEach((el, i) => {
      paint(el, p, width, i * STRIP, strips[i] ?? 0);
    });
  }, [p.drawing, p.pens, p.box.x, p.box.y, p.box.w, p.box.h, width, fonts]);
  return (
    <div class="paper-canvas" ref={ref} aria-hidden="true">
      {strips.map((high, i) => (
        <canvas key={i} style={{ height: `${high}px` }} />
      ))}
    </div>
  );
}
