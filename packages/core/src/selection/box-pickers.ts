// „Obrys pro výběr“ každého druhu, který jde v půdorysu vybrat rámečkem (revize 07-4): registr podle klíče
// výběru – nový klíč v `SELECTION_KEYS` bez řádku zde neprojde překladem. Co jde vybrat (podlaží pohledu,
// vrstva viditelná a nezamčená, neskryté v pohledu), říká `isSelectable` nad registrem druhů.
import { beamBoxOutlines } from '../beam-box/pick.ts';
import { footingOutlines } from '../footing/pick.ts';
import { ceilingEdgeLines } from '../ceiling/pick.ts';
import { itemOutline } from '../item/frame.ts';
import { cabinetFootprint } from '../cabinet/pick.ts';
import { worktopOutlines } from '../worktop/pick.ts';
import { beamOutline, selectableBeams } from '../beam/pick.ts';
import { layoutDimension } from '../dimension/layout.ts';
import { draftsInRect } from '../drafting/pick.ts';
import { electroFrame, symbolFrame } from '../electro/place.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { planLevelPoint } from '../level-dim/plan.ts';
import type { Model } from '../model/types.ts';
import { openingOutline } from '../opening/draw.ts';
import { railingGeometry } from '../railing/geometry.ts';
import { roofGeometry } from '../roof/planes.ts';
import { selectableRoomStamps } from '../room/pick.ts';
import type { ElementKind } from '../rules/cross-rules.ts';
import { itemsOfKind, type KindRecords } from '../rules/items.ts';
import { selectableSlabOpenings } from '../slab-opening/pick.ts';
import { selectableSlabs } from '../slab/pick.ts';
import { stairPlanLoops } from '../stair/pick.ts';
import { symbolBounds } from '../symbol/draw.ts';
import { viewScale } from '../drafting/text.ts';
import { dimensionLookIn } from '../dimension/look.ts';
import type { SelectionKey } from '../transform/types.ts';
import { dimensionFacts, isDimensionVisible, shownDimensions } from '../view/dimension-visible.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';
import { selectableWallGeometry } from './pick.ts';
import type { Rect } from './rect.ts';

export interface BoxContext {
  readonly model: Model;
  readonly view: View;
  readonly rect: Rect;
  /** Zprava doleva: stačí dotyk; jinak musí být prvek v rámečku celý. */
  readonly crossing: boolean;
  /** Vybere rámeček tento obrys (nebo lomenou čáru, bod)? */
  take(points: readonly Vec2[]): boolean;
  /** Prvek z více obrysů: celý = všechny uvnitř, protnutý = některý. */
  takeLoops(loops: readonly (readonly Vec2[])[]): boolean;
}

/** Id prvků jednoho druhu, které rámeček vybere. */
export type BoxPicker = (c: BoxContext) => Id[];

/** Body kóty (čára, odkazové čáry, místo čísla) pro výběr rámečkem. */
export function dimensionPoints(model: Model, view: View, id: Id): Vec2[] {
  const d = model.dimensions[id];
  const lay =
    d &&
    layoutDimension(
      model,
      d,
      view.scale,
      dimensionLookIn(model.display, view, dimensionFacts(d)).set,
      shownDimensions(model, view),
    );
  if (!lay) return [];
  return [...lay.line, ...lay.extensions.flat(), lay.textAt];
}

/** Úseky lomené čáry jako samostatné „obrysy“ (čára se nesmí uzavřít do mnohoúhelníku). */
const segments = (pts: readonly Vec2[]): Vec2[][] => pts.slice(1).map((q, i) => [pts[i] as Vec2, q]);

/** Prvky druhu, které jdou v pohledu vybrat (hlavní model), a jejich obrysy z `loops`. */
function pickKind<K extends ElementKind>(
  c: BoxContext,
  kind: K,
  loops: (rec: KindRecords[K]) => readonly (readonly Vec2[])[],
): Id[] {
  return itemsOfKind(c.model, kind)
    .filter((it) => {
      const v = (it.record as { variant?: { kind: string } }).variant;
      return (!v || v.kind === 'main') && isSelectable(c.model, c.view, it.id);
    })
    .filter((it) => c.takeLoops(loops(it.record)))
    .map((it) => it.id);
}

export const BOX_PICKERS: Readonly<Record<SelectionKey, BoxPicker>> = {
  // Stěna přerušená otvorem má víc smyček obrysu (Z4).
  wallIds: (c) =>
    selectableWallGeometry(c.model, c.view)
      .filter((g) => c.takeLoops(g.outlines))
      .map((g) => g.wallId),
  openingIds: (c) =>
    Object.values(c.model.openings)
      .filter((o) => isSelectable(c.model, c.view, o.id) && c.take(openingOutline(c.model, o)))
      .map((o) => o.id),
  slabIds: (c) =>
    selectableSlabs(c.model, c.view)
      .filter((sl) => c.take(sl.outline))
      .map((sl) => sl.id),
  roofIds: (c) => pickKind(c, 'roof', (r) => roofGeometry(c.model, r).planes.map((p) => p.polygon)),
  beamIds: (c) =>
    selectableBeams(c.model, c.view)
      .filter((b) => c.take(beamOutline(c.model, b)))
      .map((b) => b.id),
  // Schodiště: nášlapy a podesty (stejné plochy jako klik – stair/pick.ts).
  stairIds: (c) => pickKind(c, 'stair', (s) => stairPlanLoops(c.model, s)),
  // Zábradlí: osa madla po úsecích.
  railingIds: (c) =>
    pickKind(c, 'railing', (r) => {
      const g = railingGeometry(c.model, r);
      return typeof g === 'string' ? [] : segments(g.parts.rail);
    }),
  // Skříň: obrys (obálka dílců).
  cabinetIds: (c) => pickKind(c, 'cabinet', (k) => [cabinetFootprint(c.model, k)]),
  itemIds: (c) => pickKind(c, 'item', (it) => [itemOutline(c.model, it)]),
  worktopIds: (c) => pickKind(c, 'worktop', (w) => worktopOutlines(c.model, w)),
  // Základ: jen v půdorysu základů (isSelectable).
  footingIds: (c) => pickKind(c, 'footing', (f) => footingOutlines(c.model, f.id)),
  beamBoxIds: (c) => pickKind(c, 'beamBox', (b) => beamBoxOutlines(c.model, b.id)),
  // Podhled: volné okraje kreslené v půdorysu (podhled přes celou místnost v něm čáru nemá).
  ceilingIds: (c) => pickKind(c, 'ceiling', (x) => ceilingEdgeLines(c.model, x.id)),
  slabOpeningIds: (c) =>
    selectableSlabOpenings(c.model, c.view)
      .filter((o) => c.take(o.outline))
      .map((o) => o.id),
  roomIds: (c) =>
    selectableRoomStamps(c.model, c.view)
      .filter((r) => c.take(r.outline))
      .map((r) => r.id),
  // Elektro prvek: střed značky v půdorysu.
  electroIds: (c) =>
    pickKind(c, 'electro', (el) => {
      const f = electroFrame(c.model, el);
      return f ? [[symbolFrame(f, el, c.view.scale).origin]] : [];
    }),
  // Vpusť ploché střechy: osa.
  drainIds: (c) => pickKind(c, 'drain', (d) => [[d.point]]),
  dimensionIds: (c) =>
    Object.values(c.model.dimensions)
      .filter((d) => isDimensionVisible(c.model, c.view, d) && isSelectable(c.model, c.view, d.id))
      .filter((d) => c.take(dimensionPoints(c.model, c.view, d.id)))
      .map((d) => d.id),
  // Výšková kóta půdorysu: kótovaný bod a místo textu.
  planLevelDimIds: (c) =>
    pickKind(c, 'planLevelDim', (d) => {
      const p = planLevelPoint(c.model, d);
      return [[p, { x: d.textAt.x + p.x - d.point.x, y: d.textAt.y + p.y - d.point.y }]];
    }),
  // Značka řezu: čára řezu po úsecích (zalomený řez).
  sectionIds: (c) => pickKind(c, 'section', (s) => segments(s.points)),
  draftIds: (c) =>
    draftsInRect(c.model, c.view, { kind: 'storey', storeyId: c.view.storeyId }, c.rect, c.crossing).filter(
      (id) => isSelectable(c.model, c.view, id),
    ),
  // Značka 2D: obálka kresby kusu, jen značky půdorysu tohoto podlaží.
  symbolIds: (c) =>
    pickKind(c, 'symbol', (s) => {
      const b =
        s.owner.kind === 'storey' &&
        s.owner.storeyId === c.view.storeyId &&
        symbolBounds(c.model, s, viewScale(c.view));
      return b ? [[b.min, { x: b.max.x, y: b.min.y }, b.max, { x: b.min.x, y: b.max.y }]] : [[]];
    }),
};
