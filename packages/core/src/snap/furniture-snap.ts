// Přichytávání k nábytku v půdorysu (průchod nábytkem 3): rohy, středy hran, hrany a střed skříní, předmětů
// a pracovních desek – i natočených a složených do sestavy. Jen kusy, které jsou v pohledu vidět. Stěny,
// desky a střechy mají ve stejném místě přednost; z rohů nábytku nevedou pomocné čáry (bylo by jich moc).
import { itemOutline } from '../item/frame.ts';
import { allItems } from '../item/draw-view.ts';
import { allCabinets } from '../cabinet/draw-view.ts';
import { cabinetFootprint } from '../cabinet/pick.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { allWorktops } from '../worktop/geometry.ts';
import { worktopOutlines } from '../worktop/pick.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { candidate } from './candidates.ts';
import { outlineCandidates, type SnapOutline } from './outline-snap.ts';
import type { SnapCandidate } from './types.ts';

/** Obrys kusu s obálkou: vzdálené kusy se při pohybu myši přeskočí jedním porovnáním. */
export interface SnapFurniture {
  readonly outline: SnapOutline;
  readonly center: Vec2;
  readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
}

/** O kolik mají ostatní prvky přednost ve stejném bodě (zlomek kroku priority). */
const BEHIND = 0.5;

function piece(ownerId: Id, points: readonly Vec2[], round = false): SnapFurniture[] {
  if (points.length < 3) return [];
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  // Střed úhlopříčky obdélníku; natočený kus má střed obálky ve stejném bodě.
  const center = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
  return [{ outline: { outline: 'furniture', ownerId, points: round ? [] : points }, center, box }];
}

/** Kusy nábytku podlaží viditelné v pohledu (bez `exclude`, např. právě tažených). */
export function furnitureSnap(m: Model, view: View, exclude?: ReadonlySet<Id>): SnapFurniture[] {
  const layer = (kind: 'cabinet' | 'item') =>
    subjectState(m.display, view, { kind, category: 'furniture' }).visible;
  const shown = (x: { id: Id; storeyId: Id; variant: { kind: string } }) =>
    x.storeyId === view.storeyId &&
    x.variant.kind === 'main' &&
    !exclude?.has(x.id) &&
    viewShows(m, view, x.id);
  const cabinets = layer('cabinet')
    ? [
        // Kulatý stůl nemá rohy, nabízí jen střed.
        ...allCabinets(m)
          .filter(shown)
          .flatMap((c) => piece(c.id, cabinetFootprint(m, c), c.table?.shape === 'round')),
        ...allWorktops(m)
          .filter(shown)
          .flatMap((w) => worktopOutlines(m, w).flatMap((r) => piece(w.id, r))),
      ]
    : [];
  const items = layer('item')
    ? // Spotřebič v přihrádce je v půdorysu schovaný ve skříňce.
      allItems(m)
        .filter((it) => shown(it) && it.mount?.kind !== 'slot')
        .flatMap((it) => piece(it.id, itemOutline(m, it)))
    : [];
  return [...cabinets, ...items];
}

/** Kusy v dosahu kurzoru. */
export const furnitureNear = (list: readonly SnapFurniture[], p: Vec2, tol: number): SnapFurniture[] =>
  list.filter(
    ({ box: b }) => p.x >= b.x0 - tol && p.x <= b.x1 + tol && p.y >= b.y0 - tol && p.y <= b.y1 + tol,
  );

/** Kandidáti z kusů v dosahu: roh, střed hrany, hrana (i kolmo), průsečík s jiným kusem nebo lícem, střed. */
export function furnitureCandidates(
  near: readonly SnapFurniture[],
  geoms: readonly WallGeometry[],
  raw: Vec2,
  tol: number,
  from: Vec2 | null,
): SnapCandidate[] {
  const edges = outlineCandidates(
    near.map((f) => f.outline),
    geoms,
    raw,
    tol,
    from,
  );
  const centers = near
    .filter((f) => dist(f.center, raw) <= tol)
    .map((f) => ({ ...candidate(f.center, 'midpoint'), label: 'střed kusu' }));
  return [...edges, ...centers].map(({ ownerId: _, ...c }) => ({
    ...c,
    label: c.label === 'roh' ? 'roh kusu' : c.label,
    priority: c.priority + BEHIND,
  }));
}
