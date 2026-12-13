// Povrchová šrafa prvku ve 3D (navrh-povrchove-srafy 5, P4): položka „Povrchová šrafa“ druhu prvku ze stylu
// 3D pohledu (Studie a Projekt ano, Elektro ne); volba pohledu `surfacePatterns` false ji vypne, true zapne
// i přes skrytou položku (jako spárořez ve 3D). Vodorovná plocha desky je ukotvená nejdelší hranou obrysu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { DRAW_ITEMS, type ItemKey } from '../style/items/catalog.ts';
import { itemLine } from '../style/items/resolve.ts';
import { styleOfView } from '../view/effective.ts';
import { hatchLayerMode } from '../view/hatch-layers.ts';
import type { View3d } from '../view-3d/types.ts';
import type { SurfacePattern } from './material.ts';
import { materialAppearance, surfacePatternOf } from './material.ts';
import type { Vec3 } from '../covering/frame.ts';
import { elementFaces, facePlace, facePoint, type ElementFace } from './faces.ts';
import type { PatternPlace } from './lines.ts';
import { planeAxes, type Plane3, type PlaneStyle } from './mesh.ts';

/** Položka povrchové šrafy druhu prvku (wall / slab / roof.surfacePattern), nebo null. */
export const patternItem = (category: string): ItemKey | null =>
  (DRAW_ITEMS.find((d) => d.kind === category && d.key.endsWith('.surfacePattern'))?.key as ItemKey) ?? null;

const PATTERN_ITEMS = DRAW_ITEMS.filter((d) => d.key.endsWith('.surfacePattern')).map((d) => d.key);

/** Šrafy › Povrchové šrafy skrytá platí i ve 3D (pokyn uživatele 13. 12.) – přebije i tlačítko lišty. */
const layerHides = (model: Model, view: View3d) =>
  hatchLayerMode(model.display, view, 'surface')?.mode === 'hidden';

/**
 * Kreslí 3D pohled povrchové šrafy? Volba pohledu, jinak styl (některá položka „Povrchová šrafa“ je ve stylu
 * vidět – Elektro je má vypnuté). U jednotlivého prvku rozhodne ještě jeho položka (`elementPattern3d`).
 */
export const showsSurfacePatterns3d = (model: Model, view: View3d): boolean =>
  !layerHides(model, view) &&
  (view.surfacePatterns ??
    PATTERN_ITEMS.some((k) => styleOfView(model.display, view).items?.[k]?.visible !== false));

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
  const key =
    el && view.surfacePatterns !== false && !layerHides(model, view) ? patternItem(el.category) : null;
  if (!el || !key) return null;
  const g = resolveGraphics(model.display, view, elementFacts(model, el));
  if (!g.effect.visible) return null;
  const state = g.itemState(key);
  const item = itemLine(view.surfacePatterns ? { ...state, visible: true } : state);
  // Ve 3D není měřítko papíru – mez hustoty hlídá MAX_PATTERN_SEGMENTS na plochu.
  const own = surfacePatternOf(model, materialAppearance(model, materialId), item, 1);
  const painted = Object.values(el.surfaces ?? {}).some((s) => s.appearanceId);
  if (!own && !painted) return null;
  const faces = elementFaces(model, el).filter((f) => f.layerMaterialId === materialId);
  return (plane) => {
    const f = faces.find((x) => sameNormal(x.n, plane.n) && Math.abs(dot3(x.n, x.origin) - plane.d) < 1);
    if (!f) return own && { pattern: own };
    const pattern = surfacePatternOf(model, f.appearanceId, item, 1);
    return pattern && { pattern, place: placeIn(f, pattern, plane) };
  };
}
