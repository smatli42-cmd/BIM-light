// Kresba pohledu: vše se počítá z modelu (základ 4). Styl mění jen vzhled (základ 26),
// měřítko jen tloušťky čar (základ 29) – ty ale určí až vykreslení přes tabulku per.
import { openingLayerState } from '../opening/layer.ts';
import { drawFloorParts } from '../covering/draw-floor-parts.ts';
import { drawDimension } from '../dimension/draw.ts';
import { dimensionProblem } from '../dimension/measure.ts';
import { openingDimOptions } from '../dimension/opening-text.ts';
import { isCeilingDimension, isFootingDimension, type Dimension } from '../dimension/types.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { wallCutRelation } from '../wall/cut.ts';
import { wallRoofSplit } from '../wall-roof/plan.ts';
import { visibleWalls } from './visible-walls.ts';
import { restylePlanLines } from '../reveal/restyle.ts';
import { modelForReveals, revealLooks } from '../reveal/style.ts';
import { drawWalls as drawWallItems, type WallDrawItem } from '../wall/draw.ts';
import { scopeOf, scopeShows } from '../layered/scope.ts';
import { drawProjected, drawRefLine, filterLayers } from '../wall/draw-extras.ts';
import { modelAtCut } from '../wall/band-model.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import { annotationState } from './effective.ts';
import { drawLookup } from './draw-lookup.ts';
import type { View } from './types.ts';
import { viewShows } from './hidden.ts';
import { hasExcluded } from '../group/excluded.ts';
import { drawOpening, openingFacts } from '../opening/draw.ts';
import { drawFillInView } from '../window/plan-draw.ts';
import { drawRenovationPatches } from '../opening/renovation.ts';
import { shownTagGraphics, wallLabelPrims } from '../tag/draw.ts';
import { wallLabel } from '../tag/label.ts';
import { drawSlabs } from '../slab/draw-view.ts';
import { drawCoping } from '../parapet/draw.ts';
import { drawRoofs } from '../roof/draw.ts';
import { drawBeams } from '../beam/draw.ts';
import { drawCeilings } from '../ceiling/draw-view.ts';
import { drawSlabOpenings } from '../slab-opening/draw-view.ts';
import { drawRooms } from '../room/draw-view.ts';
import { drawStairs } from '../stair/draw-view.ts';
import { drawRailings } from '../railing/draw-view.ts';
import { drawFurniture } from '../plan-cover/draw.ts';
import { drawFloorFills } from '../covering/draw-floor-fill.ts';
import { drawTileJoints } from '../covering/draw-joints.ts';
import { drawSectionMarks } from '../section/mark.ts';
import { drawPlanLevels } from '../level-dim/plan.ts';
import { drawSymbols } from '../symbol/draw.ts';
import { drawDrafts } from '../drafting/draw.ts';
import { drawElectro } from '../electro/draw-view.ts';
import { dimensionLookIn } from '../dimension/look.ts';
import { viewDrawingFont, withDrawingFont } from '../style/drawing-font.ts';
import { drawableModel } from '../draw-guard/drawable.ts';
import { each, group, SkipLog } from '../draw-guard/skip-log.ts';
import type { ElementKind } from '../rules/kind-types.ts';
import { drawSitePlan, type SiteScreen } from '../site-plan/draw.ts';
import { drawPlanTerrain } from '../terrain/drawing/plan.ts';
import { drawCeilingView, drawLintel, isPassage } from './draw-ceiling-view.ts';
import { drawFoundationPlan } from './draw-foundation.ts';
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
  // Kóty základů patří do půdorysu základů, ostatní do běžného (návrh základů 3.10).
  isFootingDimension(d) === (view.kind === 'foundation') &&
  // Kóty podhledu jen do pohledu na strop, ostatní kóty podlaží jsou i v něm.
  (view.kind === 'ceiling' || !isCeilingDimension(d)) &&
  annotationState(model.display, view, { kind: 'dimension' }, d.annotationLayerId).visible &&
  viewShows(model, view, d.id);

function drawWalls(model: Model, view: View): Primitive[] {
  const vis = visibleWalls(model, view);
  const looks = revealLooks(vis.model, view);
  const geoms = allWallGeometry(modelForReveals(vis.model, looks), view.storeyId, view.cutPlane);
  const items: WallDrawItem[] = [];
  const look = drawLookup(model, view);
  const extra: Primitive[] = [];
  for (const { wall: w, g } of vis.shown) {
    const geom = geoms.get(w.id);
    if (!geom) continue;
    if (!scopeShows(model, w, g)) continue;
    const scope = scopeOf(g, 'wall');
    // Plán stěn Z6: jen stěna, kterou protíná rovina řezu, se kreslí v řezu (výplň, šrafy, vrstvy).
    const cut = wallCutRelation(model, w, view.cutPlane);
    // Stěna pod střechou (střechy S3): proříznutá jen část, kde je vršek nad rovinou řezu.
    const level = (model.storeys[w.storeyId]?.elevation ?? 0) + view.cutPlane;
    const split = cut === 'cut' ? wallRoofSplit(model, w, geom, level) : null;
    if (split) {
      if (split.cut && scope) items.push({ geom: filterLayers(split.cut, scope), g });
      if (split.below) extra.push(...drawProjected(split.below, g, 'below'));
      if (split.over) extra.push(...drawProjected(split.over, g, 'above'));
    } else if (cut === 'cut') {
      if (scope) items.push({ geom: filterLayers(geom, scope), g });
    } else extra.push(...drawProjected(geom, g, cut));
    extra.push(...drawRefLine(geom, g), ...drawCoping(model, w, g));
  }
  const plane = (model.storeys[view.storeyId]?.elevation ?? 0) + view.cutPlane;
  return [...restylePlanLines(model, looks, geoms, plane, drawWallItems(items, look)), ...extra];
}

/** Otvory mimo rovinu řezu (čárkovaně, plán stěn Z4). */
function drawOpenings(model: Model, view: View, log: SkipLog): Primitive[] {
  const { hidden, shown } = visibleWalls(model, view);
  // Jen jádro nosných skryje i otvory nenosných stěn (plán stěn Z7).
  // Otvor i okno ve skladbě výškového pásu, který protíná rovina řezu (stejně jako stěna).
  const level = modelAtCut(model, view.cutPlane);
  const unscoped = new Set(shown.filter((x) => !scopeShows(model, x.wall, x.g)).map((x) => x.wall.id));
  return Object.values(model.openings).flatMap(
    each(log, 'opening', (o) => {
      if (o.storeyId !== view.storeyId || o.variant.kind !== 'main' || hidden.has(o.hostId)) return [];
      if (unscoped.has(o.hostId)) return [];
      if (!openingLayerState(model, view, o).visible) return [];
      const g = resolveGraphics(model.display, view, openingFacts(model, o));
      if (!g.effect.visible) return [];
      if (view.kind === 'ceiling' && isPassage(model, o)) return drawLintel(model, o, g);
      const fill = o.fill ? drawFillInView(level, o, view, g) : [];
      return [...drawOpening(level, o, view.cutPlane, g), ...fill];
    }),
  );
}

/** Značky typu stěn podlaží (Z8): viditelnost podle skupiny anotací, stěna musí být vidět. */
function drawTags(model: Model, view: View, log: SkipLog): Primitive[] {
  const hidden = visibleWalls(model, view).hidden;
  return Object.values(model.wallTags).flatMap(
    each(log, 'tag', (t) => {
      if (t.storeyId !== view.storeyId || hidden.has(t.wallId)) return [];
      const g = shownTagGraphics(model, view, t);
      const l = g && wallLabel(model, t, view.scale);
      return l ? wallLabelPrims(t.id, l, view.scale, g) : [];
    }),
  );
}

/** Trvalé kóty podlaží; kóta s neplatným odkazem (revize 28-1) se přeskočí a zapíše. */
function drawDimensions(model: Model, view: View, log: SkipLog): Primitive[] {
  const dimOpts = openingDimOptions(model.display, view);
  return Object.values(model.dimensions).flatMap(
    each(log, 'dimension', (d) => {
      if (!isDimensionVisible(model, view, d)) return [];
      const why = dimensionProblem(model, d);
      if (why) {
        log.add('dimension', d.id, why);
        return [];
      }
      const look = dimensionLookIn(model.display, view, dimensionFacts(d));
      return drawDimension(model, d, view.scale, look, dimOpts);
    }),
  );
}

/**
 * Skrytí v pohledu a dočasné skrytí / izolace (Revit Skrýt v pohledu, HH / HI): jen kresba – napojení a ořezy
 * se počítaly z celého modelu. Viditelnost se zjišťuje jednou na prvek, ne na každé primitivum.
 */
function withoutHidden(model: Model, view: View, all: Primitive[]): Primitive[] {
  if (!view.temporary && !view.hiddenElements?.length && !hasExcluded(model)) return all;
  const shows = new Map<Id, boolean>();
  return all.filter((p) => {
    // Anotace nesou id v `dimensionId` (kóty, výškové kóty), prvky v `elementId`.
    const id = p.source.elementId ?? p.source.dimensionId;
    if (!id) return true;
    const known = shows.get(id);
    if (known !== undefined) return known;
    const show = viewShows(model, view, id);
    shows.set(id, show);
    return show;
  });
}

/**
 * Kresba půdorysu. Vadný prvek kresbu nezruší (revize 34-1): přeskočí se a je v `skipped`; stěny, které nejde
 * nakreslit, se z výpočtu napojení vyřadí předem (draw-guard/drawable.ts). `screen` = situace pro obrazovku.
 */
export function drawView(input: Model, viewId: Id, screen?: SiteScreen): Drawing {
  const view = input.views[viewId];
  if (!view) throw new Error(`Pohled ${viewId} neexistuje`);
  const log = new SkipLog();
  const model = drawableModel(input, log);
  const part = (kind: ElementKind, draw: () => Primitive[]) => group(log, kind, draw);
  const finish = (out: Primitive[]): Drawing => {
    const font = viewDrawingFont(model.display, view);
    const primitives = withDrawingFont(withoutHidden(model, view, out), font);
    return { scale: view.scale, primitives, skipped: log.items };
  };
  if (view.kind === 'site') return finish(drawSitePlan(model, view, log, screen));
  if (view.kind === 'ceiling')
    return finish(drawCeilingView(model, view, log, { drawWalls, drawOpenings, drawDimensions }));
  if (view.kind === 'foundation')
    return finish(drawFoundationPlan(model, view, log, () => drawDimensions(model, view, log)));
  // Popis střešního okna leží u okapu přes zeď – kreslí se s popisky nad stěnami (fronta-nalezu-2 DP-14).
  const holes = part('slabOpening', () => drawSlabOpenings(model, view, log));
  return finish([
    // Terén pod vším ostatním (navrh-teren T1b); bez terénu nic.
    ...part('slab', () => drawPlanTerrain(model, view)),
    ...part('slab', () => drawSlabs(model, view, log)),
    ...holes.filter((p) => p.kind !== 'text'),
    ...part('room', () => drawFloorFills(model, view, log)),
    ...part('room', () => drawRooms(model, view, log)),
    ...part('stair', () => drawStairs(model, view, log, drawLookup(model, view))),
    ...part('railing', () => drawRailings(model, view, log)),
    ...drawFurniture(model, view, log),
    ...part('room', () => drawTileJoints(model, view, log)),
    ...part('room', () => drawFloorParts(model, view, log)),
    ...part('slab', () => drawPlanSurfacePatterns(model, view, log)),
    ...part('wall', () => drawWalls(model, view)),
    // Záplaty rekonstrukce kryjí celou tloušťku stěny – jen při zobrazení celé skladby.
    ...part('opening', () =>
      drawRenovationPatches(
        model,
        view,
        visibleWalls(model, view).shown.filter((x) => scopeOf(x.g, 'wall') === 'all'),
        log,
      ),
    ),
    ...part('opening', () => drawOpenings(model, view, log)),
    ...part('ceiling', () => drawCeilings(model, view, log)),
    ...part('roof', () => drawRoofs(model, view, log)),
    ...part('beam', () => drawBeams(model, view, drawLookup(model, view), log)),
    ...part('electro', () => drawElectro(model, view, log)),
    // Značky 2D pod anotacemi (maska značky nezakryje kóty ani popisy).
    // Značka s pořadím podle výšky nebo vespod se kreslí s nábytkem (drawFurniture).
    ...part('symbol', () =>
      drawSymbols(model, view, { kind: 'storey', storeyId: view.storeyId }, log, (s) => !s.planOrder),
    ),
    ...part('dimension', () => drawDimensions(model, view, log)),
    ...holes.filter((p) => p.kind === 'text'),
    ...part('tag', () => drawTags(model, view, log)),
    ...part('section', () => drawSectionMarks(model, view, log)),
    ...part('planLevelDim', () => drawPlanLevels(model, view, log)),
    ...part('draft', () => drawDrafts(model, view, { kind: 'storey', storeyId: view.storeyId }, log)),
  ]);
}

export { isSelectable } from './selectable.ts';
