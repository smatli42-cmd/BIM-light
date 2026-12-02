// Kresba pohledu: vše se počítá z modelu (základ 4). Styl mění jen vzhled (základ 26),
// měřítko jen tloušťky čar (základ 29) – ty ale určí až vykreslení přes tabulku per.
import { findWall } from '../wall/queries.ts';
import { drawDimension } from '../dimension/draw.ts';
import { openingDimOptions } from '../dimension/opening-text.ts';
import type { Dimension } from '../dimension/types.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { wallCutRelation } from '../wall/cut.ts';
import { wallRoofSplit } from '../wall-roof/plan.ts';
import { visibleWalls } from './visible-walls.ts';
import { drawWalls as drawWallItems, type WallDrawItem } from '../wall/draw.ts';
import { drawProjected, drawRefLine, filterLayers, type Structure } from '../wall/draw-extras.ts';
import type { DrawLookup } from '../wall/draw-hatch.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import { categoryState, detailOf, layerState, styleOfView } from './effective.ts';
import { scaleHatch } from '../hatch/scale.ts';
import type { Hatch } from '../hatch/types.ts';
import type { View } from './types.ts';
import { viewShows } from './hidden.ts';
import { hasExcluded } from '../group/excluded.ts';
import { wallProperties } from '../wall-props/resolve.ts';
import { drawOpening, openingFacts } from '../opening/draw.ts';
import { drawFillInView } from '../window/plan-draw.ts';
import { drawRenovationPatches } from '../opening/renovation.ts';
import { drawWallTag, tagFacts } from '../tag/draw.ts';
import { drawSlabs } from '../slab/draw-view.ts';
import { drawRoofs } from '../roof/draw.ts';
import { drawBeams } from '../beam/draw.ts';
import { drawSlabOpenings } from '../slab-opening/draw-view.ts';
import { drawRooms } from '../room/draw-view.ts';
import { drawStairs } from '../stair/draw-view.ts';
import { drawRailings } from '../railing/draw-view.ts';
import { drawTileJoints } from '../covering/draw-joints.ts';
import { drawSectionMarks } from '../section/mark.ts';
import { drawPlanLevels } from '../level-dim/plan.ts';
import { drawDrafts } from '../drafting/draw.ts';
import { drawElectro } from '../electro/draw-view.ts';
import { viewDimensionSettings } from '../style/dimension-settings.ts';
import { styleDrawingFont, withDrawingFont } from '../style/drawing-font.ts';

/** Fakta o kótě pro funkci grafiky (anotace má kategorii „dimension“). */
export function dimensionFacts(d: Dimension): ElementFacts {
  return {
    id: d.id,
    category: 'dimension',
    discipline: '',
    status: '',
    variant: 'main',
    typeId: '',
    materialIds: [],
  };
}

/** Je kóta v pohledu vidět? Jen podle skupiny anotací; zámek platí i bez ohledu na to (základ 28). */
export const isDimensionVisible = (model: Model, view: View, d: Dimension): boolean =>
  d.storeyId === view.storeyId && layerState(model.display, view, d.annotationLayerId).visible;

/** Materiály a šrafy projektu pro kresbu (šrafy v měřítku šraf stylu). */
function drawLookup(model: Model, view: View): DrawLookup {
  const k = styleOfView(model.display, view).hatchScale ?? 1;
  const scaled = new Map<string, Hatch | undefined>();
  return {
    material: (id) => model.materials[id],
    hatch: (id) => {
      if (!scaled.has(id)) {
        const h = model.display.hatches[id];
        scaled.set(id, h && scaleHatch(h, k));
      }
      return scaled.get(id);
    },
  };
}

function drawWalls(model: Model, view: View, merge: boolean, structure: Structure): Primitive[] {
  const detail = detailOf(model.display, view);
  const vis = visibleWalls(model, view);
  const geoms = allWallGeometry(vis.model, view.storeyId, view.cutPlane);
  const items: WallDrawItem[] = [];
  const look = drawLookup(model, view);
  const extra: Primitive[] = [];
  for (const { wall: w, g } of vis.shown) {
    const geom = geoms.get(w.id);
    if (!geom) continue;
    if (structure === 'bearing-core' && !wallProperties(model, w).loadBearing) continue;
    // Plán stěn Z6: jen stěna, kterou protíná rovina řezu, se kreslí v řezu (výplň, šrafy, vrstvy).
    const cut = wallCutRelation(model, w, view.cutPlane);
    // Stěna pod střechou (střechy S3): proříznutá jen část, kde je vršek nad rovinou řezu.
    const level = (model.storeys[w.storeyId]?.elevation ?? 0) + view.cutPlane;
    const split = cut === 'cut' ? wallRoofSplit(model, w, geom, level) : null;
    if (split) {
      if (split.cut) items.push({ geom: filterLayers(split.cut, structure), g });
      if (split.below) extra.push(...drawProjected(split.below, g, 'below'));
      if (split.over) extra.push(...drawProjected(split.over, g, 'above'));
    } else if (cut === 'cut') items.push({ geom: filterLayers(geom, structure), g });
    else extra.push(...drawProjected(geom, g, cut));
    extra.push(...drawRefLine(geom, g));
  }
  return [...drawWallItems(items, detail, look, merge), ...extra];
}

/** Je hostitel nosná stěna? (Jen jádro nosných skryje otvory nenosných stěn, plán stěn Z7.) */
function hostBearing(model: Model, hostId: Id): boolean {
  const host = findWall(model, hostId);
  return !!host && wallProperties(model, host).loadBearing;
}

/** Otvory mimo rovinu řezu (čárkovaně, plán stěn Z4). */
function drawOpenings(model: Model, view: View, structure: Structure): Primitive[] {
  const out: Primitive[] = [];
  const hidden = visibleWalls(model, view).hidden;
  for (const o of Object.values(model.openings)) {
    if (o.storeyId !== view.storeyId || o.variant.kind !== 'main' || hidden.has(o.hostId)) continue;
    if (structure === 'bearing-core' && !hostBearing(model, o.hostId)) continue;
    if (!categoryState(model.display, view, 'opening').visible) continue;
    const g = resolveGraphics(model.display, view, openingFacts(o)).effect;
    if (!g.visible) continue;
    out.push(...drawOpening(model, o, view.cutPlane, g));
    if (o.fill) out.push(...drawFillInView(model, o, view, g));
  }
  return out;
}

/** Značky typu stěn podlaží (Z8): viditelnost podle skupiny anotací, stěna musí být vidět. */
function drawTags(model: Model, view: View): Primitive[] {
  const hidden = visibleWalls(model, view).hidden;
  return Object.values(model.wallTags).flatMap((t) => {
    if (t.storeyId !== view.storeyId || hidden.has(t.wallId)) return [];
    if (!layerState(model.display, view, t.annotationLayerId).visible) return [];
    const g = resolveGraphics(model.display, view, tagFacts(t)).effect;
    return drawWallTag(model, t, view.scale, model.display.paperSizes, g);
  });
}

/** Volby zobrazení okna (ne data pohledu): průchozí materiál (výchozí zapnuto). */
export interface DrawOptions {
  readonly mergeMaterials?: boolean;
  /** Konstrukční zobrazení: celá skladba (výchozí), bez povrchů, jen jádro, jen jádro nosných. */
  readonly structure?: Structure;
}

export function drawView(model: Model, viewId: Id, options: DrawOptions = {}): Drawing {
  const view = model.views[viewId];
  if (!view) throw new Error(`Pohled ${viewId} neexistuje`);
  const walls = drawWalls(model, view, options.mergeMaterials ?? true, options.structure ?? 'all');
  const structure = options.structure ?? 'all';
  // Záplaty rekonstrukce kryjí celou tloušťku stěny – jen při zobrazení celé skladby.
  const patches =
    structure === 'all' ? drawRenovationPatches(model, view, visibleWalls(model, view).shown) : [];
  const out = [
    ...drawSlabs(model, view),
    ...drawSlabOpenings(model, view),
    ...drawRooms(model, view),
    ...drawStairs(model, view),
    ...drawRailings(model, view),
    ...drawTileJoints(model, view),
    ...walls,
    ...patches,
    ...drawOpenings(model, view, structure),
    ...drawRoofs(model, view),
    ...drawBeams(model, view, drawLookup(model, view)),
    ...drawElectro(model, view),
  ];
  const dimOpts = openingDimOptions(model.display, view);
  const dimSet = viewDimensionSettings(model.display, view);
  for (const d of Object.values(model.dimensions)) {
    if (!isDimensionVisible(model, view, d)) continue;
    const g = resolveGraphics(model.display, view, dimensionFacts(d)).effect;
    out.push(...drawDimension(model, d, view.scale, dimSet, g, dimOpts));
  }
  out.push(...drawTags(model, view));
  out.push(...drawSectionMarks(model, view));
  out.push(
    ...drawPlanLevels(model, view),
    ...drawDrafts(model, view, { kind: 'storey', storeyId: view.storeyId }),
  );
  // Skrytí v pohledu a dočasné skrytí / izolace (Revit Skrýt v pohledu, HH / HI): jen kresba – napojení
  // a ořezy se počítaly z celého modelu.
  const filtered = view.temporary || view.hiddenElements?.length || hasExcluded(model);
  const primitives = filtered
    ? out.filter((p) => !p.source.elementId || viewShows(model, view, p.source.elementId))
    : out;
  const font = styleDrawingFont(model.display.styles[view.styleId]);
  return { scale: view.scale, primitives: withDrawingFont(primitives, font) };
}

/** Jde prvek nebo kóta v pohledu vybrat? Zamčená nebo skrytá vrstva = ne. */
export function isSelectable(model: Model, view: View, id: Id): boolean {
  if (!viewShows(model, view, id)) return false;
  const el = model.elements[id];
  if (el) {
    const s = categoryState(model.display, view, el.category);
    return rulesFor(el.category).selectable && el.storeyId === view.storeyId && s.visible && !s.locked;
  }
  const r = model.rooms[id];
  if (r) {
    const s = categoryState(model.display, view, 'room');
    return rulesFor('room').selectable && r.storeyId === view.storeyId && s.visible && !s.locked;
  }
  const o = model.openings[id] ?? model.slabOpenings[id];
  if (o) {
    const s = categoryState(model.display, view, 'opening');
    return rulesFor('opening').selectable && o.storeyId === view.storeyId && s.visible && !s.locked;
  }
  const d = model.dimensions[id];
  if (!d) return false;
  const s = layerState(model.display, view, d.annotationLayerId);
  return rulesFor('dimension').selectable && d.storeyId === view.storeyId && s.visible && !s.locked;
}
