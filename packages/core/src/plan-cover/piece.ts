// Kus nábytku pro zakrývání: z prvku modelu a jeho nakreslených čar sestaví pořadí, polohu vůči rovině řezu,
// grafiku a díly. Jediné místo, které zná rozdíl mezi skříní, předmětem a pracovní deskou.
import { cabinetFacts } from '../cabinet/draw-view.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFacts } from '../item/draw-view.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import { detailOf } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import type { AboveMode } from './draw-items.ts';
import { cabinetParts, itemParts, worktopParts } from './piece-parts.ts';
import { partsStamp, type PartsStamp } from './remember.ts';
import { recordsUnder, standingBottom } from './stands-on.ts';
import { boxOf, type CoverPart, type CoverPiece, type PlanOrder } from './types.ts';

export interface DrawnPiece extends CoverPiece {
  readonly order: PlanOrder | null;
  /** Volba stylu pro kus celý nad rovinou řezu; null = kus je níž nebo se kreslí jako ostatní. */
  readonly above: AboveMode | null;
  readonly g: GraphicsResult;
}

interface Source {
  readonly order: PlanOrder | null;
  readonly g: GraphicsResult;
  readonly parts: () => readonly CoverPart[];
}

function sourceOf(m: Model, view: View, id: Id): Source | null {
  const c = m.cabinets?.[id];
  if (c)
    return {
      order: c.planOrder ?? null,
      g: resolveGraphics(m.display, view, cabinetFacts(c, m)),
      parts: () => cabinetParts(m, c),
    };
  const it = m.items?.[id];
  if (it)
    return {
      order: it.planOrder ?? null,
      g: resolveGraphics(m.display, view, itemFacts(m, it)),
      parts: () => itemParts(m, it, detailOf(m.display, view)),
    };
  const w = m.worktops?.[id];
  if (!w) return null;
  return {
    order: w.planOrder ?? null,
    g: resolveGraphics(m.display, view, worktopFacts(w)),
    parts: () => worktopParts(m, w),
  };
}

const pointsOf = (p: Primitive) =>
  p.kind === 'line' ? p.points : p.kind === 'fill' ? p.polygon : p.kind === 'text' ? [p.at] : [];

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
  const s = sourceOf(m, view, id);
  if (!s) return null;
  const plane = (m.storeys[view.storeyId]?.elevation ?? 0) + view.cutPlane;
  const high = !focus && s.order !== 'top' && standingBottom(m, id) >= plane - 0.5;
  const above = high ? (s.g.itemState('furniture.above').options.mode as AboveMode) : null;
  let known: readonly CoverPart[] | null = null;
  return {
    id,
    order: s.order,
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
const samePrim = (a: Primitive, b: Primitive) =>
  a.kind === b.kind &&
  a.source.role === b.source.role &&
  (a.kind !== 'line' || (b.kind === 'line' && a.stroke.lineType === b.stroke.lineType)) &&
  sameList(pointsOf(a), pointsOf(b), samePoint);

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
