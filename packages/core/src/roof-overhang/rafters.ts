// Vrstva „jen krokve“ v přesahu (P4, pokyn uživatele 2026-12-09, docs/navrh-presah-krokve.md): nosná vrstva
// (krokve s TI) končí izolací na hranici přesahu a do přesahu pokračuje jen dřevem krokví. Okap = pás dřeva
// po celé šířce (krokev podélně v řezu, rozhodnutí uživatele), štít = jen krajní krokev u čela přesahu
// (pás šířky krokve), mezi ní a zdí dutina. Díly jsou konvexní (ořez poloprostory), nic se neukládá.
import type { Id } from '../ids/index.ts';
import { basicMaterial } from '../material/named.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { insideEdge, outsideEdge, overhangEdges } from './edges.ts';
import { overhangStrips } from './strips.ts';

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
 * `end` = dutý bedněný okap (hollow.ts): krokve okapu jen k líci fasády, v dutině nejsou.
 */
export function rafterPieces(
  geo: RoofGeometry,
  plane: number,
  offset: number,
  width: number,
  o: { joined?: number | undefined; end?: ((edge: number) => number) | null } = {},
): RafterPiece[] {
  const { eave, gable } = overhangEdges(geo, plane, o.joined);
  const edge = (i: number) => geo.edges[i] as EdgeLine;
  const inside = (is: readonly number[]) => is.map((i) => insideEdge(edge(i), offset));
  const eaves = eave.flatMap((i, k) => {
    const end = o.end?.(i);
    if (end !== undefined && end < offset + 1) return [];
    const stop = end === undefined ? [] : [insideEdge(edge(i), end)];
    return [
      { kind: 'eave' as const, keep: [outsideEdge(edge(i), offset), ...inside(eave.slice(0, k)), ...stop] },
    ];
  });
  const gables = gable.map((i, k) => ({
    kind: 'gable' as const,
    keep: [
      outsideEdge(edge(i), offset),
      gableStrip(edge(i), width),
      ...inside(eave),
      ...inside(gable.slice(0, k)),
    ],
  }));
  // Pás u mezištítu (strips.ts): krajní krokev jen nad nižším křídlem.
  const strips = overhangStrips(geo, plane).map((s) => ({
    kind: 'gable' as const,
    keep: [
      outsideEdge(edge(s.edge), offset),
      gableStrip(edge(s.edge), width),
      ...inside([...eave, ...gable]),
      s.above,
    ],
  }));
  return [...eaves, ...gables, ...strips];
}

/** Šířka krajní krokve: krov střechy s krokvemi (šířka typu krokví), jinak typ střechy, jinak 80 mm. */
export function rafterWidth(model: Model, roof: Roof): number {
  const frame = Object.values(model.roofFrames ?? {}).find((f) => f.roofId === roof.id && f.settings.rafters);
  const fromFrame = frame ? model.beamTypes[frame.settings.rafterTypeId]?.width : undefined;
  return fromFrame ?? model.roofTypes[roof.typeId]?.overhang?.rafterWidth ?? DEFAULT_RAFTER_WIDTH;
}

/**
 * Vrstva krokví: materiál kategorie Dřevo, nebo izolace (vrstva „krokve s tepelnou izolací“). Bez materiálů
 * projektu se bere jako krokve (jen poloha ve skladbě).
 */
export function isRafterLayer(
  materials: Model['materials'] | undefined,
  layer: WallLayer | undefined,
): boolean {
  if (!layer) return false;
  if (!materials) return true;
  const c = materials[layer.materialId]?.category;
  return c === 'Dřevo' || c === 'Izolace';
}

/**
 * Materiál krokví v přesahu: vlastní, jinak materiál vrstvy; Dřevo projektu jen u krokví s izolací (krokve
 * té vrstvy). Nosná vrstva z jiného materiálu ho nemění (fronta-pripominek PR1209-2).
 */
export function rafterMaterial(model: Model, layer: WallLayer | undefined): Id {
  if (!layer) return '';
  const own = layer.overhangMaterialId;
  if (own && model.materials[own]) return own;
  if (model.materials[layer.materialId]?.category !== 'Izolace') return layer.materialId;
  return basicMaterial(model, 'Dřevo', 'wood') ?? layer.materialId;
}
