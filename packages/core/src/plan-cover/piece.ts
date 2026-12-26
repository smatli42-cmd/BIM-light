// Kus nábytku pro zakrývání: z prvku modelu a jeho nakreslených čar sestaví pořadí, polohu vůči rovině řezu,
// grafiku a díly. Jediné místo, které zná rozdíl mezi skříní, předmětem, pracovní deskou a značkou 2D.
import { cabinetFacts } from '../cabinet/draw-view.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFacts } from '../item/draw-view.ts';
import { itemTypeOf } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import { annotationFacts } from '../section/facts.ts';
import { SYMBOL_PLAN_HEIGHT, type SymbolInstance } from '../symbol/types.ts';
import { detailOf } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import { partOf } from './areas.ts';
import type { AboveMode } from './draw-items.ts';
import { cabinetParts, itemParts, worktopParts } from './piece-parts.ts';
import { partsStamp, type PartsStamp } from './remember.ts';
import { recordsUnder, standingBottom } from './stands-on.ts';
import { symbolAreas } from './symbol-parts.ts';
import { boxOf, type CoverPiece, type PieceParts, type PlanOrder } from './types.ts';

/** Odkud pořadí je: volba u kusu, u typu předmětu, nebo výchozí podle výšky. */
export type OrderFrom = 'piece' | 'type' | 'default';

export interface DrawnPiece extends CoverPiece {
  readonly order: PlanOrder | null;
  readonly orderFrom: OrderFrom;
  /** Volba stylu pro kus celý nad rovinou řezu; null = kus je níž nebo se kreslí jako ostatní. */
  readonly above: AboveMode | null;
  readonly g: GraphicsResult;
  /** Značka 2D: nemá těleso ani polohu vůči rovině řezu a její texty se zakrývají s ní. */
  readonly symbol: boolean;
}

interface Source {
  readonly order: PlanOrder | null;
  readonly orderFrom: OrderFrom;
  readonly g: GraphicsResult;
  readonly parts: () => PieceParts;
}

/** Pořadí předmětu: volba kusu, jinak typu, jinak podle výšky. */
export function itemOrder(m: Model, it: Item): Pick<Source, 'order' | 'orderFrom'> {
  if (it.planOrder) return { order: it.planOrder === 'auto' ? null : it.planOrder, orderFrom: 'piece' };
  const order = itemTypeOf(m, it)?.planOrder ?? null;
  return { order, orderFrom: order ? 'type' : 'default' };
}

const ownOrder = (order: PlanOrder | undefined): Pick<Source, 'order' | 'orderFrom'> => ({
  order: order ?? null,
  orderFrom: order ? 'piece' : 'default',
});

/** Značka 2D se zakrývá stejnými položkami kresby jako nábytek. */
const symbolSource = (m: Model, view: View, s: SymbolInstance, prims: readonly Primitive[]): Source => ({
  ...{ order: s.planOrder === 'bottom' ? 'bottom' : null, orderFrom: 'piece' },
  g: resolveGraphics(m.display, view, {
    ...annotationFacts(s.id, 'furniture', { kind: 'cabinet', category: 'furniture' }, s.annotationLayerId),
  }),
  parts: () => {
    const zero = m.storeys[view.storeyId]?.elevation ?? 0;
    const height = s.planOrder === 'bottom' ? 0 : (s.planHeight ?? SYMBOL_PLAN_HEIGHT);
    const shapes = prims.map((p) => ({ points: areaPoints(p), closed: p.kind !== 'line' || p.closed }));
    const parts = symbolAreas(shapes).map((a) => partOf(a, { top: zero + height }));
    return { covers: parts, own: parts };
  },
});

function sourceOf(m: Model, view: View, id: Id, prims: readonly Primitive[]): Source | null {
  const c = m.cabinets?.[id];
  if (c)
    return {
      ...ownOrder(c.planOrder),
      g: resolveGraphics(m.display, view, cabinetFacts(c, m)),
      parts: () => cabinetParts(m, c),
    };
  const it = m.items?.[id];
  if (it)
    return {
      ...itemOrder(m, it),
      g: resolveGraphics(m.display, view, itemFacts(m, it)),
      parts: () => itemParts(m, it, detailOf(m.display, view)),
    };
  const s = m.symbols?.[id];
  if (s) return symbolSource(m, view, s, prims);
  const w = m.worktops?.[id];
  if (!w) return null;
  return {
    ...ownOrder(w.planOrder),
    g: resolveGraphics(m.display, view, worktopFacts(w)),
    parts: () => worktopParts(m, w),
  };
}

const areaPoints = (p: Primitive): readonly Vec2[] =>
  p.kind === 'line' ? p.points : p.kind === 'text' ? [] : p.polygon;
const pointsOf = (p: Primitive) => (p.kind === 'text' ? [p.at] : areaPoints(p));

const RANK = { top: 1, bottom: -1 } as const;
/** Kus vlastního výkresu atypu leží nad vším. */
const FOCUS = 2;

function buildPiece(
  m: Model,
  view: View,
  id: Id,
  prims: readonly Primitive[],
  focus: boolean,
): DrawnPiece | null {
  const s = sourceOf(m, view, id, prims);
  if (!s) return null;
  const plane = (m.storeys[view.storeyId]?.elevation ?? 0) + view.cutPlane;
  const symbol = !!m.symbols?.[id];
  const high = !focus && !symbol && s.order !== 'top' && standingBottom(m, id) >= plane - 0.5;
  const above = high ? (s.g.itemState('furniture.above').options.mode as AboveMode) : null;
  let known: PieceParts | null = null;
  return {
    id,
    order: s.order,
    orderFrom: s.orderFrom,
    symbol,
    above,
    g: s.g,
    box: boxOf(prims.flatMap(pointsOf)),
    rank: focus ? FOCUS : s.order ? RANK[s.order] : 0,
    dashed: above === 'dashed',
    glassCovers: s.order === 'top' || !!s.g.itemState('furniture.glass').options.covers,
    parts: () => (known ??= s.parts()),
  };
}

interface Known {
  readonly stamp: PartsStamp;
  readonly display: Model['display'];
  readonly focus: boolean;
  readonly from: readonly unknown[];
  readonly prims: readonly Primitive[];
  readonly piece: DrawnPiece | null;
}
const KNOWN = new WeakMap<View, Map<Id, Known>>();

const sameList = <T>(a: readonly T[], b: readonly T[], same: (x: T, y: T) => boolean) =>
  a.length === b.length && a.every((x, i) => same(x, b[i] as T));
const samePoint = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y;
/** Stejná hodnota vlastnosti čáry (pero, barva, text); u vnořené (čára, zdroj) po položkách. */
const sameValue = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  );
};
const PLACE = new Set(['points', 'polygon', 'at', 'curves', 'origin']);
const samePrim = (a: Primitive, b: Primitive) =>
  a.kind === b.kind &&
  sameList(pointsOf(a), pointsOf(b), samePoint) &&
  Object.keys(a).every((k) => PLACE.has(k) || sameValue(a[k as keyof Primitive], b[k as keyof Primitive]));

/**
 * Kus s čarami `prims`; null = prvek, který zakrývání nezná. Nezměněný kus je při dalším kreslení stejný objekt
 * i se svými čarami, takže se zakrytí okolních kusů při posunu jednoho z nich nepočítá znovu.
 */
export function pieceOf(m: Model, view: View, id: Id, prims: readonly Primitive[], focus: boolean) {
  let byId = KNOWN.get(view);
  if (!byId) KNOWN.set(view, (byId = new Map()));
  const stamp = partsStamp(m, m.cabinets?.[id] ? 'roof' : 'own');
  const [from, old] = [recordsUnder(m, id), byId.get(id)];
  const known =
    old?.stamp === stamp &&
    old.display === m.display &&
    old.focus === focus &&
    sameList(old.from, from, Object.is) &&
    sameList(old.prims, prims, samePrim);
  if (known) return old.piece;
  const piece = buildPiece(m, view, id, prims, focus);
  byId.set(id, { stamp, display: m.display, focus, from, prims, piece });
  return piece;
}
