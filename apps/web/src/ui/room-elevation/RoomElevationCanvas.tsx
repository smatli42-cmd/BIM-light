// Plátno výkresu obkladu v pracovním okně: kresba z jádra (drawRoomElevation) přes stejné vykreslení primitiv
// jako půdorys a řez (pera podle měřítka pohledu), kolečko přiblíží, při otevření se výkres vejde do okna.
// Překreslí se při každé změně modelu (kresba se počítá z modelu, nic se neukládá).
import { drawRoomElevation, type Drawing, type Vec2 } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { setTool } from '../../session/elevation-tools.ts';
import { activate } from '../../session/windows.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { paintPlaneDrag } from '../../interaction/plane-drag-paint.ts';
import { screenAt, wheelZoom } from '../../interaction/plane-surface.ts';
import { ElevationInput } from './elevation-input.ts';
import { drawZoneOverlay } from './zone-overlay.ts';
import { drawOriginOverlay } from './origin-overlay.ts';
import { drawRegionOverlay } from './region-overlay.ts';
import { NO_TYPE, TYPE_MIME } from './ZonePalette.tsx';
import { contextMenu, keyDown } from './elevation-keys.ts';

/** Šířka vlevo, kterou plátnu zakrývá svislá lišta nástrojů (px); neaktivní okno ji nemá. */
function toolsWidth(canvas: HTMLCanvasElement): number {
  const bar = canvas.parentElement?.querySelector('.elev-tools');
  return bar ? Math.max(0, bar.getBoundingClientRect().right - canvas.getBoundingClientRect().left) : 0;
}

/** Celý výkres do okna, vpravo od lišty nástrojů. */
function fit(v: Viewport, d: Drawing, left: number) {
  const pts = d.primitives.flatMap((p) =>
    p.kind === 'text' ? [p.at] : p.kind === 'line' ? p.points : p.polygon,
  );
  if (!pts.length) return;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const { width, height } = v;
  v.resize(width - left, height);
  v.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 40);
  const { ox, oy } = v;
  v.resize(width, height);
  [v.ox, v.oy] = [ox + left, oy];
}

function painter(canvas: HTMLCanvasElement, s: Session, v: Viewport, input: ElevationInput, id: string) {
  const ctx = canvas.getContext('2d');
  return (mouse: Vec2 | null) => {
    if (!ctx || !s.model.roomElevations[id]) return;
    const model = input.previewModel() ?? s.model;
    const d = drawRoomElevation(model, id);
    if (input.refit && v.width > 0) {
      fit(v, d, toolsWidth(canvas));
      input.refit = false;
    }
    canvas.style.cursor = input.cursor(mouse);
    canvas.dataset['primitives'] = String(d.primitives.length);
    canvas.dataset['view'] = JSON.stringify({ s: v.s, ox: v.ox, oy: v.oy });
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER_BG[s.paper];
    ctx.fillRect(0, 0, v.width, v.height);
    // Skutečná tloušťka čar vypnutá = vlasové čáry i tady (ED2, návrh Editor 2D -2, 4.6).
    const hairline = !s.screen.trueWeight;
    const r: RenderContext = {
      ctx,
      v,
      pens: s.model.display.penTable,
      scale: d.scale,
      paper: s.paper,
      hairline,
    };
    drawDrawing(r, d);
    drawZoneOverlay(ctx, v, s, model, id, input.zones);
    drawRegionOverlay(ctx, v, s, model, id, input.regions);
    drawOriginOverlay(ctx, v, s.model, id, input.origins);
    input.viewports.draw(ctx, mouse);
    paintPlaneDrag(ctx, (p) => v.toScreen(p), { snap: null, guides: [], typed: input.typed }, mouse);
  };
}

/** Nápověda okna do stavového řádku: překreslí jen lištu, když se text změnil. */
function setStatus(s: Session, text: string | undefined) {
  if (s.elevationEdit.status === text) return;
  if (text === undefined) delete s.elevationEdit.status;
  else s.elevationEdit.status = text;
  s.changed('cursor');
}

/** Přetažení typu úpravy z palety okna na pás zóny (stejný příkaz jako štětec); vrátí odpojení. */
function dropTarget(canvas: HTMLCanvasElement, input: ElevationInput, at: (e: MouseEvent) => Vec2) {
  const over = (e: DragEvent) => {
    if (e.dataTransfer?.types.includes(TYPE_MIME)) e.preventDefault();
  };
  const drop = (e: DragEvent) => {
    const raw = e.dataTransfer?.getData(TYPE_MIME);
    if (!raw) return;
    e.preventDefault();
    input.zones.paintAt(at(e), raw === NO_TYPE ? null : raw, e.ctrlKey || e.metaKey);
  };
  canvas.addEventListener('dragover', over);
  canvas.addEventListener('drop', drop);
  return () => {
    canvas.removeEventListener('dragover', over);
    canvas.removeEventListener('drop', drop);
  };
}

/** Posluchače okna prohlížeče; vrátí jejich odebrání. */
function listenWindow(on: {
  mousemove: (e: MouseEvent) => void;
  mouseup: () => void;
  keydown: (e: KeyboardEvent) => void;
  mousedown: (e: MouseEvent) => void;
}): () => void {
  window.addEventListener('mousedown', on.mousedown, true);
  window.addEventListener('mousemove', on.mousemove);
  window.addEventListener('mouseup', on.mouseup);
  window.addEventListener('keydown', on.keydown);
  return () => {
    window.removeEventListener('mousedown', on.mousedown, true);
    window.removeEventListener('keydown', on.keydown);
    window.removeEventListener('mousemove', on.mousemove);
    window.removeEventListener('mouseup', on.mouseup);
  };
}

/** Rozměr plátna podle rámečku a hustoty pixelů displeje. */
function fitCanvas(canvas: HTMLCanvasElement, v: Viewport): void {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

/** Bod plátna → bod v rámečku okna (místo nabídky výřezu, VO4). */
const inFrame = (canvas: HTMLCanvasElement, p: Vec2): Vec2 => ({
  x: p.x + canvas.offsetLeft,
  y: p.y + canvas.offsetTop,
});

function attach(canvas: HTMLCanvasElement, s: Session, id: string, index: number): () => void {
  const v = new Viewport();
  const input = new ElevationInput(s, id, v, (p) => inFrame(canvas, p));
  const paint = painter(canvas, s, v, input, id);
  let frame = 0;
  let mouse: Vec2 | null = null;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint(mouse)));
  };
  const at = (e: MouseEvent) => screenAt(canvas, e);
  const resize = () => (fitCanvas(canvas, v), schedule());
  const onDown = (e: MouseEvent) => {
    if (e.button === 0 && s.elevationEdit.menu) delete s.elevationEdit.menu;
    input.down(at(e), e.button, e.ctrlKey || e.metaKey, e.altKey, e.shiftKey);
    schedule();
  };
  const onMenu = (e: MouseEvent) => (e.preventDefault(), contextMenu(s, input, at(e), canvas));
  const onMove = (e: MouseEvent) => {
    const inside = e.target === canvas;
    // Mimo plátno bez tahu není co kreslit; zvýraznění pod kurzorem se jen jednou zruší.
    if (!inside && !e.buttons && !input.origins.active) {
      if (mouse) schedule();
      mouse = null;
      return setStatus(s, undefined);
    }
    mouse = at(e);
    input.move(mouse, e.altKey, e.shiftKey);
    setStatus(s, inside || input.origins.active ? input.status(mouse) : undefined);
    schedule();
  };
  const onUp = () => (input.up(), schedule());
  const onKey = (e: KeyboardEvent) => keyDown(s, index, e, input);
  const offDrop = dropTarget(canvas, input, at);
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const off = s.subscribe(() => schedule());
  const offFont = onDrawingFontLoaded(schedule);
  const offWheel = wheelZoom(canvas, v, schedule);
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('contextmenu', onMenu);
  // Stisk mimo výkres (panel) zahodí tah čekající na číslo.
  const away = (e: MouseEvent) => void (e.target !== canvas && input.dropTyped() && schedule());
  const offWindow = listenWindow({ mousemove: onMove, mouseup: onUp, keydown: onKey, mousedown: away });
  return () => {
    input.cancel();
    // Nástroj platí jen do zavření okna, štětec by v dalším výkresu obarvil první klik.
    setTool(s.elevationEdit, 'select');
    setStatus(s, undefined);
    offWindow();
    cancelAnimationFrame(frame);
    observer.disconnect();
    off();
    offFont();
    offWheel();
    canvas.removeEventListener('mousedown', onDown);
    canvas.removeEventListener('contextmenu', onMenu);
    offDrop();
  };
}

/** Plátno výkresu obkladu v okně `index`; klik nebo kolečko udělá okno aktivním. */
export function RoomElevationCanvas(p: { s: Session; id: string; index: number }) {
  const { s, id, index } = p;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? attach(ref.current, s, id, index) : undefined), [s, id, index]);
  return (
    <canvas
      ref={ref}
      class="drawing section-canvas"
      data-testid={index === s.active ? 'elevation-canvas' : 'elevation-canvas-passive'}
      onMouseDown={() => activate(s, index)}
      onWheel={() => activate(s, index)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
