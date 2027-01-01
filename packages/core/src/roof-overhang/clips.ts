// Přesah střechy jen z části skladby (pokyn uživatele 2026-12-01, návrh docs/navrh-presah-strechy.md P1):
// jedna střecha, vrstvy po zónách. Hranice přesahu = svislá rovina nad referenční čárou hrany (vnější líc
// zdi) posunutá o odsazení typu; vrstvy „končí u stěny“ (výchozí vše pod nosnou – parozábrana, SDK) se oříznou
// na vnitřní straně – nad stěnou připojenou ke střeše na jejím vnitřním líci (walls.ts) –, ostatní (pojistná
// HI, kontralatě, latě, krytina) jdou do přesahu okapu i štítu. Nosná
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
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { Id } from '../ids/index.ts';
export { insideEdge, outsideEdge, overhangEdges, overhangOffset } from './edges.ts';
import { hollowEave } from './hollow.ts';
import { rafterMaterial, rafterPieces, rafterWidth, type RafterPiece } from './rafters.ts';
import { layerOverhang } from './layer-overhang.ts';
import { roofWallJunction } from './walls.ts';
import { readValue } from '../memo/read-value.ts';
import { cutRoofSolids } from '../roof/holes.ts';
import { roofPlateStrips } from '../wall-roof/plate-zone.ts';
import { overhangStrips, slideStrips, stripCuts, type StripCut } from './strips.ts';
import { soffitEnd, wallFacesAtEaves } from './wall-face.ts';
export { layerOverhang } from './layer-overhang.ts';

export interface OverhangClip {
  readonly plane: number;
  readonly keep: readonly HalfSpace[];
  /** Vrstvy „končí u stěny“ pod první vrstvou v přesahu končí na vnitřním líci stěny (walls.ts). */
  readonly inner: ReadonlySet<number>;
  readonly wallKeep: readonly HalfSpace[];
  /** Pásy přesahu u mezištítů: čelo se posune na hranici přesahu / na vnitřní líc stěny. */
  readonly strips: readonly StripCut[];
  readonly wallStrips: readonly StripCut[];
  /** Vrstvy, které v přesahu končí, a vrstvy „jen krokve“ (vnitřek jako končí + díly krokví). */
  readonly stop: ReadonlySet<number>;
  readonly rafters: ReadonlySet<number>;
  readonly pieces: readonly RafterPiece[];
}

const layersWith = (model: Model, layers: readonly WallLayer[], b: LayerOverhang) =>
  new Set(layers.flatMap((_, i) => (layerOverhang(layers, i, model.materials) === b ? [i] : [])));

/**
 * Ořez vrstev „končí u stěny“ a „jen krokve“ po rovinách. U střechy napojené na jinou střechu (vikýř) platí na všech
 * hranách kromě napojené.
 */
export function overhangClips(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  layers: readonly WallLayer[],
): OverhangClip[] {
  const stop = layersWith(model, layers, 'stop');
  const hollow = !!hollowEave(model, roof);
  const rafters = layersWith(model, layers, 'rafters');
  // V dutině okapu krokve nejsou, ani když nosná vrstva jinak do přesahu pokračuje celá.
  if (hollow)
    for (const i of layersWith(model, layers, 'continue'))
      if (layers[i]?.function === 'core' && i < layers.length - 1) rafters.add(i);
  if ((!stop.size && !rafters.size) || stop.size === layers.length) return [];
  const offset = overhangOffset(model, roof);
  const joined = roof.joinRoof?.edge;
  const width = rafterWidth(model, roof);
  const j = roofWallJunction(model, roof);
  const inner = new Set(j ? layers.flatMap((_, i) => (i < j.first ? [i] : [])) : []);
  const faces = hollow ? wallFacesAtEaves(model, roof) : null;
  const end = faces && ((edge: number) => soffitEnd(faces, edge, offset));
  return geo.planes.map((p) => {
    const { eave, gable } = overhangEdges(geo, p.edge, joined);
    const edges = [...eave, ...gable].flatMap((i) => (geo.edges[i] ? [[i, geo.edges[i]] as const] : []));
    const keep = edges.map(([, e]) => insideEdge(e, offset));
    const wallKeep = edges.map(([i, e]) => wallFace(e, offset, j?.inner.get(i)));
    const pieces = rafters.size ? rafterPieces(geo, p.edge, offset, width, { joined, end }) : [];
    const band = overhangStrips(geo, p.edge);
    const strips = stripCuts(geo, band, (_, e) => insideEdge(e, offset).k);
    const wallStrips = stripCuts(geo, band, (i, e) => wallFace(e, offset, j?.inner.get(i)).k);
    return { plane: p.edge, keep, inner, wallKeep, strips, wallStrips, stop, rafters, pieces };
  });
}

/** Hranice vrstvy „končí u stěny“: vnitřní líc stěny pod hranou (`depth` od ref. čáry), bez stěny hranice přesahu. */
function wallFace(e: EdgeLine, offset: number, depth: number | undefined): HalfSpace {
  const h = insideEdge(e, offset);
  return depth === undefined ? h : { ...h, k: Math.max(h.k, e.c + depth) };
}

/** Ořízne těleso vrstvy roviny podle chování v přesahu; prázdné = celé v přesahu a končí. */
export function clipOverhang<T extends LayerPrism & { plane: number; layer: number; materialId: Id }>(
  clips: readonly OverhangClip[],
  s: T,
  material: (layer: number) => Id = () => s.materialId,
): T[] {
  const c = clips.find((x) => x.plane === s.plane);
  if (!c || (!c.stop.has(s.layer) && !c.rafters.has(s.layer))) return [s];
  const atWall = c.inner.has(s.layer);
  const cuts = atWall ? c.wallStrips : c.strips;
  const body = cuts.length ? { bottom: slideStrips(s.bottom, cuts), top: slideStrips(s.top, cuts) } : s;
  const inner = clipPrismAll(body, atWall ? c.wallKeep : c.keep);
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
  const out = solids.flatMap((s) => clipOverhang(clips, s, mat));
  const j = roofWallJunction(model, roof);
  // Izolace zdi pod pozednicí jde až pod bednění: krokev v přesahu začne před ní (wall-roof/plate-zone.ts).
  const strips = j ? readValue(model, `plateStrips/${roof.id}`, (m) => roofPlateStrips(m, roof)) : [];
  if (!strips.length) return out;
  return out.flatMap((s) => (s.layer === j?.first ? cutRoofSolids([s], strips) : [s]));
}
