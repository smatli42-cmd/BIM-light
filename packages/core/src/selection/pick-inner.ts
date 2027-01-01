// Místa pro kótu, která na výkrese nejsou obrysem: osa okna a dveří a hranice vrstev uvnitř stěny (Revit „Center“ a
// „Faces of core“). Nabídnou se jen tam, kde jsou na obrazovce zřetelně oddělená od lícu a hran otvoru – kdo kótuje
// líc nebo hranu z dálky, chytí je stejně jako dřív. Hranice vrstev jen v pohledu, který je kreslí.
import type { FaceRef } from '../dimension/types.ts';
import { dist, nearestOnPath, type Path, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { openingAxisPath } from '../opening/edges.ts';
import { openingLayerState } from '../opening/layer.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { isSelectable } from '../view/draw-view.ts';
import type { View } from '../view/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { layerBoundaries } from '../wall/layer-boundary.ts';
import { getWall } from '../wall/queries.ts';
import { selectableWallGeometry } from './pick.ts';

export interface InnerHit {
  readonly ref: FaceRef;
  readonly point: Vec2;
  readonly distance: number;
}

/** Nejmenší odstup hranice vrstvy od líce a od sousední hranice, v dílech tolerance (12 px → 8 px). */
export const INNER_GAP = 2 / 3;

const hitOf = (ref: FaceRef, path: Path, p: Vec2): InnerHit => {
  const h = nearestOnPath(path, p);
  return { ref, point: h.point, distance: h.distance };
};

function axes(model: Model, view: View, p: Vec2, tol: number): InnerHit[] {
  // Nejdřív vzdálenost (levná), teprve pak viditelnost a vrstvy – běží při každém pohybu myši.
  return Object.values(model.openings)
    .filter((o) => o.storeyId === view.storeyId && o.variant.kind === 'main' && o.width / 2 >= tol)
    .map((o) => ({
      o,
      hit: hitOf({ wallId: o.hostId, face: 'axis', openingId: o.id }, openingAxisPath(model, o), p),
    }))
    .filter(
      ({ o, hit }) =>
        hit.distance <= tol &&
        isSelectable(model, view, o.hostId) &&
        openingLayerState(model, view, o).visible &&
        resolveGraphics(model.display, view, openingFacts(model, o)).effect.visible,
    )
    .map(({ hit }) => hit);
}

function boundaries(model: Model, view: View, p: Vec2, tol: number): InnerHit[] {
  return selectableWallGeometry(model, view).flatMap((g) => {
    if (g.layers.length < 2 || nearestOnPath(g.path, p).distance > g.section.thickness * 2 + tol) return [];
    const wall = getWall(model, g.wallId);
    const look = resolveGraphics(model.display, view, elementFacts(model, wall));
    if (!look.item('wall.layers') && !look.item('wall.core')) return [];
    const lines = layerBoundaries(model, wall);
    const near = [g.faces.ref, ...lines, g.faces.opp].map((l) => nearestOnPath(l, p).point);
    const clear = (i: number) =>
      [i - 1, i + 1].every((k) => dist(near[i] as Vec2, near[k] as Vec2) >= tol * INNER_GAP);
    return lines.flatMap((l, i) =>
      clear(i + 1) ? [hitOf({ wallId: g.wallId, face: 'layer', boundary: i + 1 }, l, p)] : [],
    );
  });
}

/** Osy otvorů a hranice vrstev v toleranci od kurzoru, nejbližší první. */
export const pickInnerRefs = (model: Model, view: View, p: Vec2, tol: number): InnerHit[] =>
  [...axes(model, view, p, tol), ...boundaries(model, view, p, tol)]
    .filter((h) => h.distance <= tol)
    .sort((a, b) => a.distance - b.distance);
