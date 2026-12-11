// Povrchové šrafy v pohledu a řezu za rovinou (navrh-povrchove-srafy 5, etapa P2): na líci stěny a rovině
// střechy natočených k divákovi se vzor materiálu krajní vrstvy spočítá v rovině plochy (surface-faces.ts)
// a přenese do výkresu. Kreslí se jen viditelná část plochy (bez řezaných a bližších prvků – stejně jako
// barva pohledové plochy); u střechy navíc jen horní líc roviny (silueta obsahuje i čelo a podhled).
import { clipRect, difference, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ItemKey } from '../style/items/catalog.ts';
import { patternSegments } from '../surface-pattern/lines.ts';
import { surfacePatternOf } from '../surface-pattern/material.ts';
import type { ProjItem } from './draw-fills.ts';
import type { SectionFrame } from './frame.ts';
import type { CutItem } from './items.ts';
import { ringsOf } from './pieces.ts';
import { roofViewFace, toFace, toView, wallViewFace, type ViewFace } from './surface-faces.ts';

/** Viditelná část pohledové plochy: bez řezaných a bližších prvků. */
function visibleShapes(
  p: ProjItem,
  items: readonly ProjItem[],
  cutRings: (readonly Vec2[])[],
): PlanePolygon[] {
  const nearer = items.filter((q) => q !== p && q.depth < p.depth).flatMap((q) => ringsOf(q.shapes));
  return difference(p.shapes, [...cutRings, ...nearer]);
}

/** Plocha prvku pohledu s položkou kresby, nebo null. */
function faceOf(model: Model, f: SectionFrame, p: ProjItem): { face: ViewFace; item: ItemKey } | null {
  const el = model.elements[p.elementId];
  if (el?.category === 'wall') {
    const found = wallViewFace(model, el, f);
    // Levý roh líce = levý okraj obrysu stěny v pohledu (u napojených rohů je líc delší než referenční čára).
    const x = Math.min(...p.shapes.flatMap((g) => g.outer.map((q) => q.x)));
    return found && { face: { ...found, o: { x, y: found.o.y } }, item: 'wall.surfacePattern' };
  }
  const face = el?.category === 'roof' && p.plane !== undefined ? roofViewFace(model, el, p.plane, f) : null;
  return face && { face, item: 'roof.surfacePattern' };
}

function itemPatterns(
  model: Model,
  f: SectionFrame,
  p: ProjItem,
  visible: () => PlanePolygon[],
  scale: number,
): Primitive[] {
  const found = faceOf(model, f, p);
  const pattern = found && surfacePatternOf(model, found.face.materialId, p.g.item(found.item), scale);
  if (!found || !pattern) return [];
  const { face } = found;
  const inFace = visible().map((g) => ({
    outer: g.outer.map((q) => toFace(face, q)),
    holes: g.holes.map((h) => h.map((q) => toFace(face, q))),
  }));
  const polys = face.region ? clipRect(inFace, face.region) : inFace;
  return patternSegments(polys, pattern.hatch, { origin: { x: 0, y: 0 }, angle: pattern.angle }).map(
    (s): Primitive => ({
      kind: 'line',
      points: [toView(face, s.a), toView(face, s.b)],
      closed: false,
      stroke: pattern.stroke,
      source: { elementId: p.elementId, role: 'povrchová šrafa' },
    }),
  );
}

/** Povrchové šrafy pohledových ploch řezu / pohledu (měřítko kvůli mezi hustoty). */
export function drawSurfacePatterns(
  model: Model,
  f: SectionFrame,
  items: readonly ProjItem[],
  cut: readonly CutItem[],
  scale: number,
): Primitive[] {
  const cutRings = cut.flatMap((c) => c.pieces.flatMap((p) => ringsOf(p.shapes)));
  return items.flatMap((p) => itemPatterns(model, f, p, () => visibleShapes(p, items, cutRings), scale));
}
