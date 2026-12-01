// Přesah střechy jen z části skladby (pokyn uživatele 2026-12-01, návrh docs/navrh-presah-strechy.md P1):
// jedna střecha, vrstvy po zónách. Hranice přesahu = svislá rovina nad referenční čárou hrany (vnější líc
// zdi) posunutá o odsazení typu; vrstvy „končí u stěny“ (výchozí nosná vrstva a vše pod ní – krokve s TI,
// parozábrana, SDK) se oříznou na vnitřní straně, ostatní (pojistná HI, kontralatě, latě, krytina) jdou
// do přesahu okapu i štítu. Krokve v přesahu ukáže krov. Nic se neukládá, počítá se z modelu (základ 4).
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { roofLayers } from '../roof/queries.ts';
import { clipPrismAll, type LayerPrism } from '../slab-roof/clip.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import type { LayerOverhang, WallLayer } from '../wall-type/types.ts';

/** Chování vrstvy v přesahu: uložené, jinak podle polohy (nad poslední nosnou vrstvou pokračuje). */
export function layerOverhang(layers: readonly WallLayer[], i: number): LayerOverhang {
  const own = layers[i]?.overhang;
  if (own) return own;
  const core = layers.map((l) => l.function).lastIndexOf('core');
  return core < 0 || i > core ? 'continue' : 'stop';
}

/** Odsazení hranice přesahu typu střechy (mm, + ven). */
export const overhangOffset = (model: Model, roof: Roof): number =>
  model.roofTypes[roof.typeId]?.overhang?.offset ?? 0;

/** Vnitřní strana hranice přesahu u hrany obrysu (n · q ≥ c − odsazení). */
export function insideEdge(e: EdgeLine, offset: number): HalfSpace {
  return { n: { x: e.n.x, y: e.n.y, z: 0 }, k: e.c - offset };
}

/** Vnější strana (přesah). */
export const outsideEdge = (e: EdgeLine, offset: number): HalfSpace => {
  const h = insideEdge(e, offset);
  return { n: { x: -h.n.x, y: -h.n.y, z: 0 }, k: -h.k };
};

const cross = (a: EdgeLine, b: EdgeLine) => a.d.x * b.d.y - a.d.y * b.d.x;

/**
 * Hrany obrysu, za kterými má rovina přesah: vlastní hrana (okap), sousední hrany v konvexních rozích
 * (roh valby – přesah za sousední zdí) a štíty, na které rovina naráží. Úžlabí (vnitřní roh) se nebere.
 */
export function overhangEdges(geo: RoofGeometry, plane: number): { eave: number[]; gable: number[] } {
  // eave[0] = vlastní hrana roviny, další = sousední okapy v konvexních rozích.
  const p = geo.planes.find((q) => q.edge === plane);
  const own = geo.edges[plane];
  if (!p || !own) return { eave: [], gable: [] };
  const n = geo.edges.length;
  const [prev, next] = [(plane + n - 1) % n, (plane + 1) % n];
  const convex = (j: number, before: boolean) => {
    const e = geo.edges[j];
    return !!e && (before ? cross(e, own) : cross(own, e)) > 1e-9;
  };
  const side = [prev, next].filter((j, k) => j !== plane && !geo.edges[j]?.gable && convex(j, k === 0));
  const gable = p.bounds.flatMap((b) => (b.kind === 'gable' ? [b.edge] : []));
  return { eave: [plane, ...side], gable: [...new Set(gable)].filter((g) => !side.includes(g)) };
}

export interface OverhangClip {
  readonly plane: number;
  readonly keep: readonly HalfSpace[];
  readonly stop: ReadonlySet<number>;
}

/**
 * Ořez vrstev „končí u stěny“ po rovinách. Střecha napojená na jinou střechu (vikýř) zatím přesah po zónách
 * nemá – Rozhodl Code (STAV-strechy).
 */
export function overhangClips(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  layers: readonly WallLayer[],
): OverhangClip[] {
  if (roof.joinRoof) return [];
  const stop = new Set(layers.flatMap((_, i) => (layerOverhang(layers, i) === 'stop' ? [i] : [])));
  if (!stop.size || stop.size === layers.length) return [];
  const offset = overhangOffset(model, roof);
  return geo.planes.map((p) => {
    const { eave, gable } = overhangEdges(geo, p.edge);
    const keep = [...eave, ...gable].flatMap((i) => {
      const e = geo.edges[i];
      return e ? [insideEdge(e, offset)] : [];
    });
    return { plane: p.edge, keep, stop };
  });
}

/** Ořízne těleso vrstvy roviny, když vrstva v přesahu končí; null = celé v přesahu. */
export function clipOverhang<T extends LayerPrism & { plane: number; layer: number }>(
  clips: readonly OverhangClip[],
  s: T,
): T | null {
  const c = clips.find((x) => x.plane === s.plane);
  if (!c || !c.stop.has(s.layer)) return s;
  const p = clipPrismAll(s, c.keep);
  return p ? { ...s, ...p } : null;
}

/** Tělesa vrstev po ořezu přesahu (řez, pohled, 3D, IFC); geometrie rovin a napojení stěn bere celé vrstvy. */
export function trimOverhang<T extends LayerPrism & { plane: number; layer: number }>(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  solids: readonly T[],
): T[] {
  const clips = overhangClips(model, roof, geo, roofLayers(model, roof));
  if (!clips.length) return [...solids];
  return solids.flatMap((s) => {
    const c = clipOverhang(clips, s);
    return c ? [c] : [];
  });
}
