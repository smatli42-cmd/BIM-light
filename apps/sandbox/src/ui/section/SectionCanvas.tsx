// Plátno řezu / pohledu v pracovním okně: kresba z jádra (drawSection) přes stejné vykreslení primitiv jako
// půdorys (pera podle měřítka řezu, podklad podle motivu); vybrané výškové kóty barvou výběru, náhled nástroje
// Výšková kóta (section-input.ts). Kolečko přiblíží; při otevření se kresba vejde do okna. Překreslí se při
// každé změně modelu (řez se počítá z modelu, nic se neukládá).
import { drawSection, type Drawing, type Vec2 } from '@bim-light/core';
import { drawEdited } from '../../render/screen-layers.ts';
import { editedIds } from '../../session/groups.ts';
import { useEffect, useRef } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { AUX_LIGHT, SELECT } from '../../render/overlay.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { SectionInput } from './section-input.ts';
import { cardTimer, type CardState } from './section-card.ts';
import type { SectionTracker } from './section-grips.ts';
import { DRAFT_TOOLS } from '../../interaction/tools/draft/draft-kinds.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';

function pointsOf(d: Drawing): Vec2[] {
  return d.primitives.flatMap((p) =>
    p.kind === 'line' ? [...p.points] : p.kind === 'text' ? [p.at] : [...p.polygon],
  );
}

/** Přiblíží výřez na celou kresbu. */
function fit(v: Viewport, d: Drawing) {
  const pts = pointsOf(d);
  if (!pts.length) return;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  v.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 40);
}

interface Ctx {
  readonly canvas: HTMLCanvasElement;
  readonly s: Session;
  readonly v: Viewport;
  readonly input: SectionInput;
  readonly schedule: () => void;
  readonly index: number;
  /** Karta prvku po podržení myši (section-card.ts). */
  readonly onCard: (c: CardState) => void;
  /** Tracker úchopu u kurzoru (section-grips.ts). */
  readonly onTracker: (t: SectionTracker | null) => void;
}

/** Poloha myši v px plátna. */
function offset(canvas: HTMLCanvasElement, e: MouseEvent) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** Myš, kolečko a klávesy; vrací úklid. */
function events(c: Ctx): () => void {
  const { canvas, v, input } = c;
  const schedule = () => (
    c.schedule(),
    c.onTracker(input.grips.tracker() ?? input.beam.tracker() ?? input.transform.tracker())
  );
  const at = (e: MouseEvent) => offset(canvas, e);
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    v.zoomAt(at(e), e.deltaY < 0 ? 1.15 : 1 / 1.15);
    schedule();
  };
  // Ctrl+klik přidá / ubere z výběru jako Shift (zvyk Windows; pravidla-interakce: Skupiny prvků 1).
  const add = (e: MouseEvent) => e.shiftKey || (e.button === 0 && (e.ctrlKey || e.metaKey));
  const onDown = (e: MouseEvent) => (input.down(at(e), e.button, add(e), e.altKey), schedule());
  const card = cardTimer(
    c.s,
    () => input.sel.hover,
    c.onCard,
    () => input.tabCard,
  );
  const onMove = (e: MouseEvent) => {
    const p = at(e);
    const inside = p.x >= 0 && p.y >= 0 && p.x <= canvas.clientWidth && p.y <= canvas.clientHeight;
    if (input.move(p, e.altKey, e.shiftKey)) schedule();
    if (inside) card.move(p, e.buttons);
    else card.hide();
  };
  const onUp = () => (input.up(), schedule());
  const onDbl = (e: MouseEvent) => input.dbl(at(e)) && schedule();
  const onKey = (e: KeyboardEvent) => {
    const t = e.target;
    if (c.s.active !== c.index || t instanceof HTMLInputElement || t instanceof HTMLSelectElement) return;
    if (e.key === 'Escape') input.sel.escape();
    if (!input.key(e.key, e.ctrlKey || e.metaKey, e.shiftKey)) return;
    e.preventDefault();
    card.sync();
    schedule();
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

/** Nástroje, které v okně řezu kreslí (kurzor kříž). */
const DRAW_TOOLS: readonly string[] = [
  'beam',
  'join',
  'levelDim',
  'compositionTag',
  'dimension',
  'move',
  'copy',
  'array',
  ...DRAFT_TOOLS,
];

/** Vykreslí řez do plátna; při prvním kreslení přiblíží na celou kresbu. */
function painter(c: Omit<Ctx, 'schedule' | 'onTracker'>, ctx: CanvasRenderingContext2D, id: string) {
  const { canvas, s, v } = c;
  let fitted = false;
  return () => {
    if (!s.model.sections[id]) return;
    // Náhled přesunu / kopie: kresba řezu z modelu po zkušebním příkazu.
    const d = drawSection(c.input.transform.previewModel() ?? s.model, id);
    if (!fitted) {
      fit(v, d);
      fitted = true;
    }
    // Kreslicí nástroj v řezu = kříž, výběr = šipka (jako v půdorysu), posun výkresu = ručička.
    canvas.style.cursor = c.input.panning
      ? 'grabbing'
      : DRAW_TOOLS.includes(s.tool.id)
        ? 'crosshair'
        : 'default';
    canvas.dataset['primitives'] = String(d.primitives.length);
    canvas.dataset['hatches'] = String(d.primitives.filter((p) => p.kind === 'hatch').length);
    // Převod mm výkresu → px plátna pro prohlížečové testy.
    canvas.dataset['view'] = JSON.stringify({ s: v.s, ox: v.ox, oy: v.oy });
    const ratio = window.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER_BG[s.paper];
    ctx.fillRect(0, 0, v.width, v.height);
    const r: RenderContext = { ctx, v, pens: s.model.display.penTable, scale: d.scale, paper: s.paper };
    // Režim Upravit skupinu: prvky mimo skupinu ztlumené i v řezu (skupiny-rozbor 10).
    const edited = editedIds(s);
    if (edited) drawEdited(r, d, edited);
    else drawDrawing(r, d);
    // Výběr a předzvýraznění jako v půdorysu: čáry vybraných prvků barvou výběru, prvek pod kurzorem světle.
    const hover = new Set([...c.input.sel.highlighted, ...c.input.beam.highlighted]);
    for (const p of d.primitives) {
      const id = p.source.dimensionId ?? p.source.elementId;
      if (p.kind !== 'line' && p.kind !== 'text') continue;
      if (id && s.selection.has(id)) drawPrimitive(r, p, SELECT);
      else if (id && hover.has(id)) drawPrimitive(r, p, AUX_LIGHT);
    }
    c.input.overlay(r);
  };
}

/** Překreslování, velikost plátna a ovládání; vrací úklid. */
function attach(
  canvas: HTMLCanvasElement,
  s: Session,
  sectionId: string,
  index: number,
  onCard: (c: CardState) => void,
  onTracker: (t: SectionTracker | null) => void,
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const v = new Viewport();
  const input = new SectionInput(s, sectionId, v);
  const paint = painter({ canvas, s, v, input, index, onCard }, ctx, sectionId);
  let frame = 0;
  const schedule = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
  };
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
  const off = s.subscribe(schedule);
  const offFont = onDrawingFontLoaded(schedule);
  const offEvents = events({ canvas, s, v, input, schedule, index, onCard, onTracker });
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    off();
    offFont();
    offEvents();
  };
}

/** Plátno řezu v pracovním okně `index`; klik nebo kolečko udělá okno aktivním. */
export function SectionCanvas(p: {
  s: Session;
  sectionId: string;
  index: number;
  onCard: (c: CardState) => void;
  onTracker: (t: SectionTracker | null) => void;
}) {
  const { s, sectionId, index } = p;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(
    () => (ref.current ? attach(ref.current, s, sectionId, index, p.onCard, p.onTracker) : undefined),
    [s, sectionId, index],
  );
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
