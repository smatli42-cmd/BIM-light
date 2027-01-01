// Kresba řezu a pohledu z modelu (rozhodnutí 19, základy 4, 5, 11, 29): seznam primitiv v mm výkresu (u, z).
// Řez: konstrukce proříznuté rovinou po vrstvách (výplň a šrafa materiálu, obrys perem řezu, hranice vrstev),
// za rovinou do hloubky pohledu pohledové hrany perem pohledu se zakrytím. Pohled (fasáda): jen pohledové hrany.
// Čáry a šrafu stěn, desek, střech a trámů dávají položky kresby (layered/look.ts, tovární hodnoty podle
// podrobnosti), stejně schodiště a zábradlí (stair/solid-items.ts); nábytek efekt a obrys položkou (stairs.ts).
// Úrovně podlaží a výškové kóty. Barvy, pera, šrafy jen z funkce grafiky a materiálů.
import { restyleSectionLines } from '../reveal/restyle.ts';
import { revealLooks } from '../reveal/style.ts';
import type { Drawing, Primitive, SkippedItem, Stroke } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { Detail, ResolvedEffect } from '../style/types.ts';
import { stripBody } from './cut-bands.ts';
import { drawLookup } from '../view/draw-lookup.ts';
import { detailOf } from '../view/effective.ts';
import { annotationFacts } from './facts.ts';
import { CUT_WELD } from '../junction/edges.ts';
import { drawCutLines, type CutLineItem, type CutLinePiece } from '../wall/cut-lines.ts';
import type { CutLook } from '../layered/look.ts';
import { materialHatch, type DrawLookup } from '../wall/draw-hatch.ts';
import { effectiveFrame, type SectionFrame } from './frame.ts';
import { coveredItems, coveringWalls } from './covered.ts';
import { drawMarks, type ProjItem } from './draw-fills.ts';
import { drawFillCuts, fillCutOccluders, type FillCutItem } from './fill-cut.ts';
import { drawShadingCuts, shadingOccluders } from './shading-cut.ts';
import { sectionMemo } from './drawn-model.ts';
import { sectionItems, type CutItem } from './items.ts';
import { drawDrainAxes, visibleAxes } from '../item/drain-axis.ts';
import { drawableModel } from '../draw-guard/drawable.ts';
import { group, SkipLog } from '../draw-guard/skip-log.ts';
import { drawPieceCuts } from '../piece-drawing/cut-marks.ts';
import { drawLevels } from './levels.ts';
import { drawSurfacePatterns, visibleShapes } from './surface-patterns.ts';
import { drawSectionCoveringFills } from './covering-fills.ts';
import { drawSectionCoveringJoints } from './covering-joints.ts';
import { drawSectionAnnotations } from './annotations.ts';
import { withSectionLabels, type LabeledSection } from '../section-label/section.ts';
import { nearby, occluder, occluderOf, visibleParts, type Occluder } from './occlude.ts';
import { hideMarksBehind, markOccluders, nearestDepths } from './mark-occlusion.ts';
import { linePolygons } from './marked-cut.ts';
import { ringsOf, simplePieces } from './pieces.ts';
import { edgesOf, facesByElement, withoutSmoothSeams } from './smooth-seams.ts';
import type { Section } from './types.ts';
import { drawCutFixtures } from '../ceiling-fixture/section.ts';
import { drawSuspendedDetails } from '../ceiling/section.ts';
import { onCeilingSheet } from '../ceiling/sheet-parts.ts';
import { drawEarthCut } from '../footing/draw-marks.ts';
import { sectionElements, type SectionElements } from './visible.ts';
import { joinSectionCuts } from './joins.ts';
import { withoutInnerLines } from './one-tone.ts';
import { mergedSeams, withoutSeams } from './merged-seams.ts';
import { withoutWallSeams } from './wall-seams.ts';
import { beamCutCrosses } from '../beam/section.ts';
import { stairSteelFills } from '../stair/section.ts';
import { drawStairSectionLabels, stairHiddenIds } from '../stair/section-labels.ts';
import { drawCabinetSectionMarks } from './furniture.ts';
import { drawCabinetSectionDims } from '../cabinet/section-dims.ts';
import { hiddenOnce } from './hidden-once.ts';
import { withoutHiddenLines } from '../line-hide/apply.ts';
import { hiddenByOwnCut } from './hidden-parts.ts';
import { drawingTerrain } from '../terrain/drawing/index.ts';
import { viewDrawingFont, withDrawingFont } from '../style/drawing-font.ts';
import { drawSectionBeamTags } from '../beam/section-tags.ts';
import { ceilingSeams, ceilingWallSeams } from '../slab-roof/section.ts';
import { withoutRoofSeams } from '../roof/plane-seams.ts';
import type { Slab } from '../slab/types.ts';
import { maxOf, minOf, type Vec2 } from '../geometry/index.ts';

/** Čáry řezu z efektu prvku podle podrobnosti – druhy bez vlastních položek; `own` = čára obrysu nábytku. */
function effectLook(g: ResolvedEffect, detail: Detail, own?: Stroke): CutLook {
  const [layers, fine] = [detail !== 'coarse', detail === 'fine'];
  const line = (pen: Stroke['pen']): Stroke => ({ pen, color: g.lineColor, lineType: g.lineType });
  const cut = own ?? line(g.cutPen);
  return {
    outline: cut,
    layer: layers ? line(g.layerPen) : null,
    core: fine ? cut : null,
    seam: null,
    hatch: layers,
    crossHatch: fine,
  };
}

/** Výplně, šrafy a čáry řezaných konstrukcí. */
function drawCut(items: readonly CutItem[], detail: Detail, look: DrawLookup): Primitive[] {
  const out: Primitive[] = [];
  const lineItems: CutLineItem[] = [];
  const linePieces: CutLinePiece[] = [];
  items.forEach((it, item) => {
    const cl = it.look ?? effectLook(it.g, detail, it.cutLine);
    lineItems.push({ elementId: it.elementId, look: cl, hiddenCaps: [] });
    it.pieces.forEach((p, k) => {
      // Pás zateplení v ostění patří do své vrstvy: mezi nimi čára není.
      const body = p.strip ? stripBody(it.pieces, p) : k;
      const layer = body < 0 ? k : body;
      const polygons = p.shapes.flatMap(simplePieces);
      for (const part of linePolygons(p, polygons))
        linePieces.push({
          ...part,
          item,
          layer,
          materialId: p.materialId,
          core: p.core,
          ...(it.outline ? { outline: it.outline } : {}),
        });
      for (const polygon of polygons) {
        if (it.g.fillColor !== null)
          out.push({
            kind: 'fill',
            polygon,
            color: it.g.fillColor,
            transparency: it.g.transparency,
            source: { elementId: it.elementId, role: 'výplň řezu' },
          });
        if (p.crossCut ? cl.crossHatch : cl.hatch)
          out.push(...materialHatch(p.materialId, polygon, it.g, look, it.elementId, p.band));
      }
    });
  });
  return [...out, ...drawCutLines(lineItems, linePieces, CUT_WELD)];
}

/**
 * Pohledové plochy v barvě povrchu z funkce grafiky (fáze: bourání žlutě, nové červeně – jako ve 3D;
 * hlášení uživatele 2026-11-27: rovnoběžná zbouraná stěna za rovinou jinak nemá vlastní čáru). Plocha se
 * zakryje řezanými a bližšími prvky; bez barvy povrchu (výchozí) se nic nevyplní.
 */
export function drawProjectionFills(items: readonly ProjItem[], cut: readonly CutItem[]): Primitive[] {
  const cutRings = cut.flatMap((c) => c.pieces.flatMap((p) => ringsOf(p.shapes)));
  return [...items]
    .sort((a, b) => b.depth - a.depth)
    .flatMap((p) => {
      const color = p.g.effect.surfaceColor;
      if (!color) return [];
      return visibleShapes(p, items, cutRings)
        .flatMap(simplePieces)
        .map((polygon): Primitive => ({
          kind: 'fill',
          polygon,
          color,
          transparency: p.g.effect.surfaceTransparency ?? 0,
          source: { elementId: p.elementId, role: 'pohledová plocha' },
        }));
    });
}

/** Pohledové hrany se zakrytím bližšími plochami. */
/** Spáry pokosů napojených stropů (slab-roof/section.ts). */
const ceilingSeamsOf = (m: Model, slabs: readonly { slab: Slab }[], f: SectionFrame) =>
  slabs.flatMap(({ slab }) => [
    ...(slab.roofJoin ? ceilingSeams(m, slab, f) : []),
    ...ceilingWallSeams(m, slab, f),
  ]);

export function drawProjection(
  items: readonly ProjItem[],
  cut: readonly CutItem[],
  seams: Vec2[][] = [],
  more: readonly Occluder[] = [],
  hiddenOf: ReadonlySet<string> = new Set(),
): Primitive[] {
  const occ: Occluder[] = [
    ...more,
    ...cut.flatMap((c) => c.pieces.map((p) => occluder(`řez:${c.elementId}`, -1, ringsOf(p.shapes)))),
    // Pokos napojeného stropu (slab-roof/section.ts): společná hrana řezu stropu a střechy.
    ...seams.map((r) => occluder('řez:spára', -1, [r])),
    ...items.map(occluderOf),
  ];
  const boxed = (p: ProjItem) => nearby(occluder(p.elementId, p.depth, edgesOf(p)), occ);
  const out: Primitive[] = [];
  const pieces = facesByElement(items);
  for (const p of items) {
    const g = p.g.effect;
    // Vypnuté hrany (wall.view…): prvek se nekreslí, ale dál zakrývá, co je za ním.
    const stroke: Stroke | undefined = p.edge
      ? p.g.item(p.edge)?.stroke
      : { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
    if (!stroke) continue;
    const own = p.face && pieces.get(p.elementId);
    // Zakryté hrany jen u těles celých za rovinou (průřezu se netýkají – vnitřní hrany řezaného ramene ne).
    const hidden =
      hiddenOf.has(p.elementId) && p.depth > 1 ? (p.g.item('section.hiddenEdge')?.stroke ?? null) : null;
    const line = (pts: [Vec2, Vec2], st: Stroke, role: string): Primitive => ({
      kind: 'line',
      points: pts,
      closed: false,
      stroke: st,
      source: { elementId: p.elementId, role },
    });
    const near = boxed(p);
    for (const [a, b] of edgesOf(p)) {
      const seen = visibleParts(a, b, p, near);
      for (const x of withoutSmoothSeams(seen, own)) out.push(line(x, stroke, 'pohledová hrana'));
      if (!hidden) continue;
      const behind = own?.filter((x) => x.depth > 1);
      for (const x of withoutSmoothSeams(hiddenByOwnCut(a, b, p, occ, seen), behind))
        out.push(line(x, hidden, 'zakrytá hrana'));
    }
    out.push(...drawMarks(p, occ, stroke));
  }
  return out;
}

function extent(cut: readonly CutItem[], proj: readonly ProjItem[], length: number) {
  const pts = [
    ...cut.flatMap((c) => c.pieces.flatMap((p) => ringsOf(p.shapes))),
    ...proj.flatMap((p) => ringsOf(p.shapes)),
  ].flat();
  if (!pts.length) return { u0: 0, u1: length, top: null };
  const xs = pts.map((p) => p.x);
  return { u0: minOf(xs), u1: maxOf(xs), top: maxOf(pts.map((p) => p.y)) };
}

/** Popisky schodiště a značky skříní (otevírání dvířek, skryté hrany) – značky za stavbou oříznuté. */
const elementMarks = (
  m: Model,
  s: Section,
  f: SectionFrame,
  log: SkipLog,
  seen: { cut: readonly CutItem[]; proj: readonly ProjItem[]; walls: readonly Occluder[] },
) => [
  ...group(log, 'stair', () => drawStairSectionLabels(m, s, f)),
  ...group(log, 'cabinet', () => {
    const own = new Set(Object.keys(m.cabinets ?? {}));
    const occ = markOccluders(seen.cut, seen.proj, own);
    return hideMarksBehind(drawCabinetSectionMarks(m, s), occ, nearestDepths(seen.proj), seen.walls);
  }),
  ...group(log, 'cabinet', () => drawCabinetSectionDims(m, s, f)),
];

/** Pod pohledovými hranami: barevné pohledové plochy, povrchové šrafy (prkna, cihly, tašky) a spárořez obkladu. */
const underlay = (
  m: Model,
  s: Section,
  f: SectionFrame,
  proj: readonly ProjItem[],
  cut: readonly CutItem[],
  log: SkipLog,
) => [
  ...drawProjectionFills(proj, cut),
  ...drawSectionCoveringFills(m, s, f, proj, cut, log),
  ...drawSurfacePatterns(m, f, proj, cut, s.scale),
  ...drawSectionCoveringJoints(m, s, f, proj, cut, log),
];

/**
 * Kresba řezu / pohledu. Vadný prvek kresbu nezruší (revize 34-1): přeskočí se a je v `skipped`; stěny, které
 * nejde nakreslit, se z výpočtu vyřadí předem (draw-guard/drawable.ts).
 */
export const drawSection = (input: Model, sectionId: Id): Drawing => drawings(input, sectionId).drawing;

/** Popisky oken, dveří a stěn, které kresba řezu ukazuje, a prvky, které je v ní vidět (section-label/). */
export const sectionLabeling = (m: Model, sectionId: Id): Omit<LabeledSection, 'primitives'> =>
  drawings(m, sectionId);

/**
 * Hotové kresby několika posledních řezů (fronta 31-1): kresbu téhož modelu a řezu chce okno řezu, úrovně
 * podlaží, výkres i dotazy AI. Kresba je sdílená, neměnit; chyba (řez neexistuje) se nepamatuje.
 */
const drawings = modelMemo(
  (sectionId: Id) => sectionId,
  (model, sectionId: Id) => {
    countWork('sectionDrawing');
    return buildSection(model, sectionId);
  },
  6,
);

/** Část kresby, na které kóty, popisky a 2D kresba nic nemění (`before` = pod anotacemi, `after` = nad nimi). */
interface Body {
  readonly els: SectionElements;
  readonly frame: SectionFrame;
  readonly cut: readonly CutItem[];
  readonly proj: readonly ProjItem[];
  readonly fills: readonly FillCutItem[];
  readonly ext: ReturnType<typeof extent>;
  readonly before: readonly Primitive[];
  readonly after: readonly Primitive[];
  readonly skipped: { readonly before: readonly SkippedItem[]; readonly after: readonly SkippedItem[] };
}

/** Stavba v řezu; po kótě nebo popisce se nepočítá znovu (drawn-model.ts, test body-work.test.ts). */
const plainBody = sectionMemo((m, s) => buildBody(m, s, false), 'sectionBody');
const ceilingSheetBody = sectionMemo((m, s) => buildBody(m, s, true), 'sectionBody');

/** `sheet` = řez je na výkrese podhledů (záclona, svit LED); je v pohledech, které stavba sama číst nesmí. */
export function buildBody(input: Model, s: Section, sheet: boolean): Body {
  const log = new SkipLog();
  const model = drawableModel(input, log);
  const f = effectiveFrame(model.sectionPresets, s);
  const els = sectionElements(model, s);
  const m = els.model;
  const { cut: cutItems, proj, fills, shading } = sectionItems(m, s, els, f, log);
  // Terén (terrain/drawing): zemina zakryje, co je za ní; bez terénu se nic nemění.
  const ground = s.piece
    ? { cut: cutItems, covers: cutItems, occluders: [], proj, primitives: [] }
    : drawingTerrain(model, s, f, { els, cut: cutItems, proj });
  // V pohledu na fasádu jen to, co stěna celé nezakryje (covered.ts); popisky a rozsah dál znají všechny prvky.
  const walls = s.kind === 'elevation' && !s.piece ? coveringWalls(proj) : [];
  const covered = coveredItems(proj, walls);
  const open = covered.size ? ground.proj.filter((p) => !covered.has(p)) : ground.proj;
  // Kusy spojené (section/joins.ts); zakrývání bere plochu před spojením (bez zdvojené hrany trámu za rovinou).
  const joined = joinSectionCuts(m, cutItems);
  const before = [
    ...underlay(m, s, f, open, ground.covers, log),
    // Uvnitř jedné šedé plochy (Studie) čára není.
    ...withoutInnerLines(m, joined, [
      // Spojený stejný materiál (schodiště × deska): pohledová hrana na společné spáře se nekreslí.
      ...withoutSeams(
        withoutWallSeams(
          m,
          f,
          proj,
          withoutRoofSeams(
            m,
            f,
            proj,
            drawProjection(
              open,
              ground.cut,
              ceilingSeamsOf(m, els.slabs, f),
              [...fillCutOccluders(fills), ...shadingOccluders(shading), ...ground.occluders],
              stairHiddenIds(m, s),
            ),
          ),
        ),
        mergedSeams(m, joined),
      ),
      ...restyleSectionLines(
        m,
        revealLooks(m, s),
        f,
        cutItems.flatMap((x) => x.pieces),
        drawCut(joined, detailOf(model.display, s), drawLookup(model, s)),
      ),
    ]),
    // Okna a dveře proříznuté rovinou (rám, křídla, sklo, parapety) – section/fill-cut.ts.
    ...drawFillCuts(fills),
    ...drawShadingCuts(shading, f),
    ...group(log, 'item', () => visibleAxes(drawDrainAxes(m, s, f), cutItems, proj)),
    ...beamCutCrosses(model, joined),
    ...stairSteelFills(model, joined),
    ...ground.primitives,
    ...group(log, 'footing', () => els.footings.flatMap((x) => drawEarthCut(m, s, x.s, f))),
    ...group(log, 'ceiling', () => drawSuspendedDetails(model, s, els.ceilings, f, sheet)),
    ...group(log, 'electro', () => drawCutFixtures(model, s, f)),
  ];
  const late = new SkipLog();
  const after = [
    ...elementMarks(m, s, f, late, { cut: cutItems, proj, walls }),
    ...group(late, 'beam', () =>
      drawSectionBeamTags(m, s, els.beams, f, new Set([...cutItems, ...proj].map((x) => x.elementId))),
    ),
  ];
  return {
    ...{ els, frame: f, cut: cutItems, proj, fills, before, after },
    ext: extent(cutItems, proj, f.length),
    skipped: { before: log.items, after: late.items },
  };
}

function buildSection(input: Model, sectionId: Id) {
  const s = input.sections[sectionId];
  if (!s) throw new Error(`Řez ${sectionId} neexistuje`);
  const b = (onCeilingSheet(input, s.id) ? ceilingSheetBody : plainBody)(input, s);
  const model = drawableModel(input, new SkipLog());
  const log = new SkipLog();
  b.skipped.before.forEach((x) => log.add(x.kind, x.id, x.reason));
  const g = resolveGraphics(model.display, s, annotationFacts(s.id, 'dimension'));
  const { els, frame, proj, cut, fills } = b;
  const notes = [
    ...(s.piece
      ? drawPieceCuts(model, s).flatMap((x) => x.prims)
      : drawLevels({ ...b.ext, range: s.range, scale: s.scale, g })),
    ...drawSectionAnnotations(model, s, log),
  ];
  b.skipped.after.forEach((x) => log.add(x.kind, x.id, x.reason));
  const { primitives, ...labeling } = withSectionLabels(model, s, { els, frame, proj, cut, fills }, [
    ...b.before,
    ...notes,
    ...b.after,
  ]);
  const font = viewDrawingFont(model.display, s);
  const drawing: Drawing = {
    scale: s.scale,
    primitives: withDrawingFont(hiddenOnce(els.model, primitives, s.scale), font),
    skipped: log.items,
  };
  return { ...labeling, drawing: withoutHiddenLines(drawing, s.hiddenLines) };
}
