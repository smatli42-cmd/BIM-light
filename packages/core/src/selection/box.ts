// Výběr rámečkem (pravidla-interakce: Výběr; kóty 12): zleva doprava jen celé prvky, zprava doleva i protnuté.
// Výsledek má klíče výběru přesunu a kopie (`SELECTION_KEYS`) pro všechny druhy, které jdou v půdorysu vybrat
// (revize 07-4); obrys pro výběr dodává každý druh do registru `BOX_PICKERS` (box-pickers.ts).
import { usableModel } from '../draw-guard/drawable.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { itemOf, itemStorey } from '../rules/items.ts';
import { SELECTION_KEYS, type SelectionKey } from '../transform/types.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';
import { BOX_PICKERS } from './box-pickers.ts';
import { inRect, polygonTouchesRect, type Rect } from './rect.ts';

export { boundsOf, polygonTouchesRect, rectOf, type Rect } from './rect.ts';
export { BOX_PICKERS, dimensionPoints, type BoxContext, type BoxPicker } from './box-pickers.ts';

export interface SelectionFilter {
  readonly walls: boolean;
  readonly dimensions: boolean;
  /** Desky (D2). */
  readonly slabs: boolean;
  /** Místnosti (výběr obrysem). */
  readonly rooms: boolean;
  /** Trámy krovu (S4a); chybí = vybírají se. */
  readonly beams?: boolean;
}

export const ALL_CATEGORIES: SelectionFilter = { walls: true, dimensions: true, slabs: true, rooms: true };

/** Který přepínač filtru kategorií řídí klíč výběru; klíč bez přepínače se vybírá vždy. */
const FILTERED: Partial<Record<SelectionKey, (f: SelectionFilter) => boolean>> = {
  wallIds: (f) => f.walls,
  openingIds: (f) => f.walls,
  slabIds: (f) => f.slabs,
  slabOpeningIds: (f) => f.slabs,
  drainIds: (f) => f.slabs,
  roomIds: (f) => f.rooms,
  dimensionIds: (f) => f.dimensions,
  planLevelDimIds: (f) => f.dimensions,
  beamIds: (f) => f.beams !== false,
};

/** Výběr rámečkem: pro každý klíč výběru (stěny, otvory, desky, střechy, schodiště, kóty, 2D kresba…) seznam id. */
export type BoxSelection = Record<SelectionKey, Id[]>;

export function boxSelect(
  model: Model,
  view: View,
  r: Rect,
  crossing: boolean,
  filter: SelectionFilter = ALL_CATEGORIES,
): BoxSelection {
  const take = (pts: readonly Vec2[]) =>
    pts.length > 0 && (crossing ? polygonTouchesRect(pts, r) : pts.every((p) => inRect(p, r)));
  // Prvek z více obrysů (stěna přerušená otvorem, stupně schodiště): celý = všechny, protnutý = některý.
  const takeLoops = (loops: readonly (readonly Vec2[])[]) =>
    loops.length > 0 && (crossing ? loops.some(take) : loops.every(take));
  // Vadná stěna (bez typu ze souboru) by shodila celý výběr; bez ní jde vybrat ostatní (K6-2).
  const ctx = { model: usableModel(model), view, rect: r, crossing, take, takeLoops };
  const pick = (key: SelectionKey) => ((FILTERED[key]?.(filter) ?? true) ? BOX_PICKERS[key](ctx) : []);
  return Object.fromEntries(SELECTION_KEYS.map((key) => [key, pick(key)])) as BoxSelection;
}

/** Rámeček přes celý pohled. */
const EVERYWHERE: Rect = { x0: -1e12, y0: -1e12, x1: 1e12, y1: 1e12 };

/**
 * Značky řezů a pohledů, které Vybrat vše u domu s více podlažími vynechá: patří celému domu, otočení nebo posun
 * jednoho podlaží by je vzaly s sebou (návrhy 12-30, výběr z B2). U jednoho podlaží prázdné.
 */
export function marksLeftOut(model: Model, view: View): Id[] {
  if (Object.keys(model.storeys).length < 2) return [];
  return Object.keys(model.sections).filter((id) => isSelectable(model, view, id));
}

/**
 * Vše, co jde v pohledu vybrat (Ctrl+A) – rámeček přes celý pohled, takže platí stejná pravidla (revize 50-5), ale jen
 * prvky podlaží pohledu: schodiště z podlaží pod ním je v půdorysu vidět, Delete by ho ale smazal (návrhy 12-30 A19).
 */
export function selectAll(model: Model, view: View, filter: SelectionFilter = ALL_CATEGORIES): BoxSelection {
  const all = boxSelect(model, view, EVERYWHERE, false, filter);
  const elsewhere = (id: Id) => {
    const it = itemOf(model, id);
    const storey = it && itemStorey(model, it);
    return !!storey && storey !== view.storeyId;
  };
  const own = Object.fromEntries(
    SELECTION_KEYS.map((key) => [key, all[key].filter((id) => !elsewhere(id))]),
  ) as BoxSelection;
  const marks = new Set(marksLeftOut(model, view));
  return { ...own, sectionIds: own.sectionIds.filter((id) => !marks.has(id)) };
}
