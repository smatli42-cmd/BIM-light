// Výběr místnosti (jako Revit: klik dovnitř obrysu nebo na razítko). Zkouší se až po stěnách a deskách,
// protože místnost leží pod nimi; razítko má přednost před vším (je nahoře).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { viewMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { isSelectable } from '../view/draw-view.ts';
import { styleOfView } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { stampCenter, stampLayout, stampLines } from './draw.ts';
import { allRoomGeometry } from './queries.ts';
import { stampFields } from './stamp.ts';

/** Místnost pohledu připravená pro zásah myší: obrys s ostrovy a rámeček razítka (půlrozměry v mm). */
interface RoomPick {
  readonly id: Id;
  readonly outline: readonly Vec2[];
  readonly holes: readonly (readonly Vec2[])[];
  readonly stamp: { readonly at: Vec2; readonly halfW: number; readonly halfH: number } | null;
}

/**
 * Místnosti pohledu, které jde vybrat, s obrysem a rámečkem razítka. Počítá se jednou pro model a pohled
 * (revize 52-3): do výsledku vstupuje jen model (místnosti, stěny, styl a měřítko pohledu, velikosti písma).
 */
const roomPicks = viewMemo((model, view): readonly RoomPick[] => {
  countWork('roomPick');
  const fields = stampFields(styleOfView(model.display, view));
  const geo = allRoomGeometry(model, view.storeyId);
  return Object.values(model.rooms)
    .filter((r) => r.variant.kind === 'main' && isSelectable(model, view, r.id))
    .map((r) => {
      const g = geo.get(r.id);
      const b = g && stampLayout(stampLines(model, r, g, fields), view.scale, model.display.paperSizes);
      return {
        id: r.id,
        outline: g?.outline ?? [],
        holes: g?.holes ?? [],
        stamp: b ? { at: stampCenter(r), halfW: b.halfW, halfH: b.halfH } : null,
      };
    });
});

/** Obrysy místností, které jde vybrat (výběr rámečkem). */
export function selectableRoomOutlines(model: Model, view: View) {
  return roomPicks(model, view).map((r) => ({ id: r.id, outline: r.outline }));
}

/** Místnosti, jejichž razítko leží pod bodem. */
export function roomStampsAt(model: Model, view: View, p: Vec2, tol: number): Id[] {
  return roomPicks(model, view)
    .filter(
      ({ stamp: b }) =>
        !!b && Math.abs(p.x - b.at.x) <= b.halfW + tol && Math.abs(p.y - b.at.y) <= b.halfH + tol,
    )
    .map((r) => r.id);
}

/** Místnosti, do jejichž obrysu bod padne (mimo ostrovy). */
export function roomsAt(model: Model, view: View, p: Vec2): Id[] {
  return roomPicks(model, view)
    .filter((r) => pointInPolygon(p, r.outline) && !r.holes.some((h) => pointInPolygon(p, h)))
    .map((r) => r.id);
}
