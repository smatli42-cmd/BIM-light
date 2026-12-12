// Půdorysný náhled typu okna v editoru okna (pokyn uživatele 2026-12-10): okno v kusu zateplené stěny
// nakreslené stejným jádrem jako výkres (drawView přes funkci grafiky, základy 4, 11) – mění se s typem,
// otevíráním, parapety, přesahem zateplení i bezrámovým oknem. Prázdný projekt + příkazy (základ 6), nic
// se neukládá. Vnější líc nahoře, vnitřek dole (jako vzor uživatele).
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Drawing } from '../drawing/primitives.ts';
import { drawingToSvg } from '../drawing/svg.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { DisplaySettings, Detail } from '../style/types.ts';
import { drawView } from '../view/draw-view.ts';
import type { Model } from '../model/types.ts';
import { roofWindowPlanPreview } from '../roof-window/preview.ts';
import type { WindowType } from './types.ts';

/** Typ stěny náhledu (zateplená, ať je vidět přesah zateplení přes rám). */
export const PLAN_PREVIEW_WALL = 'Obvodová zateplená 465';
/** Kus stěny vedle otvoru (mm). */
const SIDE = 700;
const PREVIEW_ID = '__okno_nahled__';
/** Popisky se v náhledu nekreslí (patří instanci, ne typu). */
const SKIP = new Set(['popiska okna', 'popiska dveří']);

export interface PlanPreviewOptions {
  readonly mirror?: boolean;
  readonly detail?: Detail;
  /** Nastavení zobrazení a styl projektu (pera, čáry, položky kresby); chybí = výchozí. */
  readonly display?: DisplaySettings;
  readonly styleId?: string;
}

export interface PlanPreview {
  readonly drawing: Drawing;
  readonly box: { readonly min: { x: number; y: number }; readonly max: { x: number; y: number } };
  readonly display: DisplaySettings;
}

/** Kresba náhledu, nebo text chyby (typ nejde do stěny vložit). */
export function windowPlanPreview(type: WindowType, opt: PlanPreviewOptions = {}): PlanPreview | string {
  if (type.roof) return roofWindowPlanPreview(type, opt);
  const newId = sequentialIds(7);
  const base = createEmptyProject(newId, 'Náhled okna');
  const own: WindowType = type.lintel ? { ...type, lintel: { ...type.lintel, materialId: null } } : type;
  const ed = new Editor(
    { ...base, windowTypes: { [own.id]: own } },
    { registry: createCoreRegistry(), newId },
  );
  const wallType = Object.values(base.wallTypes).find((t) => t.name === PLAN_PREVIEW_WALL);
  const storeyId = Object.keys(base.storeys)[0];
  if (!wallType || !storeyId) return 'Náhled: chybí typ stěny';
  const W = own.width;
  const path = { kind: 'line', start: { x: -SIDE, y: 0 }, end: { x: W + SIDE, y: 0 } };
  const wall = ed.execute('wall.create', { storeyId, typeId: wallType.id, path });
  if (!wall.ok) return wall.error.message;
  const wallId = wall.created[0] as string;
  const placed = ed.execute('window.place', {
    wallId,
    typeId: own.id,
    center: { x: W / 2, y: 0 },
    openSide: 'ref',
    mirror: opt.mirror ?? false,
  });
  if (!placed.ok) return placed.error.message;
  return previewDrawing(ed.model, storeyId, new Set([wallId, ...placed.created]), opt, {
    min: -SIDE / 2,
    max: W + SIDE / 2,
  });
}

/**
 * Kresba půdorysu podlaží náhledu (měřítko 1:20, styl projektu) jen s prvky `keep`; rámeček = rozsah x
 * a svislý rozsah kresby. Sdílí náhled okna ve stěně i střešního okna.
 */
export function previewDrawing(
  m: Model,
  storeyId: string,
  keep: ReadonlySet<string>,
  opt: PlanPreviewOptions,
  xs: { readonly min: number; readonly max: number },
): PlanPreview | string {
  const v = Object.values(m.views).find((x) => x.storeyId === storeyId);
  if (!v) return 'Náhled: chybí půdorys';
  const display = opt.display ?? m.display;
  const styleId = opt.styleId && display.styles[opt.styleId] ? opt.styleId : v.styleId;
  const local = { ...v.local, detail: opt.detail ?? ('medium' as const) };
  const view = { ...v, id: PREVIEW_ID, styleId, scale: 20, temporary: null, local };
  const drawing = drawView({ ...m, display, views: { ...m.views, [PREVIEW_ID]: view } }, PREVIEW_ID);
  const primitives = drawing.primitives.filter(
    (p) => keep.has(p.source.elementId ?? '') && !SKIP.has(p.source.role),
  );
  const ys = primitives.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
  const box = {
    min: { x: xs.min, y: Math.min(0, ...ys) - 80 },
    max: { x: xs.max, y: Math.max(0, ...ys) + 80 },
  };
  return { drawing: { ...drawing, primitives }, box, display };
}

/** SVG náhledu pro editor (šířka v px). */
export function windowPlanPreviewSvg(type: WindowType, widthPx: number, opt: PlanPreviewOptions = {}) {
  const r = windowPlanPreview(type, opt);
  if (typeof r === 'string') return r;
  return drawingToSvg(r.drawing, { pens: r.display.penTable, box: r.box, widthPx });
}
