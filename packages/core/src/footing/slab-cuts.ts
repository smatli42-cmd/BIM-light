// Co základy vyříznou z desky, kterou procházejí (návrh základů 3.7): štěrk, podsyp i beton desky končí u líce pasu,
// průnik se počítá jen u pasu. Stejně nosnou desku vyřízne patka schodiště. Jeden výpočet pro 3D, výkaz desek i základů, výkop a IFC (základ 4); řez má totéž
// pravidlo ve sloupci `sectionJoin` tabulky druhů.
import { difference, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { slabLevels } from '../slab/geometry.ts';
import { isStructural, type Slab } from '../slab/types.ts';
import { foundation } from './foundation.ts';
import { groundPads, type GroundPad } from './stair-pads.ts';
import { cleanRing, snapRing } from './rings.ts';

/** Výřez základu v desce: obrys a výšky (mm nad ±0,000). */
export interface FootingSlabCut {
  readonly shape: PlanePolygon;
  readonly bottom: number;
  readonly top: number;
}

/** Část desky se stejným půdorysem od `z0` do `z1`. */
export interface SlabPart {
  readonly z0: number;
  readonly z1: number;
  readonly polygons: readonly PlanePolygon[];
}

const EPS = 0.01;

/** Patky schodiště, které nosnou desku vyříznou (skladba podlahy na nich leží). */
export const stairPadsIn = (m: Model, slab: Slab): GroundPad[] =>
  isStructural(slab) && slab.variant.kind === 'main'
    ? groundPads(m).filter((p) => canJoinStatus(p.status, slab.status))
    : [];

/** Čím základy desku vyříznou; bouraný základ novou desku ne (a naopak). */
export function footingSlabCuts(m: Model, slab: Slab): FootingSlabCut[] {
  const lv = slabLevels(m, slab);
  const own = foundation(m)
    .filter((s) => s.footing.variant.kind === 'main' && canJoinStatus(s.footing.status, slab.status))
    .flatMap((s) => s.bodies)
    .flatMap((b) => b.shape.map((shape) => ({ shape, bottom: b.z0, top: b.z1 })));
  const stairs = stairPadsIn(m, slab).map((p) => ({
    shape: { outer: p.outline, holes: [] },
    bottom: p.bottom,
    top: p.top,
  }));
  return [...own, ...stairs].filter((c) => c.top > lv.bottom && c.bottom < lv.top);
}

/** Deska s půdorysem `plan` po výškách bez základů; bez základů je to jedna část. */
export function slabPartsOverFootings(
  m: Model,
  slab: Slab,
  plan: readonly PlanePolygon[],
  range: { readonly bottom: number; readonly top: number } = slabLevels(m, slab),
): SlabPart[] {
  const { bottom, top } = range;
  const cuts = footingSlabCuts(m, slab);
  const inner = cuts.flatMap((c) => [c.bottom, c.top]).filter((v) => v > bottom + EPS && v < top - EPS);
  const zs = [...new Set([bottom, ...inner, top])].sort((a, b) => a - b);
  return zs.slice(1).flatMap((z1, i): SlabPart[] => {
    const z0 = zs[i] as number;
    const at = cuts.filter((c) => c.bottom <= z0 + EPS && c.top >= z1 - EPS);
    const polygons = at.length
      ? difference(
          plan,
          at.map((c) => c.shape.outer),
        )
      : plan;
    return polygons.length ? [{ z0, z1, polygons }] : [];
  });
}

const partsVolume = (parts: readonly SlabPart[]): number =>
  parts.reduce((v, p) => v + polygonsArea(p.polygons) * (p.z1 - p.z0), 0);

/** Objem, který z desky s půdorysem `plan` zabraly základy (mm³). */
export function footingVolumeInSlab(m: Model, slab: Slab, plan: readonly PlanePolygon[]): number {
  const { bottom, top } = slabLevels(m, slab);
  return polygonsArea(plan) * (top - bottom) - partsVolume(slabPartsOverFootings(m, slab, plan));
}

/** Objem vrstvy desky mezi výškami `bottom` a `top` bez základů, které jí procházejí (m³). */
export function slabLayerVolume(m: Model, slab: Slab, bottom: number, top: number): number {
  const plan = [{ outer: cleanRing(snapRing(slab.outline)), holes: slab.holes ?? [] }];
  return partsVolume(slabPartsOverFootings(m, slab, plan, { bottom, top })) / 1e9;
}
