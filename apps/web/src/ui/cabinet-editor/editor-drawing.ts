// Kresby a obdélníky dílců pohledů editoru skříně v mezipaměti podle verze modelu, obrys dílce a přiblížení
// na skříň (vyčleněno z EditorCanvas.tsx, velikost souboru).
import {
  boardBox,
  boxOutline,
  cabinetBox,
  cabinetFrame,
  drawCabinetEditorView,
  editorBoardRects,
  isLegId,
  isPartPick,
  isRailId,
  legBox,
  legRing,
  isFittingId,
  FITTING_PREFIX,
  graphicsOf,
  graphicViewRing,
  viewMap,
  pickedFittingBox,
  pickedPartBox,
  railBox,
  DIM_STEP,
  editorAutoDims,
  editorCutOf,
  editorDims,
  editorPlanDims,
  type Drawing,
  type EditorBoardRect,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { cutCabinet } from '../../session/cabinet-cut.ts';

export type EditorViewKind = 'front' | 'section' | 'plan';

/** Kresba a obdélníky dílců podle verze modelu – výběr dílce ani pohyb myši je nepřepočítává. */
const drawings = new WeakMap<Model, Map<string, Drawing | null>>();
const rects = new WeakMap<Model, Map<string, EditorBoardRect[]>>();

function memo<T>(cache: WeakMap<Model, Map<string, T>>, m: Model, key: string, make: () => T): T {
  let byKey = cache.get(m);
  if (!byKey) cache.set(m, (byKey = new Map()));
  if (!byKey.has(key)) byKey.set(key, make());
  return byKey.get(key) as T;
}

function rectsOf(m: Model, id: string, kind: 'front' | 'section'): EditorBoardRect[] {
  const found = m.cabinets?.[id];
  const c = found && cutCabinet(found);
  return c ? memo(rects, m, `${id}|${kind}|${c.editorCut}`, () => editorBoardRects(m, c, kind)) : [];
}

export function drawingOf(m: Model, id: string, kind: EditorViewKind): Drawing | null {
  const c = m.cabinets?.[id];
  // Řez jde tam, kam ho editor ukazuje (vybranou přihrádkou), ne středem skříně.
  const at = c && kind === 'section' ? editorCutOf(cutCabinet(c)) : undefined;
  return memo(drawings, m, `${id}|${kind}|${at}`, () => (c ? drawCabinetEditorView(m, id, kind, at) : null));
}

/** Obrys dílce v souřadnicích kresby pohledu. */
export function boardRing(m: Model, id: string, kind: EditorViewKind, boardId: string): Vec2[] | null {
  const c = m.cabinets?.[id];
  const b = c?.boards.find((x) => x.id === boardId);
  // Šatní tyč (rail:…) se vybírá jako dílec (připomínka uživatele 2026-12-11 / 10).
  const k =
    c &&
    (b
      ? boardBox(b)
      : isRailId(boardId)
        ? railBox(c, boardId)
        : isFittingId(boardId)
          ? pickedFittingBox(m, c, boardId)
          : isLegId(boardId)
            ? legBox(m, c, boardId)
            : isPartPick(boardId)
              ? pickedPartBox(m, c, boardId)
              : null);
  if (!c || !k) return null;
  // Kulatá nožka má v půdorysu kruh.
  if (kind === 'plan' && isLegId(boardId))
    return legRing(cabinetFrame(m, c), { x: k.x + k.dx / 2, y: k.y + k.dy / 2 }, k.dx);
  if (kind === 'plan') return boxOutline(cabinetFrame(m, c), k);
  const own = graphicsOf(c).find((x) => FITTING_PREFIX + x.f.id === boardId);
  if (own) return graphicViewRing(own.b, own.f, kind).map(viewMap(m, c, kind).to);
  return rectsOf(m, id, kind).find((r) => r.boardId === boardId)?.ring ?? null;
}

/** Přiblížení na skříň s okrajem. */
export function fit(v: Viewport, m: Model, id: string, kind: EditorViewKind) {
  const c = m.cabinets?.[id];
  if (!c) return;
  const dims = kind === 'front' ? editorDims(m, c) : kind === 'plan' ? editorPlanDims(m, c) : [];
  const pts = [
    ...(kind === 'plan'
      ? boxOutline(cabinetFrame(m, c), cabinetBox(c))
      : rectsOf(m, id, kind).flatMap((r) => r.ring)),
    // Kóty kolem čela musí být vidět; v řezu celková hloubka (automatická kóta).
    ...dims.map((d) => (d.dir === 'h' ? { x: d.a.x, y: d.at } : { x: d.at, y: d.a.y })),
    ...(kind === 'section' ? editorAutoDims(m, c, 'section').flatMap((d) => [d.a, d.b]) : []),
    // Místo na vlastní řetězové kóty nad a vpravo (přiblížení se nepřepočítává).
    ...dims.map((d) =>
      d.dir === 'h' ? { x: d.b.x + 2 * DIM_STEP, y: d.a.y } : { x: d.a.x, y: d.b.y + 2 * DIM_STEP },
    ),
  ];
  if (!pts.length) return;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  v.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 40);
}
