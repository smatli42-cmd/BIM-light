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
import { loftAt, lofts, loftVolume, type Loft } from './loft.ts';
import { cleanRing, snapRing } from './rings.ts';

/** Výřez základu v desce: obrys (u zkoseného základu dolní a horní) a výšky (mm nad ±0,000). */
export interface FootingSlabCut {
  readonly shape: PlanePolygon;
  readonly upper?: PlanePolygon;
  readonly bottom: number;
  readonly top: number;
}

/** Část desky od `z0` do `z1` s půdorysem `shape`; u zkoseného základu se nahoře rozšíří na `top`. */
export type SlabPart = Loft;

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
    .flatMap((b) =>
      b.shape.map((shape, i): FootingSlabCut => {
        const upper = b.top?.[i];
        return { shape, ...(upper && { upper }), bottom: b.z0, top: b.z1 };
      }),
    );
  const stairs = stairPadsIn(m, slab).map((p) => ({
    shape: { outer: p.outline, holes: [] },
    bottom: p.bottom,
    top: p.top,
  }));
  return [...own, ...stairs].filter((c) => c.top > lv.bottom && c.bottom < lv.top);
}

/** Vnější obrys výřezu ve výšce `z`. */
const cutAt = (c: FootingSlabCut, z: number) =>
  loftAt({ z0: c.bottom, z1: c.top, shape: [c.shape], ...(c.upper && { top: [c.upper] }) }, z)[0]?.outer ??
  [];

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
    if (!at.length) return plan.length ? [{ z0, z1, shape: plan }] : [];
    const left = (z: number) =>
      difference(
        plan,
        at.map((c) => cutAt(c, z)),
      );
    if (at.some((c) => c.upper)) return lofts(z0, z1, left);
    const shape = left(z0);
    return shape.length ? [{ z0, z1, shape }] : [];
  });
}

const partsVolume = (parts: readonly SlabPart[]): number => parts.reduce((v, p) => v + loftVolume(p), 0);

/** Objem, který z desky s půdorysem `plan` zabraly základy (mm³). */
export function footingVolumeInSlab(
  m: Model,
  slab: Slab,
  plan: readonly PlanePolygon[],
  range: { readonly bottom: number; readonly top: number } = slabLevels(m, slab),
): number {
  const whole = polygonsArea(plan) * (range.top - range.bottom);
  return whole - partsVolume(slabPartsOverFootings(m, slab, plan, range));
}

/** Objem vrstvy desky mezi výškami `bottom` a `top` bez základů, které jí procházejí (m³). */
export function slabLayerVolume(m: Model, slab: Slab, bottom: number, top: number): number {
  const plan = [{ outer: cleanRing(snapRing(slab.outline)), holes: slab.holes ?? [] }];
  return partsVolume(slabPartsOverFootings(m, slab, plan, { bottom, top })) / 1e9;
}
