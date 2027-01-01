// Povrchová šrafa prvku ve 3D (navrh-povrchove-srafy 5, P4): jediný vypínač je vrstva Šrafy › Povrchové
// šrafy (pokyn uživatele 13. 12.: „Normální = vidím“; tlačítko lišty je její zkratka, Elektro ji má ve výchozí
// kombinaci skrytou). Položka druhu prvku dává jen čáru. Vodorovná plocha desky je ukotvená nejdelší hranou.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { DRAW_ITEMS, type ItemKey } from '../style/items/catalog.ts';
import { itemLine } from '../style/items/resolve.ts';
import { hatchShown } from '../view/hatch-layers.ts';
import type { View3d } from '../view-3d/types.ts';
import type { SurfacePattern } from './material.ts';
import { materialAppearance, surfacePatternOf } from './material.ts';
import type { Vec3 } from '../covering/frame.ts';
import { facePlace, facePoint, type ElementFace } from './faces.ts';
import type { PatternPlace } from './lines.ts';
import { drawnFaces } from './ring-faces.ts';
import { planeAxes, type Plane3, type PlaneStyle } from './mesh.ts';

/** Položka povrchové šrafy druhu prvku (wall / slab / roof.surfacePattern), nebo null. */
export const patternItem = (category: string): ItemKey | null =>
  (DRAW_ITEMS.find((d) => d.kind === category && d.key.endsWith('.surfacePattern'))?.key as ItemKey) ?? null;

/** Kreslí 3D pohled povrchové šrafy? Jen podle vrstvy Šrafy › Povrchové šrafy (Skrytá = ne). */
export const showsSurfacePatterns3d = (model: Model, view: View3d): boolean =>
  hatchShown(model.display, view, 'surface');

const sameNormal = (a: Vec3, b: Vec3) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 3e-3;
const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Ukotvení plochy prvku v souřadnicích roviny 3D (osy planeAxes; vodorovná rovina = x, y půdorysu). */
function placeIn(face: ElementFace, pattern: SurfacePattern, plane: Plane3): PatternPlace {
  const own = facePlace(face, pattern);
  const p = facePoint(face, own.origin);
  if (plane.n.z > 0.999) {
    const angle = (Math.atan2(face.eu.y, face.eu.x) * 180) / Math.PI;
    return { origin: { x: p.x, y: p.y }, angle: own.angle + angle };
  }
  const { eu, ev } = planeAxes(plane.n);
  return { origin: { x: dot3(p, eu), y: dot3(p, ev) }, angle: own.angle };
}

/**
 * Vzor rovin těles jednoho materiálu prvku ve 3D, nebo null (prvek ani jeho plochy vzor nemají). Rovina, která
 * je plochou prvku (líc stěny, horní líc desky, rovina střechy), bere přetření a ruční ukotvení; ostatní
 * (ostění, čela vrstev) vzor materiálu od levého dolního rohu.
 */
export function elementPatterns3d(
  model: Model,
  view: View3d,
  elementId: Id,
  materialId: Id | null,
): ((plane: Plane3) => PlaneStyle | null) | null {
  const el = model.elements[elementId];
  const key = el && showsSurfacePatterns3d(model, view) ? patternItem(el.category) : null;
  if (!el || !key) return null;
  const g = resolveGraphics(model.display, view, elementFacts(model, el));
  if (!g.effect.visible) return null;
  const state = g.itemState(key);
  const item = itemLine({ ...state, visible: true });
  // Ve 3D není měřítko papíru – mez hustoty hlídá MAX_PATTERN_SEGMENTS na plochu.
  const own = surfacePatternOf(model, materialAppearance(model, materialId), item, 1);
  const painted = Object.values(el.surfaces ?? {}).some((s) => s.appearanceId);
  if (!own && !painted) return null;
  const faces = drawnFaces(model, el).filter((f) => f.layerMaterialId === materialId);
  return (plane) => {
    const f = faces.find((x) => sameNormal(x.n, plane.n) && Math.abs(dot3(x.n, x.origin) - plane.d) < 1);
    if (!f) return own && { pattern: own };
    const pattern = surfacePatternOf(model, f.appearanceId, item, 1);
    if (!pattern) return null;
    const paint = f.painted && f.appearanceId ? { paint: f.appearanceId } : {};
    return { pattern, place: placeIn(f, pattern, plane), ...paint };
  };
}
