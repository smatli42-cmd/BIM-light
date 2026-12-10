// Přesah střechy jen z části skladby (pokyn uživatele 2026-12-01, návrh docs/navrh-presah-strechy.md P1):
// jedna střecha, vrstvy po zónách. Hranice přesahu = svislá rovina nad referenční čárou hrany (vnější líc
// zdi) posunutá o odsazení typu; vrstvy „končí u stěny“ (výchozí vše pod nosnou – parozábrana, SDK) se oříznou
// na vnitřní straně, ostatní (pojistná HI, kontralatě, latě, krytina) jdou do přesahu okapu i štítu. Nosná
// vrstva (krokve s TI) má výchozí „jen krokve“ (P4, pokyn uživatele 2026-12-09, rafters.ts): uvnitř původní
// materiál, v přesahu okapu pás dřeva, u štítu krajní krokev. Nic se neukládá, počítá se z modelu (základ 4).
import type { Model } from '../model/types.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { roofLayers } from '../roof/queries.ts';
import { clipPrismAll, type LayerPrism } from '../slab-roof/clip.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import { insideEdge, overhangEdges, overhangOffset } from './edges.ts';
import type { LayerOverhang, WallLayer } from '../wall-type/types.ts';
import type { Id } from '../ids/index.ts';
export { insideEdge, outsideEdge, overhangEdges, overhangOffset } from './edges.ts';
import { isRafterLayer, rafterMaterial, rafterPieces, rafterWidth, type RafterPiece } from './rafters.ts';

/**
 * Chování vrstvy v přesahu: uložené, jinak podle polohy (nad poslední nosnou vrstvou pokračuje, pod ní
 * končí). Nosná vrstva má „jen krokve“, jen když jsou to krokve (`isRafterLayer`) a nad ní je další vrstva;
 * jinak končí (jednovrstvá skladba se neořezává – fronta-pripominek PR1209-2).
 */
export function layerOverhang(
  layers: readonly WallLayer[],
  i: number,
  materials?: Model['materials'],
): LayerOverhang {
  const own = layers[i]?.overhang;
  // „Jen krokve“ bez vrstvy nad sebou nemá co nést: vrstva jde do přesahu celá.
  const above = i < layers.length - 1;
  if (own) return own === 'rafters' && !above ? 'continue' : own;
  const core = layers.map((l) => l.function).lastIndexOf('core');
  if (core < 0 || i > core) return 'continue';
  const rafters = i === core && above && isRafterLayer(materials, layers[i]);
  return rafters ? 'rafters' : 'stop';
}

export interface OverhangClip {
  readonly plane: number;
  readonly keep: readonly HalfSpace[];
  /** Vrstvy, které v přesahu končí, a vrstvy „jen krokve“ (vnitřek jako končí + díly krokví). */
  readonly stop: ReadonlySet<number>;
  readonly rafters: ReadonlySet<number>;
  readonly pieces: readonly RafterPiece[];
}

const layersWith = (model: Model, layers: readonly WallLayer[], b: LayerOverhang) =>
  new Set(layers.flatMap((_, i) => (layerOverhang(layers, i, model.materials) === b ? [i] : [])));

/**
 * Ořez vrstev „končí u stěny“ a „jen krokve“ po rovinách. Střecha napojená na jinou střechu (vikýř) zatím přesah po zónách
 * nemá – Rozhodl Code (STAV-strechy).
 */
export function overhangClips(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  layers: readonly WallLayer[],
): OverhangClip[] {
  if (roof.joinRoof) return [];
  const stop = layersWith(model, layers, 'stop');
  const rafters = layersWith(model, layers, 'rafters');
  if ((!stop.size && !rafters.size) || stop.size === layers.length) return [];
  const offset = overhangOffset(model, roof);
  const width = rafterWidth(model, roof);
  return geo.planes.map((p) => {
    const { eave, gable } = overhangEdges(geo, p.edge);
    const keep = [...eave, ...gable].flatMap((i) => {
      const e = geo.edges[i];
      return e ? [insideEdge(e, offset)] : [];
    });
    const pieces = rafters.size ? rafterPieces(geo, p.edge, offset, width) : [];
    return { plane: p.edge, keep, stop, rafters, pieces };
  });
}

/** Ořízne těleso vrstvy roviny podle chování v přesahu; prázdné = celé v přesahu a končí. */
export function clipOverhang<T extends LayerPrism & { plane: number; layer: number; materialId: Id }>(
  clips: readonly OverhangClip[],
  s: T,
  material: (layer: number) => Id = () => s.materialId,
): T[] {
  const c = clips.find((x) => x.plane === s.plane);
  if (!c || (!c.stop.has(s.layer) && !c.rafters.has(s.layer))) return [s];
  const inner = clipPrismAll(s, c.keep);
  const out = inner ? [{ ...s, ...inner }] : [];
  if (!c.rafters.has(s.layer)) return out;
  const materialId = material(s.layer);
  return [
    ...out,
    ...c.pieces.flatMap((piece) => {
      const p = clipPrismAll(s, piece.keep);
      return p ? [{ ...s, ...p, materialId, rafter: piece.kind } as T] : [];
    }),
  ];
}

/** Tělesa vrstev po ořezu přesahu (řez, pohled, 3D, IFC); geometrie rovin a napojení stěn bere celé vrstvy. */
export function trimOverhang<T extends LayerPrism & { plane: number; layer: number; materialId: Id }>(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  solids: readonly T[],
): T[] {
  const layers = roofLayers(model, roof);
  const clips = overhangClips(model, roof, geo, layers);
  if (!clips.length) return [...solids];
  const mat = (i: number) => rafterMaterial(model, layers[i]);
  return solids.flatMap((s) => clipOverhang(clips, s, mat));
}
