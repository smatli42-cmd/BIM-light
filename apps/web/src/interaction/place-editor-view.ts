// Ruční umístění a tah kusu v pohledech editoru skříně (čelo, řez, půdorys): převod kurzoru na plochu dílce a zpět.
// Deska z hrany ukáže jen jeden směr, druhý drží její střed; dvířka nepřekáží, když je pohled nekreslí.
import {
  editorGraphicAt,
  editorItemAt,
  editorSpot,
  inView,
  isFront,
  itemKindOf,
  pickedItem,
  viewMap,
  type Board,
  type Cabinet,
  type SpotView,
  type Vec2,
  type Vec3,
} from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { pickBoard, pickedBoardsOf } from '../session/cabinet-board.ts';
import { cutCabinet } from '../session/cabinet-cut.ts';
import { placeToolOf } from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';
import { graphicDragHost } from './graphic-drag.ts';
import { itemDragHost } from './item-drag.ts';
import { paintItem, type Project } from './item-paint.ts';
import { placeClick, placeHover, PLACE_SNAP_PX } from './item-placer.ts';
import { paintEdges, paintPlace } from './place-paint.ts';
import type { PlaneDragHost } from './plane-drag.ts';

/** Deska z hrany se bere ze vzdálenosti (px). */
const EDGE_PX = 8;

export interface EditorView {
  readonly s: Session;
  readonly c: Cabinet;
  readonly kind: SpotView;
  readonly v: Viewport;
  /** Pohled kreslí skříň bez dvířek. */
  readonly bare: boolean;
}

const skip = (x: EditorView) => (x.bare ? (b: Board) => isFront(b) : undefined);
const local = ({ s, c, kind, v }: EditorView, q: Vec2) => viewMap(s.model, c, kind).from(v.toWorld(q));

/** Průmět bodu projektu do pohledu. */
export const viewProject = ({ s, c, kind, v }: EditorView): Project => {
  const map = viewMap(s.model, c, kind);
  return (p) => v.toScreen(map.to(inView(s.model, c, kind, p).at));
};

/** Pohyb nad pohledem; vrací, jestli nástroj běží. */
export function placeMove(x: EditorView, q: Vec2, alt: boolean): boolean {
  const { s, c, kind, v } = x;
  if (!placeToolOf(c.id)) return false;
  const no = skip(x);
  const spot = editorSpot(s.model, cutCabinet(c), kind, local(x, q), EDGE_PX / v.s, {
    ...(no && { skip: no }),
  });
  placeHover(s, c.id, spot && { spot, gap: null, tol: alt ? 0 : PLACE_SNAP_PX / v.s });
  return true;
}

export const placeDown = (x: EditorView, q: Vec2, alt: boolean): boolean =>
  placeMove(x, q, alt) && placeClick(x.s, x.c.id);

/** Panel, díl nebo grafika pod kurzorem. */
export function itemUnder(x: EditorView, q: Vec2): string | null {
  const [c, p, tol] = [cutCabinet(x.c), local(x, q), 2 / x.v.s];
  return editorItemAt(x.s.model, c, x.kind, p, tol, skip(x)) ?? editorGraphicAt(c, x.kind, p, tol, skip(x));
}

/** Tah vybraného nebo ukázaného kusu po jeho ploše. */
export function itemViewDrag(x: EditorView, q: Vec2, tap: () => void): PlaneDragHost | null {
  const { s, c, kind, v } = x;
  const pick = itemUnder(x, q);
  const it = pick && pickedItem(s.model, pick);
  if (!pick) return null;
  const map = viewMap(s.model, c, kind);
  const o = {
    plane: (p: Vec3) => map.to(inView(s.model, c, kind, p).at),
    tol: PLACE_SNAP_PX / v.s,
    click: tap,
    moved: () => pickBoard(s, c.id, pick),
  };
  return it ? itemDragHost(s, it.id, o) : graphicDragHost(s, c.id, pick, o);
}

/** Náhled nástroje a vybraný kus s mírami od hran. */
export function paintEditorItems(ctx: CanvasRenderingContext2D, x: EditorView) {
  const { s, c } = x;
  const to = viewProject(x);
  for (const pick of pickedBoardsOf(c.id).filter(itemKindOf)) {
    const it = pickedItem(s.model, pick);
    if (!it) continue;
    paintItem(ctx, to, s.model, it, 'vybrany');
    if (it.mount?.kind === 'face') paintEdges(ctx, to, s.model, it, it.mount);
  }
  const plan = paintPlace(ctx, to, s, c.id);
  ctx.canvas.dataset['place'] = plan ? JSON.stringify(plan.mount) : '';
}
