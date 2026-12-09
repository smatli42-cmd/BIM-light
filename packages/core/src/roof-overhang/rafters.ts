// Vrstva „jen krokve“ v přesahu (P4, pokyn uživatele 2026-12-09, docs/navrh-presah-krokve.md): nosná vrstva
// (krokve s TI) končí izolací na hranici přesahu a do přesahu pokračuje jen dřevem krokví. Okap = pás dřeva
// po celé šířce (krokev podélně v řezu, rozhodnutí uživatele), štít = jen krajní krokev u čela přesahu
// (pás šířky krokve), mezi ní a zdí dutina. Díly jsou konvexní (ořez poloprostory), nic se neukládá.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { insideEdge, outsideEdge, overhangEdges } from './edges.ts';

/** Výchozí šířka krajní krokve v přesahu štítu (mm), když střecha nemá krov. */
export const DEFAULT_RAFTER_WIDTH = 80;

export interface RafterPiece {
  readonly kind: 'eave' | 'gable';
  readonly keep: readonly HalfSpace[];
}

/** Pás u čela štítu: n · q ≤ c − přesah + šířka (n míří dovnitř). */
function gableStrip(e: EdgeLine, width: number): HalfSpace {
  return { n: { x: -e.n.x, y: -e.n.y, z: 0 }, k: -(e.c - e.overhang + width) };
}

/**
 * Díly krokví v přesahu roviny `plane`: okap = vně hrany i a uvnitř okapových hran před ní (disjunktní
 * konvexní kusy, roh patří okapu), štít = vně štítu, uvnitř všech okapů a v pásu šířky krokve u čela.
 */
export function rafterPieces(geo: RoofGeometry, plane: number, offset: number, width: number): RafterPiece[] {
  const { eave, gable } = overhangEdges(geo, plane);
  const edge = (i: number) => geo.edges[i] as EdgeLine;
  const inside = (is: readonly number[]) => is.map((i) => insideEdge(edge(i), offset));
  const eaves = eave.map((i, k) => ({
    kind: 'eave' as const,
    keep: [outsideEdge(edge(i), offset), ...inside(eave.slice(0, k))],
  }));
  const gables = gable.map((i, k) => ({
    kind: 'gable' as const,
    keep: [
      outsideEdge(edge(i), offset),
      gableStrip(edge(i), width),
      ...inside(eave),
      ...inside(gable.slice(0, k)),
    ],
  }));
  return [...eaves, ...gables];
}

/** Šířka krajní krokve: krov střechy s krokvemi (šířka typu krokví), jinak typ střechy, jinak 80 mm. */
export function rafterWidth(model: Model, roof: Roof): number {
  const frame = Object.values(model.roofFrames ?? {}).find((f) => f.roofId === roof.id && f.settings.rafters);
  const fromFrame = frame ? model.beamTypes[frame.settings.rafterTypeId]?.width : undefined;
  return fromFrame ?? model.roofTypes[roof.typeId]?.overhang?.rafterWidth ?? DEFAULT_RAFTER_WIDTH;
}

/** Materiál krokví v přesahu: vlastní, jinak materiál vrstvy kategorie Dřevo, jinak Dřevo projektu. */
export function rafterMaterial(model: Model, layer: WallLayer | undefined): Id {
  if (!layer) return '';
  const own = layer.overhangMaterialId;
  if (own && model.materials[own]) return own;
  if (model.materials[layer.materialId]?.category === 'Dřevo') return layer.materialId;
  const wood = Object.values(model.materials).find((m) => m.name === 'Dřevo')?.id;
  return wood ?? layer.materialId;
}
