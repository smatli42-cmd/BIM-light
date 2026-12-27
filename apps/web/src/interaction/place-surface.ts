// Plocha s ručním umístěním kusu (rozvinutá deska, řada skříní): nástroj „umístit rukou“ jde do item-placer.ts, tah
// hotového kusu do plane-drag.ts a klik kus vybere. Plocha dodá jen převod kurzoru na místo a kus pod ním.
import type { Id, Vec2 } from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { pickBoard } from '../session/cabinet-board.ts';
import { placeToolOf, type PlaceCursor } from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';
import { graphicDragHost } from './graphic-drag.ts';
import { itemDragHost, type OnPlane } from './item-drag.ts';
import { placeClick, placeHover, PLACE_SNAP_PX } from './item-placer.ts';
import { listen, middlePan, runPlaneDrag, screenAt, wheelZoom, type DragSlot } from './plane-surface.ts';

export interface PlaceSurface {
  /** Místo pod bodem plochy (mm); null = mimo. */
  readonly cursor: (p: Vec2, tol: number) => PlaceCursor | null;
  /** Kus pod bodem plochy: označení výběru a id; grafika na dílci id kusu nemá. */
  readonly itemAt: (p: Vec2) => { readonly pick: string; readonly id: Id | null } | null;
  readonly plane: OnPlane;
}

export function attachPlaceSurface(
  el: HTMLElement,
  s: Session,
  id: Id,
  v: Viewport,
  slot: DragSlot,
  surface: () => PlaceSurface,
  redraw: () => void,
): () => void {
  const onMove = (e: MouseEvent) => {
    if (!placeToolOf(id)) return;
    const p = v.toWorld(screenAt(el, e));
    placeHover(s, id, surface().cursor(p, e.altKey ? 0 : v.px(PLACE_SNAP_PX)));
  };
  const onDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    slot.stopDrag?.();
    if (placeToolOf(id)) return (onMove(e), e.preventDefault(), void placeClick(s, id));
    const q = screenAt(el, e);
    const { itemAt, plane } = surface();
    const hit = itemAt(v.toWorld(q));
    const click = () => pickBoard(s, id, hit?.pick ?? null);
    const o = { plane, tol: v.px(PLACE_SNAP_PX), click, moved: click };
    const host = hit && (hit.id ? itemDragHost(s, hit.id, o) : graphicDragHost(s, id, hit.pick, o));
    if (!host) return click();
    e.preventDefault();
    runPlaneDrag(el, v, host, q, slot, redraw);
  };
  const onLeave = () => placeHover(s, id, null);
  const offs = [
    listen(el, { mousemove: onMove, mousedown: onDown, mouseleave: onLeave }),
    middlePan(el, v, redraw),
    wheelZoom(el, v, redraw),
  ];
  return () => {
    slot.stopDrag?.();
    offs.forEach((f) => f());
  };
}
