// Plátno řezu / pohledu v pracovním okně: kresba z jádra (drawSection) přes stejné vykreslení primitiv jako
// půdorys (pera podle měřítka řezu, podklad podle motivu); vybrané výškové kóty barvou výběru, náhled nástroje
// Výšková kóta (section-input.ts). Kolečko přiblíží; při otevření se kresba vejde do okna. Překreslí se při
// každé změně modelu (řez se počítá z modelu, nic se neukládá).
import { useEffect, useRef } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { onHistoryStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { SectionInput } from './section-input.ts';
import { cardTimer, type CardState } from './section-card.ts';
import type { SectionTracker } from './section-grips.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { sectionPainter, type SectionPaintCtx } from './section-paint.ts';
import { sectionNeedsPaint } from '../../render/window-paint.ts';

/** Poloha myši v px plátna. */
function offset(canvas: HTMLCanvasElement, e: MouseEvent) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** Myš, kolečko a klávesy; vrací úklid. */
function events(c: SectionPaintCtx): () => void {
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
    else {
      card.hide();
      // Zvýraznění pod kurzorem zhasne mimo plochu (standard 2.14).
      if (input.drafts.edit.leave()) schedule();
    }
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
  const paint = sectionPainter({ canvas, s, v, input, index, onCard }, ctx, sectionId);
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
  // Pohyb kurzoru a výřez půdorysu se okna řezu netýkají (revize 58-1).
  const off = s.subscribe((kind) => sectionNeedsPaint(kind) && schedule());
  const offFont = onDrawingFontLoaded(schedule);
  const offEvents = events({ canvas, s, v, input, schedule, index, onCard, onTracker });
  const offHistory = onHistoryStep(s, () => input.modelChanged());
  return () => {
    offHistory();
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
