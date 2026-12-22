// Konstrukce proříznuté rovinou řezu (rozhodnutí 19): stěny (přímé i oblouk) a desky po vrstvách skladby
// v souřadnicích výkresu (u, z). Stěna: úseky přímky řezu v obrysu vrstvy po napojení × výška vrstvy, minus
// otvory (parapet, nadpraží; nika jen do své hloubky). Deska: obrys minus ostrovy a otvory v desce × vrstvy
// od spodního líce. Jen výpočet, nic se neukládá.
import { rect, difference, planePolygon, clipRect, type PlanePolygon } from '../covering/polygon.ts';
import type { BandFrame } from '../hatch/band.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingCutters } from '../opening/cutters.ts';
import { openingsOf } from '../opening/geometry.ts';
import { lintelBlocks } from '../window/lintel.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import { mergeLayerPieces, type LayerPiece } from './cut-bands.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { prismCut } from '../wall-roof/section.ts';
import type { Vec2 } from '../geometry/index.ts';
import { lineIntervals, type SectionFrame } from './frame.ts';
import type { SectionRange } from './types.ts';

/** Jedna řezaná vrstva prvku v jednom úseku čáry řezu. */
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
  /** Příčný řez dřevem (trám proříznutý napříč) – kresba s úhlopříčkami (beam/csn.ts). */
  readonly crossCut?: boolean;
  /** Pořadí vrstvy ve skladbě typu (index dat); chybí = díl mimo skladbu (překlad, podbití). */
  readonly layer?: number;
  /** Díl střechy mimo vrstvy: krokev v přesahu, podbití, čelní prkno, žlab (náhled typu, type-cut/). */
  readonly part?: RoofPart;
}

export type RoofPart = 'rafter' | 'soffit' | 'fascia' | 'gutter';

const BIG = 1e7;

/** Ořízne plochy na rozsah výšky řezu. */
export function cropToRange(shapes: PlanePolygon[], range: SectionRange | null): PlanePolygon[] {
  return range ? clipRect(shapes, rect(-BIG, range.bottom, BIG, range.top)) : shapes;
}

/** Výška vrstev stěny jako ve 3D: jeden pás s prodloužením vrstev, jinak celá výška stěny. */
function layerLevels(model: Model, wall: Wall, count: number): { bottom: number; top: number }[] {
  const h = wallHeight(model, wall);
  const band = h.bands.length === 1 ? h.bands[0] : undefined;
  return Array.from({ length: count }, (_, i) => {
    const l = band?.layers[i];
    return l ? { bottom: l.bottom, top: l.top } : { bottom: h.bottom, top: h.top };
  });
}

/** Otvory stěny v řezu: úseky půdorysu otvoru na přímce řezu × výška otvoru. */
function openingRects(model: Model, wall: Wall, f: SectionFrame): Vec2[][] {
  return openingsOf(model, wall.id).flatMap((o) =>
    openingCutters(model, o, wall).flatMap(({ footprint, bottom, top }) =>
      lineIntervals(f, [[...footprint]]).map(([u0, u1]) => rect(u0, bottom, u1, top)),
    ),
  );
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

/** Překlady nad otvory stěny v řezu: obdélník (u, z) a materiál (window/lintel.ts). */
function lintelRects(model: Model, wall: Wall, f: SectionFrame): { r: Vec2[]; materialId: Id }[] {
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

/** Řezané vrstvy stěny z geometrie jednoho výškového pásu (`zs` = výška pásu, null = celá stěna). */
function bandCut(
  model: Model,
  wall: Wall,
  f: SectionFrame,
  range: SectionRange | null,
  band: { geometry: WallGeometry; bottom: number; top: number } | null,
  g: WallGeometry,
): LayerPiece[] {
  const levels = layerLevels(model, wall, g.layers.length);
  const holes = openingRects(model, wall, f);
  const lintels = lintelRects(model, wall, f);
  const h = wallHeight(model, wall);
  return g.layers.flatMap((layer, i) => {
    const { bottom, top } = levels[i] as { bottom: number; top: number };
    // Stěna pod střechou (střechy S3): vršek po rovinách spodního líce střechy.
    const prisms = wallLayerPrisms(model, wall, layer.polygons, bottom, top - (h.top - h.flatTop));
    return lineIntervals(f, layer.polygons).flatMap(([u0, u1]) => {
      // Uložení stropu (junction/slab-wall.ts): deska vyřízne jádro a vrstvy na své straně ve své výšce.
      const slabs = wallLayerSlabCuts(model, wall.id, i).flatMap((c) =>
        lineIntervals(f, [c.footprint]).map(([a, b]) => rect(a, c.bottom, b, c.top)),
      );
      const whole = difference(
        prisms ? prismCut(prisms, f, u0, u1) : planePolygon(rect(u0, bottom, u1, top)),
        [...holes, ...slabs],
      );
      const { body, parts } = splitLintels(whole, lintels);
      const crop = (x: PlanePolygon[]) =>
        cropToRange(band ? clipRect(x, rect(-BIG, band.bottom, BIG, band.top)) : x, range);
      const shapes = crop(body);
      const fn = layer.span.layer.function;
      const core = fn === 'core';
      const out: LayerPiece[] = shapes.length
        ? [
            {
              layer: i,
              piece: {
                elementId: wall.id,
                materialId: layer.span.layer.materialId,
                core,
                fn,
                layer: i,
                shapes,
                band: vertical(u0, bottom, top, u1 - u0),
              },
            },
          ]
        : [];
      for (const x of parts) {
        const s = crop(x.shapes);
        const zs = (lintels[x.k]?.r ?? []).map((q) => q.y);
        const [lb, lt] = [Math.min(...zs), Math.max(...zs)];
        if (s.length)
          out.push({
            layer: g.layers.length + x.k,
            piece: {
              elementId: wall.id,
              materialId: x.materialId,
              core,
              fn,
              shapes: s,
              band: horizontal(u0, u1, lb, lt - lb),
            },
          });
      }
      return out;
    });
  });
}

/**
 * Řezané vrstvy stěny (model = jen viditelné stěny a otvory). Napojení platí jen ve výšce obou stěn
 * (wall/geometry-bands.ts): kousky jedné vrstvy z více výškových pásů se slijí (žádná čára mezi pásy).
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
  const cut = (b: (typeof bands)[number], zs: typeof b | null) =>
    keptLayers(
      bandCut(model, wall, f, range, zs, b.geometry),
      (x) => x.piece.fn ?? 'core',
      scope,
      b.geometry.layers.map((l) => l.span.layer.function),
    );
  if (only) return [...cut(only, null).map((x) => x.piece), ...coping];
  return [...mergeLayerPieces(bands.flatMap((b) => cut(b, b))), ...coping];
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
import { slabCutsByWalls, wallLayerSlabCuts } from '../junction/slab-wall.ts';
import { ceilingCut } from '../slab-roof/section.ts';
import { slopedSlabCut, type SlopedLayerCut } from '../flat-roof/section.ts';
import { copingCut, upturnCut, type ParapetCut } from '../parapet/section.ts';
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
  const joined = slab.roofJoin ? ceilingCut(model, slab, f, range) : null;
  if (joined) return joined;
  const type = model.slabTypes[slab.typeId];
  const comp = type ? model.compositions[type.compositionId] : undefined;
  if (!comp) return [];
  // Stěny, které mají přednost (zateplení přes čelo desky, nosná ŽB stěna u dřevěné desky), desku ořízly.
  const plan = difference(
    slabPlan(model, slab),
    slabCutsByWalls(model, slab.id).map((c) => c.footprint),
  );
  const intervals = lineIntervals(
    f,
    plan.flatMap((p) => [p.outer, ...p.holes]),
  );
  const upturn = parapetPieces(slab.id, upturnCut(model, slab, f), range);
  const sloped = slopedSlabCut(model, slab, f, intervals);
  if (sloped) return [...slopedPieces(slab, comp.layers, sloped, range), ...upturn];
  return [...flatSlabPieces(model, slab, comp.layers, intervals, range), ...upturn];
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
