// Plátno výkresu obkladu v pracovním okně: kresba z jádra (drawRoomElevation) přes stejné vykreslení primitiv
// jako půdorys a řez (pera podle měřítka pohledu), kolečko přiblíží, při otevření se výkres vejde do okna.
// Překreslí se při každé změně modelu (kresba se počítá z modelu, nic se neukládá).
import { drawRoomElevation, type Drawing, type Vec2 } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { ElevationInput } from './elevation-input.ts';
import { drawZoneOverlay } from './zone-overlay.ts';
import { drawOriginOverlay } from './origin-overlay.ts';
import { drawRegionOverlay } from './region-overlay.ts';
import { NO_TYPE, TYPE_MIME } from './ZonePalette.tsx';
import { selectParts, selectedParts, unmergeSelected } from './part-actions.ts';

function fit(v: Viewport, d: Drawing) {
  const pts = d.primitives.flatMap((p) =>
    p.kind === 'text' ? [p.at] : p.kind === 'line' ? p.points : p.polygon,
  );
  if (!pts.length) return;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  v.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 40);
}

function painter(canvas: HTMLCanvasElement, s: Session, v: Viewport, input: ElevationInput, id: string) {
  const ctx = canvas.getContext('2d');
  let fitted = false;
  return (mouse: Vec2 | null) => {
    if (!ctx || !s.model.roomElevations[id]) return;
    const model = input.previewModel() ?? s.model;
    const d = drawRoomElevation(model, id);
    if (!fitted) {
      fit(v, d);
      fitted = true;
    }
    canvas.style.cursor = input.cursor(mouse);
    canvas.dataset['primitives'] = String(d.primitives.length);
    canvas.dataset['view'] = JSON.stringify({ s: v.s, ox: v.ox, oy: v.oy });
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER_BG[s.paper];
    ctx.fillRect(0, 0, v.width, v.height);
    const r: RenderContext = { ctx, v, pens: s.model.display.penTable, scale: d.scale, paper: s.paper };
    drawDrawing(r, d);
    drawZoneOverlay(ctx, v, s, model, id, input.zones);
    drawRegionOverlay(ctx, v, s, model, id, input.regions);
    drawOriginOverlay(ctx, v, s.model, id, input.origins);
  };
}

/** Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) v aktivním okně výkresu: jedno Zpět vrátí celé tažení počátku. */
function undoKey(s: Session, index: number, e: KeyboardEvent): boolean {
  const t = e.target;
  if (
    s.active !== index ||
    t instanceof HTMLInputElement ||
    t instanceof HTMLSelectElement ||
    t instanceof HTMLTextAreaElement
  )
    return false;
  if (!(e.ctrlKey || e.metaKey) || !/^[zy]$/i.test(e.key)) return false;
  if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
  else s.redo();
  s.changed();
  return true;
}

const typing = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

/** Esc: konec štětce, výběru bodu počátku, kreslení, menu a rozpracovaných tažení. */
function escape(s: Session, input: ElevationInput) {
  const e2 = s.elevationEdit;
  if (
    e2.brush === undefined &&
    !e2.pickOrigin &&
    !e2.draw &&
    !e2.menu &&
    !input.origins.active &&
    !input.regions.active
  )
    return;
  delete e2.brush;
  input.cancel();
  s.changed();
}

/**
 * Klávesy okna (tabulka kláves, kontext „Výkres obkladu“): Zpět / Znovu, Esc, X = nástroj Dělit, mezerník =
 * směr čáry Dělit, Delete = zrušit dělení vybraných dílů.
 */
function keyDown(s: Session, index: number, e: KeyboardEvent, input: ElevationInput) {
  if (undoKey(s, index, e)) return e.preventDefault();
  if (s.active !== index || typing(e.target)) return;
  const ed = s.elevationEdit;
  if (e.key === 'Escape') escape(s, input);
  else if (e.key === 'Delete' && selectedParts(s)) unmergeSelected(s);
  else if (/^x$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
    if (ed.draw === 'divide') delete ed.draw;
    else {
      ed.draw = 'divide';
      delete ed.pickOrigin;
    }
    s.changed();
  } else if (e.key === ' ' && ed.draw === 'divide') {
    e.preventDefault();
    ed.divideDir = (ed.divideDir ?? 'v') === 'v' ? 'h' : 'v';
    s.changed();
  }
}

/** Pravé tlačítko na dílu: vybere ho (když už není ve výběru) a otevře menu; mimo díl menu zavře. */
function contextMenu(s: Session, input: ElevationInput, p: Vec2, canvas: HTMLCanvasElement) {
  const part = input.regions.partAt(p);
  if (!part) delete s.elevationEdit.menu;
  else {
    const x = selectedParts(s);
    const mine = x && x.face.wallId === part.wallId && x.face.side === part.side;
    if (!mine || !x.ids.includes(part.part.id)) selectParts(s, part, [part.part.id]);
    s.elevationEdit.menu = { x: p.x + canvas.offsetLeft, y: p.y + canvas.offsetTop };
  }
  s.changed();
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
}): () => void {
  window.addEventListener('mousemove', on.mousemove);
  window.addEventListener('mouseup', on.mouseup);
  window.addEventListener('keydown', on.keydown);
  return () => {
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

function attach(canvas: HTMLCanvasElement, s: Session, id: string, index: number): () => void {
  const v = new Viewport();
  const input = new ElevationInput(s, id, v);
  const paint = painter(canvas, s, v, input, id);
  let frame = 0;
  let mouse: Vec2 | null = null;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint(mouse)));
  };
  const at = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const resize = () => (fitCanvas(canvas, v), schedule());
  const onWheel = (e: WheelEvent) => (
    e.preventDefault(),
    v.zoomAt(at(e), e.deltaY < 0 ? 1.15 : 1 / 1.15),
    schedule()
  );
  const onDown = (e: MouseEvent) => {
    if (e.button === 0 && s.elevationEdit.menu) delete s.elevationEdit.menu;
    input.down(at(e), e.button, e.ctrlKey || e.metaKey, e.altKey, e.shiftKey);
    schedule();
  };
  const onMenu = (e: MouseEvent) => (e.preventDefault(), contextMenu(s, input, at(e), canvas));
  const onMove = (e: MouseEvent) => {
    mouse = at(e);
    input.move(mouse, e.altKey, e.shiftKey);
    const inside = e.target === canvas;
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
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('contextmenu', onMenu);
  const offWindow = listenWindow({ mousemove: onMove, mouseup: onUp, keydown: onKey });
  return () => {
    input.cancel();
    setStatus(s, undefined);
    offWindow();
    cancelAnimationFrame(frame);
    observer.disconnect();
    off();
    offFont();
    canvas.removeEventListener('wheel', onWheel);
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
