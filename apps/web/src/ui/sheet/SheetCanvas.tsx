// Plátno výkresu (návrh výkresových listů 3.5): při otevření se list vejde do okna; překreslí se při každé
// změně modelu (kresby jsou živé – nic se neukládá jako obrázek). Ovládání v sheet-input.ts.
import { fieldKeepsKey } from '../../keys/field.ts';
import { useEffect, useRef } from 'preact/hooks';
import type { Vec2 } from '@bim-light/core';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { SheetDrafts } from './sheet-drafts.ts';
import { SheetInput } from './sheet-input.ts';
import { onImageLoaded } from '../../render/image-cache.ts';
import { attachSheet, sheetSurface, sheetZoomKey, type SheetSurface } from './sheet-surface.ts';
import { titleRect } from './sheet-title.ts';
import { offerPick, selectedDrawing } from './sheet-ui.ts';

/** Přepis titulku: kresba a obálka jejího titulku na plátně (px). */
export interface TitleEdit {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
import { paintSheet, PaperViewport } from './sheet-render.ts';

function fitCanvas(canvas: HTMLCanvasElement, v: PaperViewport): void {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

function painter(
  canvas: HTMLCanvasElement,
  s: Session,
  v: PaperViewport,
  input: SheetInput,
  drafts: SheetDrafts | null,
) {
  const ctx = canvas.getContext('2d');
  // Jiný formát = jiný papír: list se do okna vejde znovu.
  let fitted = '';
  return () => {
    const c = input.composed();
    if (!ctx || !c) return;
    const size = `${c.size.width}×${c.size.height}`;
    if (fitted !== size && v.width > 0) {
      v.zoomToBox(0, 0, c.size.width, c.size.height);
      fitted = size;
      s.changed('cursor');
    }
    canvas.dataset['view'] = JSON.stringify({ s: v.s, ox: v.ox, oy: v.oy });
    canvas.dataset['drawings'] = String(c.drawings.length);
    canvas.dataset['pending'] = String(c.drawings.filter((d) => d.pending).length);
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const drag = input.drag ? { id: input.drag.id, delta: input.drag.delta } : null;
    paintSheet(
      {
        ctx,
        v,
        pens: s.model.display.penTable,
        paper: s.paper,
        hairline: !s.screen.trueWeight,
        drag,
        selected: input.selected,
        guides: input.guides,
        crop: input.crop?.rect ?? null,
      },
      c,
    );
    const pens = s.model.display.penTable;
    drafts?.overlay({ ctx, v, pens, paper: s.paper, hairline: !s.screen.trueWeight, scale: 1 });
  };
}

/** Bod události v souřadnicích plátna (px). */
function pointIn(canvas: HTMLCanvasElement, e: MouseEvent): Vec2 {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** Kolečko myši: zoom papíru kolem kurzoru. */
const wheelZoom =
  (v: PaperViewport, at: (e: MouseEvent) => Vec2, schedule: () => void) => (e: WheelEvent) => {
    e.preventDefault();
    v.zoomAt(at(e), e.deltaY < 0 ? 1.15 : 1 / 1.15);
    schedule();
  };

interface Callbacks {
  readonly onSelect: (id: string | null) => void;
  readonly onEditTitle: (e: TitleEdit) => void;
}

/** Obálka titulku kresby na plátně (px; papír má y nahoru). */
function editAt(input: SheetInput, v: PaperViewport, id: string): TitleEdit | null {
  const r = titleRect(input.composed(), id);
  if (!r) return null;
  const a = v.toScreen({ x: r.x, y: r.y + r.h });
  const b = v.toScreen({ x: r.x + r.w, y: r.y });
  return { id, x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}

function inputFor(s: Session, sheetId: string, v: PaperViewport, cb: Callbacks): SheetInput {
  const input: SheetInput = new SheetInput(s, sheetId, v, cb.onSelect, (id) => {
    const e = editAt(input, v, id);
    if (e) cb.onEditTitle(e);
  });
  return input;
}

interface Parts {
  readonly canvas: HTMLCanvasElement;
  readonly s: Session;
  readonly index: number;
  readonly v: PaperViewport;
  readonly input: SheetInput;
  /** 2D kresba výkresu (přepínač v3); má přednost před ovládáním kreseb. */
  readonly drafts: SheetDrafts | null;
  readonly schedule: () => void;
  readonly surface: SheetSurface;
}

/** Myš a klávesy okna výkresu: nejdřív 2D kresba výkresu, pak kresby pohledů (SheetInput). */
function handlers({ canvas, s, index, v, input, drafts, schedule, surface }: Parts) {
  const at = (e: MouseEvent) => pointIn(canvas, e);
  const onDown = (e: MouseEvent) => {
    canvas.focus();
    if (!drafts?.down(at(e), e.button, e.shiftKey, e.altKey, e.ctrlKey || e.metaKey))
      input.down(at(e), e.button);
    schedule();
  };
  const onMove = (e: MouseEvent) => {
    // Mimo plátno bez tahu není co kreslit.
    if (e.target !== canvas && !e.buttons) return;
    if (!drafts?.move(at(e), e.shiftKey, e.altKey)) input.move(at(e), e.altKey, e.shiftKey);
    if (e.target === canvas || input.crop) canvas.style.cursor = input.cursor(at(e));
    schedule();
  };
  const onUp = () => (drafts?.up(), input.up(), schedule());
  const onDbl = (e: MouseEvent) => (drafts?.dbl() ? schedule() : input.open(at(e)));
  const keys = (e: KeyboardEvent) => drafts?.key(e) || input.key(e) || sheetZoomKey(surface, e);
  const onKey = (e: KeyboardEvent) => {
    if (s.active !== index || is3DFocused(s) || fieldKeepsKey(e) || !keys(e)) return;
    e.preventDefault();
    e.stopPropagation();
    schedule();
  };
  return listen(
    canvas,
    {
      wheel: wheelZoom(v, at, () => (schedule(), s.changed('cursor'))),
      mousedown: onDown,
      dblclick: onDbl,
      mouseleave: () => (drafts?.draft.edit.leave(), schedule()),
    },
    { mousemove: onMove, mouseup: onUp, keydown: onKey },
  );
}

function attach(
  canvas: HTMLCanvasElement,
  s: Session,
  ids: { sheetId: string; index: number },
  cb: Callbacks,
) {
  const { sheetId, index } = ids;
  const v = new PaperViewport();
  const input = inputFor(s, sheetId, v, cb);
  input.selected = selectedDrawing(s, sheetId);
  const drafts = new SheetDrafts(s, sheetId, v, (p) => input.onDrawing(p));
  const surface = sheetSurface(v, input);
  const paint = painter(canvas, s, v, input, drafts);
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => ((frame = 0), paint()));
  };
  const resize = () => (fitCanvas(canvas, v), schedule());
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const offs = [
    s.subscribe(() => schedule()),
    onDrawingFontLoaded(schedule),
    onImageLoaded(schedule),
    attachSheet(s, index, surface),
    handlers({ canvas, s, index, v, input, drafts, schedule, surface }),
    offerPick(s, sheetId, (id) => (input.select(id), schedule())),
  ];
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    offs.forEach((f) => f());
  };
}

type Handlers = Record<string, (e: never) => void>;

/** Posluchače plátna a okna prohlížeče; vrátí jejich odebrání. */
function listen(canvas: HTMLCanvasElement, onCanvas: Handlers, onWindow: Handlers): () => void {
  const c = Object.entries(onCanvas) as [string, EventListener][];
  const w = Object.entries(onWindow) as [string, EventListener][];
  for (const [k, f] of c) canvas.addEventListener(k, f, k === 'wheel' ? { passive: false } : undefined);
  for (const [k, f] of w) window.addEventListener(k, f);
  return () => {
    for (const [k, f] of c) canvas.removeEventListener(k, f);
    for (const [k, f] of w) window.removeEventListener(k, f);
  };
}

/** Plátno výkresu v okně `index`; vybraná kresba se hlásí panelu vlastností. */
export function SheetCanvas(p: {
  s: Session;
  sheetId: string;
  index: number;
  onSelect: (id: string | null) => void;
  onEditTitle: (e: TitleEdit) => void;
}) {
  const { s, sheetId, index } = p;
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef(p);
  cb.current = p;
  useEffect(() => {
    const callbacks: Callbacks = {
      onSelect: (id) => cb.current.onSelect(id),
      onEditTitle: (e) => cb.current.onEditTitle(e),
    };
    return ref.current ? attach(ref.current, s, { sheetId, index }, callbacks) : undefined;
  }, [s, sheetId, index]);
  return (
    <canvas
      ref={ref}
      tabIndex={0}
      class="drawing section-canvas"
      data-testid={index === s.active ? 'sheet-canvas' : 'sheet-canvas-passive'}
      onMouseDown={() => activate(s, index)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
