// Výška stěny a jejích vrstev (plán stěn Z3): spodek a vršek z vazby na podlaží, výškové pásy typu
// a prodloužení vrstev nahoře a dole (omítka pod strop, sokl pod podlahu). Jen výpočet, nic se neukládá.
import { resolveHeight, type ResolvedHeight } from '../model/height.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { sameData } from '../solids-3d/same-data.ts';
import { builtModel } from '../wall/built-model.ts';
import type { Wall, WallLayer } from '../wall/types.ts';
import { wallBase, wallTop } from './base-slab.ts';
import { wallRoofTopRange } from '../wall-roof/attach.ts';

export interface LayerHeight {
  readonly layer: WallLayer;
  /** Pořadí vrstvy v pásu (od referenční strany). */
  readonly index: number;
  /** Spodek a vršek vrstvy nad ±0,000 (mm), včetně prodloužení. */
  readonly bottom: number;
  readonly top: number;
}

export interface BandHeight {
  /** Spodek a vršek pásu nad ±0,000 (mm), bez prodloužení. */
  readonly bottom: number;
  readonly top: number;
  readonly layers: readonly LayerHeight[];
}

export interface WallHeight extends ResolvedHeight {
  /** Výška stěny (vršek − spodek, mm). */
  readonly height: number;
  /** Pásy, které do výšky stěny zasahují (pás nad vrškem se vynechá). */
  readonly bands: readonly BandHeight[];
  /** Vršek podle výšky stěny bez střechy (mm nad ±0); u stěny bez vazby na střechu = `top`. */
  readonly flatTop: number;
  /** Stěna připojená ke střeše (střechy S3): nejnižší a nejvyšší bod vršku; `top` = nejvyšší. */
  readonly roofTop: { readonly min: number; readonly max: number } | null;
}

/**
 * Spočítá výšku stěny, pásů a vrstev. Prodloužení dole platí pro vrstvy nejspodnějšího pásu,
 * nahoře pro vrstvy pásu, který končí vrškem stěny. Záporné prodloužení vrstvu zkrátí.
 */
export function wallHeight(input: Model, wall: Wall): WallHeight {
  const model = builtModel(input);
  const ofModel = heights(model);
  const hit = ofModel.get(wall);
  if (hit) return hit;
  const h = settled(model, wall, computeHeight(model, wall));
  ofModel.set(wall, h);
  return h;
}

/**
 * Výška vrstvy výškového pásu `band` s prodloužením nahoře a dole; `flatTop` = její vršek mimo střechu
 * (stěna připojená ke střeše, jinak vršek vrstvy). Společné pro řez, 3D, výkaz a IFC.
 */
export function layerLevels(
  h: WallHeight,
  layer: number,
  band = 0,
): { readonly bottom: number; readonly top: number; readonly flatTop: number } {
  const b = h.bands[band];
  const l = b?.layers[layer] ?? b ?? h;
  // Pás, který končí pod vrškem stěny, sahá mimo střechu nejvýš do její výšky bez střechy.
  const flatTop = b && b.top < h.top ? Math.min(l.top, h.flatTop) : l.top - (h.top - h.flatTop);
  return { bottom: l.bottom, top: l.top, flatTop };
}

/** Výšky stěn posledních staveb (podle objektu stěny; jako geometrie stěny, fronta 01-7 a 11-2). */
const heights = modelMemo(
  () => '',
  () => new WeakMap<Wall, WallHeight>(),
);

const last = new WeakMap<Wall, { readonly type: unknown; readonly h: WallHeight }>();

/** Výška, která vyšla stejně jako v předchozím modelu, je týž objekt: navazující výpočty podle ní poznají, že platí. */
function settled(model: Model, wall: Wall, h: WallHeight): WallHeight {
  const type = model.wallTypes[wall.typeId];
  const old = last.get(wall);
  if (old && old.type === type && sameData(old.h, h)) return old.h;
  last.set(wall, { type, h });
  return h;
}

function computeHeight(model: Model, wall: Wall): WallHeight {
  countWork('wallHeight');
  // Vršek ve skladbě podlahy nad nosnou deskou se zkrátí na její horní líc (base-slab.ts).
  const flatTop = wallTop(model, wall);
  const resolved = resolveHeight(model, wall.height);
  // Vršek pod střechou (wall-roof/): pásy sahají do nejvyššího bodu, tvar vršku ořízne až geometrie.
  const roofTop = wallRoofTopRange(model, wall, resolved.bottom, flatTop);
  const h = { ...resolved, top: roofTop ? roofTop.max : flatTop };
  const type = model.wallTypes[wall.typeId];
  const bands: BandHeight[] = [];
  let from = h.bottom;
  for (const band of type?.bands ?? []) {
    if (from >= h.top) break;
    const to = band.height === null ? h.top : Math.min(h.top, from + band.height);
    const first = bands.length === 0;
    const last = to >= h.top;
    const layers = band.layers.map((layer, index) => ({
      layer,
      index,
      bottom: from - (first ? layer.extendBottom : 0),
      top: to + (last ? layer.extendTop : 0),
    }));
    bands.push({ bottom: from, top: to, layers });
    from = to;
  }
  // Stěna na skladbě podlahy sahá k nosné desce (base-slab.ts): prodlouží se jen spodní pás, hranice pásů
  // zůstanou ve stejné výšce.
  const base = wallBase(model, wall);
  const first = bands[0];
  if (base < h.bottom && first)
    bands[0] = {
      ...first,
      bottom: base,
      layers: first.layers.map((l) => ({ ...l, bottom: l.bottom - (h.bottom - base) })),
    };
  const bottom = bands.length ? Math.min(h.bottom, base) : h.bottom;
  return { ...h, bottom, height: h.top - bottom, bands, flatTop, roofTop };
}

/** Vršek zdi i s vrstvami vytaženými nad korunu (izolace, obklad); mm nad ±0. */
export const layeredTop = (h: WallHeight): number =>
  Math.max(h.top, ...(h.bands.at(-1)?.layers ?? []).map((l) => l.top));
