// Nástroj Kóta u desek (desky D4): hrana nebo roh obrysu desky / otvoru v desce pod kurzorem. Roh má
// přednost (jako koncový bod při přichytávání), pak nejbližší hrana. Jen prvky, které jde v pohledu vybrat.
// Také 2D kresba podlaží (hrany = úseky i oblouky, body = úchyty; připomínka uživatele 2026-12-01).
import { dist, nearestOnPath, type Path, type Vec2 } from '../geometry/index.ts';
import { footingDimEdges } from '../footing/dim-edges.ts';
import { foundation } from '../footing/foundation.ts';
import { visibleDrafts } from '../drafting/draw.ts';
import { draftDimEdges, draftDimPoints } from '../drafting/dim-points.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { selectableSlabOpenings } from '../slab-opening/pick.ts';
import { selectableSlabs } from '../slab/pick.ts';
import { beamDimEdge, beamDimPoints } from '../beam/dim-points.ts';
import { selectableBeams } from '../beam/pick.ts';
import type { View } from '../view/types.ts';
import { stairDimEdges } from '../stair/dim-edges.ts';
import { allStairs } from '../stair/geometry.ts';
import { categoryState, subjectState } from '../view/effective.ts';
import { isSelectable } from '../view/selectable.ts';
import { viewShows } from '../view/hidden.ts';
import type { OutlineRef } from './types.ts';
import { allCabinets } from '../cabinet/draw-view.ts';
import { boardDimEdge, boardDimPoints, CABINET_DIM_EDGES } from '../cabinet/dim-edges.ts';
import { cabinetFootprint } from '../cabinet/pick.ts';
import { itemDimEdges } from '../fixture/dim-edges.ts';
import { roofWindowDimEdges, roofWindowDimPoints } from '../roof-window/dim-edges.ts';
import { roofWindowFrame } from '../roof-window/frame.ts';
import { itemOutline } from '../item/frame.ts';

export interface OutlineHit {
  readonly ref: OutlineRef;
  /** Bod na hraně / roh (mm). */
  readonly point: Vec2;
  readonly distance: number;
}

interface Owner {
  readonly outline: OutlineRef['outline'];
  readonly id: string;
  /** Dílec skříně (outline cabinet). */
  readonly boardId?: string;
  readonly pts: readonly Vec2[];
  /** Hrany (index → úsečka); chybí = hrany obrysu bod i → i + 1. */
  readonly edges?: readonly ({ start: Vec2; end: Vec2 } | null)[];
  /** Hrany jako křivky (2D kresba – i oblouky). */
  readonly paths?: readonly Path[];
}

/** Schodiště podlaží pohledu (K5): jen hrany (zóna × 32 + hrana v zóně), řídké pole. */
function stairOwners(model: Model, view: View): Owner[] {
  const st = categoryState(model.display, view, 'stair');
  if (!st.visible || st.locked) return [];
  return allStairs(model)
    .filter((s) => s.storeyId === view.storeyId && s.variant.kind === 'main' && viewShows(model, view, s.id))
    .map((s) => {
      const edges: ({ start: Vec2; end: Vec2 } | null)[] = [];
      for (const e of stairDimEdges(model, s)) edges[e.edge] = { start: e.start, end: e.end };
      return { outline: 'stair' as const, id: s.id, pts: [], edges: Array.from(edges, (e) => e ?? null) };
    });
}

/** Bod leží v obdélníku obálky rozšířeném o toleranci. */
function near(pts: readonly Vec2[], p: Vec2, tol: number): boolean {
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  return (
    p.x >= Math.min(...xs) - tol &&
    p.x <= Math.max(...xs) + tol &&
    p.y >= Math.min(...ys) - tol &&
    p.y <= Math.max(...ys) + tol
  );
}

const PLAN_ORDER = { side: 0, front: 1, flat: 2 } as const;

/** Dílce skříní podlaží pohledu (vrstva Nábytek viditelná a nezamčená): obrys, rohy a dvě osy dílce. */
function cabinetOwners(model: Model, view: View, p: Vec2, tol: number): Owner[] {
  const st = subjectState(model.display, view, { kind: 'cabinet', category: 'furniture' });
  if (!st.visible || st.locked) return [];
  return (
    allCabinets(model)
      .filter(
        (c) => c.storeyId === view.storeyId && c.variant.kind === 'main' && viewShows(model, view, c.id),
      )
      // Výkon při pohybu myši: dílce jen u skříní, jejichž obálka je v toleranci od kurzoru.
      .filter((c) => near(cabinetFootprint(model, c), p, tol))
      .flatMap((c) =>
        // Při shodě (osa dna = osa příčky) vyhraje dílec svislý v půdorysu – ten se kótuje.
        [...c.boards]
          .sort((x, y) => PLAN_ORDER[x.orientation] - PLAN_ORDER[y.orientation])
          .map((b) => ({
            outline: 'cabinet' as const,
            id: c.id,
            boardId: b.id,
            pts: boardDimPoints(model, c.id, b.id) ?? [],
            edges: Array.from({ length: CABINET_DIM_EDGES }, (_, i) => boardDimEdge(model, c.id, b.id, i)),
          })),
      )
  );
}

/** Půdorys základů: jen boky, čela a osy pasů. */
const footingOwners = (model: Model, view: View): Owner[] =>
  foundation(model)
    .filter((s) => isSelectable(model, view, s.footing.id))
    .map((s) => ({
      outline: 'footing' as const,
      id: s.footing.id,
      pts: [],
      edges: footingDimEdges(model, s.footing.id),
    }));

/** Předměty podlaží pohledu (vrstva Nábytek viditelná a nezamčená): boky, čelo, záda a osa. */
function itemOwners(model: Model, view: View, p: Vec2, tol: number): Owner[] {
  const st = subjectState(model.display, view, { kind: 'item', category: 'furniture' });
  if (!st.visible || st.locked) return [];
  return Object.values(model.items ?? {})
    .filter(
      (it) => it.storeyId === view.storeyId && it.variant.kind === 'main' && viewShows(model, view, it.id),
    )
    .filter((it) => near(itemOutline(model, it), p, tol))
    .map((it) => ({ outline: 'item' as const, id: it.id, pts: [], edges: itemDimEdges(model, it.id) }));
}

/**
 * Otvor v desce svým obrysem; střešní okno rámem, který půdorys kreslí. Stavební otvor okna se nabídne až při
 * přiblížení, kdy je od rámu zřetelně oddělený – jinak by kóta z dálky chytila nenakreslenou čáru.
 */
function openingOwners(model: Model, o: SlabOpening, tol: number): Owner[] {
  const hole = { outline: 'slabOpening' as const, id: o.id, pts: o.outline };
  const pts = roofWindowDimPoints(model, o.id);
  if (!pts) return [hole];
  const frame = { outline: 'roofWindow' as const, id: o.id, pts, edges: roofWindowDimEdges(model, o.id) };
  return (roofWindowFrame(model, o)?.joint ?? 0) >= (tol * 2) / 3 ? [frame, hole] : [frame];
}

function owners(model: Model, view: View, p: Vec2, tol: number): Owner[] {
  if (view.kind === 'foundation') return footingOwners(model, view);
  return [
    ...stairOwners(model, view),
    ...selectableSlabOpenings(model, view).flatMap((o) => openingOwners(model, o, tol)),
    ...selectableSlabs(model, view).map((s) => ({ outline: 'slab' as const, id: s.id, pts: s.outline })),
    ...selectableBeams(model, view)
      .filter((b) => b.storeyId === view.storeyId)
      .map((b) => ({
        outline: 'beam' as const,
        id: b.id,
        pts: beamDimPoints(model, b),
        edges: [0, 1, 2, 3, 4].map((i) => beamDimEdge(model, b, i)),
      })),
    ...visibleDrafts(model, view, { kind: 'storey', storeyId: view.storeyId }).map((d) => ({
      outline: 'draft' as const,
      id: d.id,
      pts: draftDimPoints(d),
      paths: draftDimEdges(d),
    })),
    ...cabinetOwners(model, view, p, tol),
    ...itemOwners(model, view, p, tol),
  ];
}

const refOf = (o: Owner): OutlineRef => ({
  outline: o.outline,
  ownerId: o.id,
  ...(o.boardId !== undefined && { boardId: o.boardId }),
});

/** Nejbližší roh, jinak hrana v toleranci (mm); otvory se zkouší před deskami. */
export function pickOutlineRef(model: Model, view: View, p: Vec2, tol: number): OutlineHit | null {
  let corner: OutlineHit | null = null;
  let edge: OutlineHit | null = null;
  for (const o of owners(model, view, p, tol)) {
    o.pts.forEach((a, i) => {
      const d = dist(a, p);
      if (d <= tol && (!corner || d < corner.distance))
        corner = { ref: { ...refOf(o), vertex: i }, point: a, distance: d };
    });
    const segs: readonly (Path | null)[] =
      o.paths ??
      (o.edges ?? o.pts.map((a, i) => ({ start: a, end: o.pts[(i + 1) % o.pts.length] as Vec2 }))).map(
        (sg) => (sg ? { kind: 'line' as const, ...sg } : null),
      );
    segs.forEach((sg, i) => {
      if (!sg) return;
      const h = nearestOnPath(sg, p);
      if (h.distance <= tol && (!edge || h.distance < edge.distance))
        edge = { ref: { ...refOf(o), edge: i }, point: h.point, distance: h.distance };
    });
  }
  return corner ?? edge;
}
