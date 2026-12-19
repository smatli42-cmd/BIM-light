// Vykreslení řezu / pohledu do plátna pracovního okna: kresba z jádra (drawSection) přes stejné vykreslení
// primitiv jako půdorys, zvýraznění výběru a prvku pod kurzorem, překryv nástrojů (section-input.ts).
import { drawMarked } from '../../render/highlight.ts';
import type { Drawing, Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { DRAFT_TOOLS } from '../../interaction/tools/draft/draft-kinds.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { uiPx } from '../../session/ui-scale.ts';
import { sectionDrawing } from '../../render/drawings.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import { drawEdited } from '../../render/screen-layers.ts';
import { editedIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import type { CardState } from './section-card.ts';
import type { SectionTracker } from './section-grips.ts';
import type { SectionInput } from './section-input.ts';

function pointsOf(d: Drawing): Vec2[] {
  return d.primitives.flatMap((p) =>
    p.kind === 'line' ? [...p.points] : p.kind === 'text' ? [p.at] : [...p.polygon],
  );
}

/** Přiblíží výřez na celou kresbu i s modrými úrovněmi podlaží (jejich značky mají místo po stranách). */
function fit(v: Viewport, d: Drawing, levels: readonly Vec2[]) {
  const pts = [...pointsOf(d), ...levels];
  if (!pts.length) return;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  v.zoomToBox(
    Math.min(...xs),
    Math.min(...ys),
    Math.max(...xs),
    Math.max(...ys),
    levels.length ? uiPx(90) : 40,
  );
}

/** Co potřebuje plátno řezu: sezení, výřez, vstup myši a oznámení ven. */
export interface SectionPaintCtx {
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
export function sectionPainter(
  c: Omit<SectionPaintCtx, 'schedule' | 'onTracker'>,
  ctx: CanvasRenderingContext2D,
  id: string,
) {
  const { canvas, s, v } = c;
  let fitted = false;
  let counted: Drawing | null = null;
  return () => {
    if (!s.model.sections[id]) return;
    // Náhled přesunu / kopie: kresba řezu z modelu po zkušebním příkazu.
    const d = sectionDrawing(s, c.input.transform.previewModel() ?? s.model, id);
    if (!fitted) {
      fit(v, d, c.input.levels.ends());
      fitted = true;
    }
    // Kreslicí nástroj v řezu = kříž, výběr = šipka (jako v půdorysu), posun výkresu = ručička.
    canvas.style.cursor = c.input.panning
      ? 'grabbing'
      : DRAW_TOOLS.includes(s.tool.id)
        ? 'crosshair'
        : 'default';
    // Počty pro prohlížečové testy jen u nové kresby (hotová kresba z mezipaměti je tentýž objekt).
    if (counted !== d) {
      canvas.dataset['primitives'] = String(d.primitives.length);
      canvas.dataset['hatches'] = String(d.primitives.filter((p) => p.kind === 'hatch').length);
      counted = d;
    }
    // Převod mm výkresu → px plátna pro prohlížečové testy.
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
    // Režim Upravit skupinu: prvky mimo skupinu ztlumené i v řezu (skupiny-rozbor 10).
    const edited = editedIds(s);
    if (edited) drawEdited(r, d, edited);
    else drawDrawing(r, d);
    // Výběr a předzvýraznění jako v půdorysu: čáry vybraných prvků barvou výběru, prvek pod kurzorem světle.
    const hover = new Set([...c.input.sel.highlighted, ...c.input.beam.highlighted]);
    for (const p of d.primitives) {
      const id = p.source.dimensionId ?? p.source.elementId;
      if (p.kind !== 'line' && p.kind !== 'text') continue;
      if (id && s.selection.has(id)) drawMarked(r, p, 'select');
      else if (id && hover.has(id)) drawMarked(r, p, 'hover');
    }
    c.input.overlay(r);
  };
}
