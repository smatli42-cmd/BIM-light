// Nástroj Kóta u desek (desky D4): hrana nebo roh obrysu desky / otvoru v desce pod kurzorem. Roh má
// přednost (jako koncový bod při přichytávání), pak nejbližší hrana. Jen prvky, které jde v pohledu vybrat.
// Také 2D kresba podlaží (hrany = úseky i oblouky, body = úchyty; připomínka uživatele 2026-12-01).
import { dist, nearestOnPath, type Path, type Vec2 } from '../geometry/index.ts';
import { visibleDrafts } from '../drafting/draw.ts';
import { draftDimEdges, draftDimPoints } from '../drafting/dim-points.ts';
import type { Model } from '../model/types.ts';
import { selectableSlabOpenings } from '../slab-opening/pick.ts';
import { selectableSlabs } from '../slab/pick.ts';
import { beamDimEdge, beamDimPoints } from '../beam/dim-points.ts';
import { selectableBeams } from '../beam/pick.ts';
import type { View } from '../view/types.ts';
import { stairDimEdges } from '../stair/dim-edges.ts';
import { allStairs } from '../stair/geometry.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { OutlineRef } from './types.ts';

export interface OutlineHit {
  readonly ref: OutlineRef;
  /** Bod na hraně / roh (mm). */
  readonly point: Vec2;
  readonly distance: number;
}

interface Owner {
  readonly outline: OutlineRef['outline'];
  readonly id: string;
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

function owners(model: Model, view: View): Owner[] {
  return [
    ...stairOwners(model, view),
    ...selectableSlabOpenings(model, view).map((o) => ({
      outline: 'slabOpening' as const,
      id: o.id,
      pts: o.outline,
    })),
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
  ];
}

/** Nejbližší roh, jinak hrana v toleranci (mm); otvory se zkouší před deskami. */
export function pickOutlineRef(model: Model, view: View, p: Vec2, tol: number): OutlineHit | null {
  let corner: OutlineHit | null = null;
  let edge: OutlineHit | null = null;
  for (const o of owners(model, view)) {
    o.pts.forEach((a, i) => {
      const d = dist(a, p);
      if (d <= tol && (!corner || d < corner.distance))
        corner = { ref: { outline: o.outline, ownerId: o.id, vertex: i }, point: a, distance: d };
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
        edge = { ref: { outline: o.outline, ownerId: o.id, edge: i }, point: h.point, distance: h.distance };
    });
  }
  return corner ?? edge;
}
