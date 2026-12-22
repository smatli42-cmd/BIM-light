// Kresba pohledu: vše se počítá z modelu (základ 4). Styl mění jen vzhled (základ 26),
// měřítko jen tloušťky čar (základ 29) – ty ale určí až vykreslení přes tabulku per.
import { openingLayerState } from '../opening/layer.ts';
import { drawFloorParts } from '../covering/draw-floor-parts.ts';
import { findWall } from '../wall/queries.ts';
import { drawDimension } from '../dimension/draw.ts';
import { dimensionProblem } from '../dimension/measure.ts';
import { openingDimOptions } from '../dimension/opening-text.ts';
import type { Dimension } from '../dimension/types.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { wallCutRelation } from '../wall/cut.ts';
import { wallRoofSplit } from '../wall-roof/plan.ts';
import { visibleWalls } from './visible-walls.ts';
import { drawWalls as drawWallItems, type WallDrawItem } from '../wall/draw.ts';
import { drawProjected, drawRefLine, filterLayers, type Structure } from '../wall/draw-extras.ts';
import type { DrawLookup } from '../wall/draw-hatch.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import { annotationState, categoryDetailOf, detailOf, styleOfView } from './effective.ts';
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
import { drawCoping } from '../parapet/draw.ts';
import { drawRoofs } from '../roof/draw.ts';
import { drawBeams } from '../beam/draw.ts';
import { drawSlabOpenings } from '../slab-opening/draw-view.ts';
import { drawRooms } from '../room/draw-view.ts';
import { drawStairs } from '../stair/draw-view.ts';
import { drawRailings } from '../railing/draw-view.ts';
import { drawCabinets } from '../cabinet/draw-view.ts';
import { drawItems } from '../item/draw-view.ts';
import { drawWorktops } from '../worktop/draw-view.ts';
import { drawFloorFills } from '../covering/draw-floor-fill.ts';
import { drawTileJoints } from '../covering/draw-joints.ts';
import { drawSectionMarks } from '../section/mark.ts';
import { drawPlanLevels } from '../level-dim/plan.ts';
import { drawSymbols } from '../symbol/draw.ts';
import { drawDrafts } from '../drafting/draw.ts';
import { drawElectro } from '../electro/draw-view.ts';
import { viewDimensionSettings } from '../style/dimension-settings.ts';
import { styleDrawingFont, withDrawingFont } from '../style/drawing-font.ts';
import { drawableModel } from '../draw-guard/drawable.ts';
import { each, group, SkipLog } from '../draw-guard/skip-log.ts';
import type { ElementKind } from '../rules/kind-types.ts';
import { drawPlanSurfacePatterns } from './surface-patterns.ts';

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
    layer: { kind: 'dimension' },
    annotationLayerId: d.annotationLayerId,
  };
}

/**
 * Je kóta v pohledu vidět? Podle skupiny anotací (zámek platí i bez ohledu na to, základ 28) a skrytí
 * v pohledu (revize 34-2: kótu jde skrýt jako každý jiný druh).
 */
export const isDimensionVisible = (model: Model, view: View, d: Dimension): boolean =>
  d.storeyId === view.storeyId &&
  annotationState(model.display, view, { kind: 'dimension' }, d.annotationLayerId).visible &&
  viewShows(model, view, d.id);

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
  const detail = categoryDetailOf(model.display, view, 'wall') ?? detailOf(model.display, view);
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
      if (split.cut) items.push({ geom: filterLayers(split.cut, structure), g: g.effect });
      if (split.below) extra.push(...drawProjected(split.below, g, 'below'));
      if (split.over) extra.push(...drawProjected(split.over, g, 'above'));
    } else if (cut === 'cut') items.push({ geom: filterLayers(geom, structure), g: g.effect });
    else extra.push(...drawProjected(geom, g, cut));
    extra.push(...drawRefLine(geom, g), ...drawCoping(model, w, g));
  }
  return [...drawWallItems(items, detail, look, merge), ...extra];
}

/** Je hostitel nosná stěna? (Jen jádro nosných skryje otvory nenosných stěn, plán stěn Z7.) */
function hostBearing(model: Model, hostId: Id): boolean {
  const host = findWall(model, hostId);
  return !!host && wallProperties(model, host).loadBearing;
}

/** Otvory mimo rovinu řezu (čárkovaně, plán stěn Z4). */
function drawOpenings(model: Model, view: View, structure: Structure, log: SkipLog): Primitive[] {
  const hidden = visibleWalls(model, view).hidden;
  return Object.values(model.openings).flatMap(
    each(log, 'opening', (o) => {
      if (o.storeyId !== view.storeyId || o.variant.kind !== 'main' || hidden.has(o.hostId)) return [];
      if (structure === 'bearing-core' && !hostBearing(model, o.hostId)) return [];
      if (!openingLayerState(model, view, o).visible) return [];
      const g = resolveGraphics(model.display, view, openingFacts(model, o));
      if (!g.effect.visible) return [];
      const fill = o.fill ? drawFillInView(model, o, view, g) : [];
      return [...drawOpening(model, o, view.cutPlane, g), ...fill];
    }),
  );
}

/** Značky typu stěn podlaží (Z8): viditelnost podle skupiny anotací, stěna musí být vidět. */
function drawTags(model: Model, view: View, log: SkipLog): Primitive[] {
  const hidden = visibleWalls(model, view).hidden;
  return Object.values(model.wallTags).flatMap(
    each(log, 'tag', (t) => {
      if (t.storeyId !== view.storeyId || hidden.has(t.wallId)) return [];
      if (!annotationState(model.display, view, { kind: 'tag' }, t.annotationLayerId).visible) return [];
      const g = resolveGraphics(model.display, view, tagFacts(t)).effect;
      return drawWallTag(model, t, view.scale, model.display.paperSizes, g);
    }),
  );
}

/** Trvalé kóty podlaží; kóta s neplatným odkazem (revize 28-1) se přeskočí a zapíše. */
function drawDimensions(model: Model, view: View, log: SkipLog): Primitive[] {
  const dimOpts = openingDimOptions(model.display, view);
  const dimSet = viewDimensionSettings(model.display, view);
  return Object.values(model.dimensions).flatMap(
    each(log, 'dimension', (d) => {
      if (!isDimensionVisible(model, view, d)) return [];
      const why = dimensionProblem(model, d);
      if (why) {
        log.add('dimension', d.id, why);
        return [];
      }
      const g = resolveGraphics(model.display, view, dimensionFacts(d)).effect;
      return drawDimension(model, d, view.scale, dimSet, g, dimOpts);
    }),
  );
}

/** Volby zobrazení okna (ne data pohledu): průchozí materiál (výchozí zapnuto). */
export interface DrawOptions {
  readonly mergeMaterials?: boolean;
  /** Konstrukční zobrazení: celá skladba (výchozí), bez povrchů, jen jádro, jen jádro nosných. */
  readonly structure?: Structure;
}

/**
 * Kresba půdorysu. Vadný prvek kresbu nezruší (revize 34-1): přeskočí se a je v `skipped`; stěny, které nejde
 * nakreslit, se z výpočtu napojení vyřadí předem (draw-guard/drawable.ts).
 */
export function drawView(input: Model, viewId: Id, options: DrawOptions = {}): Drawing {
  const view = input.views[viewId];
  if (!view) throw new Error(`Pohled ${viewId} neexistuje`);
  const log = new SkipLog();
  const model = drawableModel(input, log);
  const structure = options.structure ?? 'all';
  const merge = options.mergeMaterials ?? true;
  const part = (kind: ElementKind, draw: () => Primitive[]) => group(log, kind, draw);
  const out = [
    ...part('slab', () => drawSlabs(model, view, log, structure)),
    ...part('slabOpening', () => drawSlabOpenings(model, view, log)),
    ...part('room', () => drawFloorFills(model, view, log)),
    ...part('room', () => drawRooms(model, view, log)),
    ...part('stair', () => drawStairs(model, view, log, drawLookup(model, view))),
    ...part('railing', () => drawRailings(model, view, log)),
    ...part('cabinet', () => drawCabinets(model, view, log)),
    ...part('item', () => drawItems(model, view, log)),
    ...part('worktop', () => drawWorktops(model, view, log)),
    ...part('room', () => drawTileJoints(model, view, log)),
    ...part('room', () => drawFloorParts(model, view, log)),
    ...part('slab', () => drawPlanSurfacePatterns(model, view, log)),
    ...part('wall', () => drawWalls(model, view, merge, structure)),
    // Záplaty rekonstrukce kryjí celou tloušťku stěny – jen při zobrazení celé skladby.
    ...part('opening', () =>
      structure === 'all' ? drawRenovationPatches(model, view, visibleWalls(model, view).shown, log) : [],
    ),
    ...part('opening', () => drawOpenings(model, view, structure, log)),
    ...part('roof', () => drawRoofs(model, view, log)),
    ...part('beam', () => drawBeams(model, view, drawLookup(model, view), log)),
    ...part('electro', () => drawElectro(model, view, log)),
    // Značky 2D pod anotacemi (maska značky nezakryje kóty ani popisy).
    ...part('symbol', () => drawSymbols(model, view, { kind: 'storey', storeyId: view.storeyId }, log)),
    ...part('dimension', () => drawDimensions(model, view, log)),
    ...part('tag', () => drawTags(model, view, log)),
    ...part('section', () => drawSectionMarks(model, view, log)),
    ...part('planLevelDim', () => drawPlanLevels(model, view, log)),
    ...part('draft', () => drawDrafts(model, view, { kind: 'storey', storeyId: view.storeyId }, log)),
  ];
  // Skrytí v pohledu a dočasné skrytí / izolace (Revit Skrýt v pohledu, HH / HI): jen kresba – napojení
  // a ořezy se počítaly z celého modelu.
  const filtered = view.temporary || view.hiddenElements?.length || hasExcluded(model);
  const primitives = filtered
    ? out.filter((p) => {
        // Anotace nesou id v `dimensionId` (kóty, výškové kóty), prvky v `elementId`.
        const id = p.source.elementId ?? p.source.dimensionId;
        return !id || viewShows(model, view, id);
      })
    : out;
  const font = styleDrawingFont(model.display.styles[view.styleId]);
  return { scale: view.scale, primitives: withDrawingFont(primitives, font), skipped: log.items };
}

export { isSelectable } from './selectable.ts';
