// Povrchové šrafy v pohledu a řezu za rovinou (navrh-povrchove-srafy 5, P2; přepisy P5): na ploše prvku
// (líc stěny, rovina střechy – surface-pattern/faces.ts) natočené k divákovi se vzor platného materiálu
// (přetření, jinak krajní vrstva) spočítá v rovině plochy a přenese do výkresu. Kreslí se jen viditelná část
// (bez řezaných a bližších prvků – jako barva pohledové plochy) oříznutá obrysem plochy (bez otvorů,
// u střechy jen horní líc roviny – silueta obsahuje i čelo a podhled).
import { difference, intersectPolys, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Element, Model } from '../model/types.ts';
import { patternItem } from '../surface-pattern/element-3d.ts';
import { facePlace, type ElementFace } from '../surface-pattern/faces.ts';
import { patternSegments } from '../surface-pattern/lines.ts';
import { surfacePatternOf } from '../surface-pattern/material.ts';
import { drawnFaces, mayDrawPattern } from '../surface-pattern/ring-faces.ts';
import type { ProjItem } from './draw-fills.ts';
import type { SectionFrame } from './frame.ts';
import type { CutItem } from './items.ts';
import { coversAll } from './inner-rings.ts';
import { nearerRings } from './nearer.ts';
import { boxesMeet, boxOfRings, ringBox } from './ring-box.ts';
import { ringsOf } from './pieces.ts';
import { sectionViewFace, toFace, toView } from './surface-faces.ts';

/** Viditelná část pohledové plochy: bez řezaných a bližších prvků. */
export function visibleShapes(
  p: ProjItem,
  items: readonly ProjItem[],
  cutRings: (readonly Vec2[])[],
): PlanePolygon[] {
  // Obrys, který plochu obdélníkem nezasáhne, z ní nic neubere.
  const own = boxOfRings(p.shapes.map((s) => s.outer));
  const touching = (r: readonly Vec2[]) => boxesMeet(own, ringBox(r));
  const over = [...cutRings, ...nearerRings(p, items)].filter(touching);
  return coversAll(over, p.shapes) ? [] : difference(p.shapes, over);
}

interface Ctx {
  readonly model: Model;
  readonly f: SectionFrame;
  readonly scale: number;
  /** Plochy prvku (jednou na výkres – prvek má v pohledu víc kusů, střecha víc rovin). */
  readonly faces: (el: Element) => ElementFace[];
}

function itemPatterns(c: Ctx, p: ProjItem, visible: () => PlanePolygon[]): Primitive[] {
  const { model, f, scale } = c;
  const el = model.elements[p.elementId];
  const item = el && patternItem(el.category);
  if (!el || !item || !mayDrawPattern(model, el)) return [];
  const own = el.category === 'roof' ? `plane:${p.plane}` : null;
  return c.faces(el).flatMap((face) => {
    const view = (!own || face.key === own) && sectionViewFace(face, f);
    const pattern = view && surfacePatternOf(model, face.appearanceId, p.g.item(item), scale);
    if (!view || !pattern) return [];
    const inFace = visible().map((g) => ({
      outer: g.outer.map((q) => toFace(view, q)),
      holes: g.holes.map((h) => h.map((q) => toFace(view, q))),
    }));
    const polys = face.clipInView ? intersectPolys(inFace, face.region) : inFace;
    return patternSegments(polys, pattern.hatch, facePlace(face, pattern)).map((s): Primitive => ({
      kind: 'line',
      points: [toView(view, s.a), toView(view, s.b)],
      closed: false,
      stroke: pattern.stroke,
      source: { elementId: p.elementId, role: 'povrchová šrafa' },
    }));
  });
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
  const cache = new Map<string, ElementFace[]>();
  const faces = (el: Element) => cache.get(el.id) ?? cache.set(el.id, drawnFaces(model, el)).get(el.id) ?? [];
  const c: Ctx = { model, f, scale, faces };
  return items.flatMap((p) => {
    // Prvek má víc ploch (líce stěny), viditelnou část jednu.
    let seen: PlanePolygon[] | null = null;
    return itemPatterns(c, p, () => (seen ??= visibleShapes(p, items, cutRings)));
  });
}
