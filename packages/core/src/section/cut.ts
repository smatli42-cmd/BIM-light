// Konstrukce proříznuté rovinou řezu (rozhodnutí 19): stěny (přímé i oblouk) a desky po vrstvách skladby
// v souřadnicích výkresu (u, z). Stěna: úseky přímky řezu v obrysu vrstvy po napojení × výška vrstvy, minus
// otvory (parapet, nadpraží; nika jen do své hloubky). Deska: obrys minus ostrovy a otvory v desce × vrstvy
// od spodního líce. Jen výpočet, nic se neukládá.
import { rect, difference, planePolygon, clipRect, type PlanePolygon } from '../covering/polygon.ts';
import type { BandFrame } from '../hatch/band.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingsInSection } from '../reveal/section.ts';
import { withWraps } from './wrap-pieces.ts';
import { lintelBlocks } from '../window/lintel.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { wallGeometryBands, type WallBandGeometry } from '../wall/geometry-bands.ts';
import { layerGroups, mergeLayerPieces, type LayerPiece } from './cut-bands.ts';
import type { Wall } from '../wall/types.ts';
import { layerLevels, wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { plateFillLayers } from '../wall-roof/plate-fill.ts';
import { prismCut } from '../wall-roof/section.ts';
import type { Vec2 } from '../geometry/index.ts';
import { lineIntervals, type SectionFrame } from './frame.ts';
import type { SectionRange } from './types.ts';

/** Jedna řezaná vrstva prvku v jednom úseku čáry řezu. */
/** Vrstva v jednom výškovém pásu stěny: pořadí, pás a výšky (mm). */
export interface BandPart {
  readonly layer: number;
  readonly bandIndex: number;
  readonly bottom: number;
  readonly top: number;
}

/** Výška slité vrstvy s jednou čarou. */
export interface MarkPart {
  readonly bottom: number;
  readonly top: number;
  readonly mark?: LayerMark;
}

export interface CutPiece {
  readonly elementId: Id;
  readonly materialId: Id;
  /** Nosné jádro skladby (jemná podrobnost: hranice jádra perem řezu). */
  readonly core: boolean;
  /** Funkce vrstvy pro rozsah skladby (layered/scope.ts); chybí = povrch (vytažení hydroizolace). */
  readonly fn?: LayerFunction;
  /** Plochy (u, z), mohou mít díry (otvor uvnitř stěny řezané podélně). */
  readonly shapes: readonly PlanePolygon[];
  /** Kde leží pás vrstvy pro šrafu přes šířku (izolace). */
  readonly band: BandFrame;
  /** Příčný řez dřevem nebo ocelovým profilem – místo šrafy úhlopříčky nebo vyčernění (beam/csn.ts). */
  readonly crossCut?: boolean;
  /** Pořadí vrstvy ve skladbě typu (index dat); chybí = díl mimo skladbu (překlad, podbití). */
  readonly layer?: number;
  /** Pás zateplení v ostění otvoru: vlastní směr šrafy, bez čáry proti vrstvě, ke které patří (O1). */
  readonly strip?: true;
  /** Výškový pás skladby, kterému vrstva patří; chybí = stěna s jedním pásem a ostatní prvky. */
  readonly bandIndex?: number;
  /** Čára vrstvy zvolená ve skladbě (layered/marks.ts); chybí = skladba žádnou nemá. */
  readonly mark?: LayerMark;
  /** Kusy výškových pásů, ze kterých je vrstva slitá (cut-bands.ts); chybí = z jednoho pásu. */
  readonly merged?: readonly BandPart[];
  /** Čára vrstvy po výškách, má-li ji slitá vrstva v každém pásu jinak (marked-cut.ts). */
  readonly markParts?: readonly MarkPart[];
  /** Díl střechy mimo vrstvy: krokev v přesahu, podbití, čelní prkno, žlab (náhled typu, type-cut/). */
  readonly part?: RoofPart;
}

export type RoofPart = 'rafter' | 'soffit' | 'fascia' | 'gutter';

const BIG = 1e7;
/** Pořadí překladů za vrstvami skladby. */
const LINTEL = 1000;
/** Pořadí věnce v nosné vrstvě: s materiálem zdiva pod ním se neslije. */
const RING = 3000;
/** Pořadí výplně kolem pozednice. */
const FILL = 2000;

/** Ořízne plochy na rozsah výšky řezu. */
export function cropToRange(shapes: PlanePolygon[], range: SectionRange | null): PlanePolygon[] {
  return range ? clipRect(shapes, rect(-BIG, range.bottom, BIG, range.top)) : shapes;
}

const vertical = (u: number, z0: number, z1: number, width: number): BandFrame => ({
  path: { kind: 'line', start: { x: u, y: z0 }, end: { x: u, y: z1 } },
  sideA: 0,
  sideB: -width,
  extend: 0,
});

export const horizontal = (u0: number, u1: number, z: number, thickness: number): BandFrame => ({
  path: { kind: 'line', start: { x: u0, y: z }, end: { x: u1, y: z } },
  sideA: 0,
  sideB: thickness,
  extend: 0,
});

/** Obdélník jiného materiálu ve vrstvě: překlad, nebo izolace za kastlíkem stínění (`upright` = šrafa přes šířku). */
interface Insert {
  readonly r: Vec2[];
  readonly materialId: Id;
  readonly upright?: true;
}

/** Překlady nad otvory stěny v řezu: obdélník (u, z) a materiál (window/lintel.ts). */
function lintelRects(model: Model, wall: Wall, f: SectionFrame): Insert[] {
  return lintelBlocks(model, wall).flatMap((b) =>
    lineIntervals(f, [b.footprint]).map(([u0, u1]) => ({
      r: rect(u0, b.bottom, u1, b.top),
      materialId: b.materialId,
    })),
  );
}

/**
 * Vrstva bez překladů a průřezy překladů (překlad nahradí jádro, šrafa svého materiálu; jako další vrstva
 * prvku – hranice mezi překladem a zdivem je hranice vrstvy).
 */
function splitLintels(
  body: PlanePolygon[],
  lintels: readonly { r: Vec2[]; materialId: Id }[],
): { body: PlanePolygon[]; parts: { k: number; shapes: PlanePolygon[]; materialId: Id }[] } {
  if (!lintels.length) return { body, parts: [] };
  const parts = lintels.map((l, k) => ({ k, shapes: clipRect(body, l.r), materialId: l.materialId }));
  return {
    body: difference(
      body,
      lintels.map((l) => l.r),
    ),
    parts: parts.filter((x) => x.shapes.length),
  };
}

type Lintels = readonly Insert[];

/** Průřezy překladů v jedné vrstvě stěny jako kousky řezu. */
function lintelPieces(
  elementId: Id,
  fn: NonNullable<CutPiece['fn']>,
  parts: ReturnType<typeof splitLintels>['parts'],
  lintels: Lintels,
  [u0, u1]: readonly [number, number],
  crop: (x: PlanePolygon[]) => PlanePolygon[],
): LayerPiece[] {
  return parts.flatMap((x) => {
    const shapes = crop(x.shapes);
    if (!shapes.length) return [];
    const zs = (lintels[x.k]?.r ?? []).map((q) => q.y);
    const [lb, lt] = [Math.min(...zs), Math.max(...zs)];
    const us = (lintels[x.k]?.r ?? []).map((q) => q.x);
    const [ua, ub] = [Math.min(...us), Math.max(...us)];
    const band = lintels[x.k]?.upright ? vertical(ua, lb, lt, ub - ua) : horizontal(u0, u1, lb, lt - lb);
    const piece = { elementId, materialId: x.materialId, core: fn === 'core', fn, shapes, band };
    return [{ layer: LINTEL + x.k, piece }];
  });
}

/** Výplň kolem pozednice v řezu (wall-roof/plate-fill.ts) jako další díl za vrstvami. */
function fillPieces(
  model: Model,
  wall: Wall,
  f: SectionFrame,
  b: WallBandGeometry,
  [z0, z1]: readonly [number, number],
  range: SectionRange | null,
  holes: (layer: number) => Vec2[][],
): LayerPiece[] {
  const h = wallHeight(model, wall);
  return plateFillLayers(model, wall, b.geometry, h.bottom, h.flatTop).flatMap(({ layer, span, prisms }) => {
    const all = difference(prismCut(prisms, f), holes(layer));
    const shapes = cropToRange(clipRect(all, rect(-BIG, z0, BIG, z1)), range);
    return shapes.map((shape): LayerPiece => {
      const [us, zs] = [shape.outer.map((q) => q.x), shape.outer.map((q) => q.y)];
      const [u0, u1] = [Math.min(...us), Math.max(...us)];
      const band = vertical(u0, Math.min(...zs), Math.max(...zs), u1 - u0);
      const { materialId } = span.layer;
      const piece = {
        elementId: wall.id,
        materialId,
        core: false,
        fn: 'insulation',
        shapes: [shape],
        band,
      } as const;
      return { layer: FILL + layer, piece };
    });
  });
}

/** Řezané vrstvy stěny z geometrie jednoho výškového úseku `b` (`cropped` = oříznout jeho výškou). */
function bandCut(
  model: Model,
  wall: Wall,
  f: SectionFrame,
  range: SectionRange | null,
  b: WallBandGeometry,
  cropped: boolean,
): LayerPiece[] {
  const g = b.geometry;
  // Většinu stěn rovina neprotíná: otvory, překlady a hranoly pod střechou se pro ně nepočítají.
  const intervals = g.layers.map((layer) => lineIntervals(f, layer.polygons));
  const openings = openingsInSection(b.model, b.wall, f);
  if (!openings.wrapped && intervals.every((x) => !x.length)) return [];
  const lintels = [
    ...lintelRects(model, wall, f),
    ...openings.rear.map((x) => ({ ...x, upright: true as const })),
  ];
  const h = wallHeight(model, wall);
  return g.layers
    .flatMap((layer, i) => {
      const holes = openings.holes(i);
      const { bottom, top, flatTop } = layerLevels(h, i, b.band);
      // Stěna pod střechou (střechy S3): vršek po rovinách spodního líce střechy.
      const prisms = wallLayerPrisms(model, wall, layer.polygons, bottom, flatTop);
      const crop = (x: PlanePolygon[]) =>
        cropToRange(cropped ? clipRect(x, rect(-BIG, b.bottom, BIG, b.top)) : x, range);
      const fn = layer.span.layer.function;
      const ring = !!b.ring && fn === 'core';
      const base = {
        elementId: wall.id,
        materialId: layer.span.layer.materialId,
        core: fn === 'core',
        fn,
        ...(ring ? {} : { layer: i }),
        ...(h.bands.length === 1 ? {} : { bandIndex: b.band }),
      };
      const parts: LayerPiece[] = [];
      const own = (intervals[i] ?? []).flatMap(([u0, u1]): LayerPiece[] => {
        // Uložení stropu (junction/slab-wall.ts): deska vyřízne jádro a vrstvy na své straně ve své výšce.
        const slabs = wallLayerSlabCuts(model, wall.id, i, b.band).flatMap((c) =>
          lineIntervals(f, [c.footprint]).map(([a0, a1]) => rect(a0, c.bottom, a1, c.top)),
        );
        const whole = difference(
          prisms ? prismCut(prisms, f, u0, u1) : planePolygon(rect(u0, bottom, u1, top)),
          [...holes, ...slabs],
        );
        // Překlad končí pod věncem: beton věnce jde nad otvorem bez přerušení, stejně ho počítá výkaz.
        const split = splitLintels(whole, ring ? [] : lintels);
        const shapes = crop(split.body);
        parts.push(...lintelPieces(wall.id, fn, split.parts, lintels, [u0, u1], crop));
        const piece: CutPiece = { ...base, shapes, band: vertical(u0, bottom, top, u1 - u0) };
        return shapes.length ? [{ layer: ring ? RING + i : i, piece }] : [];
      });
      return [...withWraps(i, own, openings.wraps(i), base, crop), ...parts];
    })
    .concat(fillPieces(model, wall, f, b, cropped ? [b.bottom, b.top] : [-BIG, BIG], range, openings.holes));
}

/**
 * Řezané vrstvy stěny (model = jen viditelné stěny a otvory). Napojení platí jen ve výšce obou stěn
 * (wall/geometry-bands.ts): kousky jedné vrstvy z více výškových pásů se slijí (žádná čára mezi pásy); mezi
 * různými skladbami jen vrstva, která pokračuje stejným materiálem (cut-bands.ts).
 * `scope` = rozsah skladby (konstrukční zobrazení), v každém výškovém pásu podle jeho vrstev jako v půdorysu.
 */
export function wallCut(
  model: Model,
  wall: Wall,
  f: SectionFrame,
  range: SectionRange | null,
  scope: LayerScope = 'all',
): CutPiece[] {
  const bands = wallGeometryBands(model, wall);
  const only = bands.length === 1 ? bands[0] : undefined;
  const coping = scope === 'all' ? parapetPieces(wall.id, copingCut(model, wall, f), range) : [];
  const cut = (b: WallBandGeometry, cropped: boolean) =>
    keptLayers(
      bandCut(model, wall, f, range, b, cropped),
      (x) => x.piece.fn ?? 'core',
      scope,
      b.geometry.layers.map((l) => l.span.layer.function),
    );
  if (only) return [...cut(only, false).map((x) => x.piece), ...coping];
  return [
    ...mergeLayerPieces(
      bands.flatMap((b) => cut(b, true)),
      layerGroups(bands),
    ),
    ...coping,
  ];
}

/** Oplechování a vytažení hydroizolace (STAV-plocha-strecha P2) jako řezané vrstvy. */
function parapetPieces(elementId: Id, cuts: readonly ParapetCut[], range: SectionRange | null): CutPiece[] {
  return cuts.flatMap((c) => {
    const shapes = cropToRange(c.shapes, range);
    if (!shapes.length) return [];
    const band = horizontal(c.u0, c.u1, c.z0, c.thickness);
    return [{ elementId, materialId: c.materialId, core: false, shapes, band }];
  });
}

import { slabPlan } from '../slab/plan.ts';
import { slabCutLevels } from '../junction/slab-cut-levels.ts';
import { wallLayerSlabCuts } from '../junction/slab-wall.ts';
import { piecesByLevels } from './slab-levels.ts';
import { ceilingCut } from '../slab-roof/section.ts';
import { isLayeredCeiling } from '../slab-roof/solids.ts';
import { slopedSlabCut, type SlopedLayerCut } from '../flat-roof/section.ts';
import { copingCut, upturnCut, type ParapetCut } from '../parapet/section.ts';
import type { LayerMark } from '../layered/marks.ts';
import { keptLayers, type LayerScope } from '../layered/scope.ts';
import type { LayerFunction, WallLayer } from '../wall-type/types.ts';

/** Vrstvy desky se spádem (plocha-strecha P1): mnohoúhelníky s proměnnou tloušťkou. */
function slopedPieces(
  slab: Slab,
  layers: readonly WallLayer[],
  cuts: readonly SlopedLayerCut[],
  range: SectionRange | null,
): CutPiece[] {
  return cuts.flatMap((c) => {
    const layer = layers[c.layer];
    const shapes = cropToRange(planePolygon(c.polygon), range);
    if (!layer || !shapes.length) return [];
    return [
      {
        elementId: slab.id,
        materialId: layer.materialId,
        core: layer.function === 'core',
        fn: layer.function,
        layer: c.layer,
        shapes,
        band: horizontal(c.u0, c.u1, c.z0, c.thickness),
      },
    ];
  });
}

export { slabPlan };

/** Řezané vrstvy desky (skladba odspodu, horní líc = úroveň podlaží + odsazení). */
export function slabCut(model: Model, slab: Slab, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  // Strop napojený na střechu: vrstvy oříznuté pokosem (slab-roof/section.ts).
  const joined = isLayeredCeiling(model, slab) ? ceilingCut(model, slab, f, range) : null;
  if (joined) return joined;
  const type = model.slabTypes[slab.typeId];
  const comp = type ? model.compositions[type.compositionId] : undefined;
  if (!comp) return [];
  // Stěny, které mají přednost (zateplení přes čelo desky, nosná ŽB stěna u dřevěné desky), desku ořízly.
  const whole = slabPlan(model, slab);
  const pieces = piecesByLevels(slabCutLevels(model, slab), ({ footprints }) => {
    const intervals = lineIntervals(
      f,
      difference(whole, footprints).flatMap((p) => [p.outer, ...p.holes]),
    );
    const sloped = slopedSlabCut(model, slab, f, intervals);
    return sloped
      ? slopedPieces(slab, comp.layers, sloped, range)
      : flatSlabPieces(model, slab, comp.layers, intervals, range);
  });
  return [...pieces, ...parapetPieces(slab.id, upturnCut(model, slab, f), range)];
}

/** Vrstvy rovné desky na úsecích přímky řezu. */
function flatSlabPieces(
  model: Model,
  slab: Slab,
  layers: readonly WallLayer[],
  intervals: readonly [number, number][],
  range: SectionRange | null,
): CutPiece[] {
  let z = slabLevels(model, slab).bottom;
  return layers.flatMap((layer, i) => {
    const z0 = z;
    z += layer.thickness;
    return intervals.flatMap(([u0, u1]) => {
      const shapes = cropToRange(planePolygon(rect(u0, z0, u1, z)), range);
      if (!shapes.length) return [];
      return [
        {
          elementId: slab.id,
          materialId: layer.materialId,
          core: layer.function === 'core',
          fn: layer.function,
          layer: i,
          shapes,
          band: horizontal(u0, u1, z0, layer.thickness),
        },
      ];
    });
  });
}
