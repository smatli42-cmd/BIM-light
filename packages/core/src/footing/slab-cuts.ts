// Co základy vyříznou z desky nad sebou (návrh základů 3.7): štěrk a podsyp končí u líce pasu. Jeden výpočet
// pro 3D, výkaz desek i IFC (základ 4).
import { difference, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { foundation } from './foundation.ts';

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

/** Čím základy vyříznou vrstvu desky z materiálu `materialId` (jen materiál s nižší předností; null = cokoli). */
export function footingSlabCuts(m: Model, slab: Slab, materialId: Id | null): FootingSlabCut[] {
  const lv = slabLevels(m, slab);
  return foundation(m)
    .filter((s) => s.footing.variant.kind === 'main')
    .flatMap((s) => s.bodies)
    .filter((b) => b.z1 > lv.bottom && b.z0 < lv.top)
    .filter((b) => !materialId || joinRank(m, b.part.materialId) > joinRank(m, materialId))
    .flatMap((b) => b.shape.map((shape) => ({ shape, bottom: b.z0, top: b.z1 })));
}

/** Deska s půdorysem `plan` po výškách bez základů; vrstvy, do kterých základ nezasahuje, jsou jedna část. */
export function slabPartsOverFootings(m: Model, slab: Slab, plan: readonly PlanePolygon[]): SlabPart[] {
  const lv = slabLevels(m, slab);
  const whole = [{ z0: lv.bottom, z1: lv.top, polygons: plan }];
  const layers = m.compositions[m.slabTypes[slab.typeId]?.compositionId ?? '']?.layers ?? [];
  if (!footingSlabCuts(m, slab, null).length) return whole;
  const out: SlabPart[] = [];
  let z = lv.bottom;
  for (const layer of layers) {
    const [from, to] = [z, z + layer.thickness];
    z = to;
    const cuts = footingSlabCuts(m, slab, layer.materialId);
    const inner = cuts.flatMap((c) => [c.bottom, c.top]).filter((v) => v > from + EPS && v < to - EPS);
    const zs = [...new Set([from, ...inner, to])].sort((a, b) => a - b);
    for (const [i, z1] of zs.slice(1).entries()) {
      const z0 = zs[i] as number;
      const at = cuts.filter((c) => c.bottom <= z0 + EPS && c.top >= z1 - EPS);
      const polygons = at.length
        ? difference(
            plan,
            at.map((c) => c.shape.outer),
          )
        : plan;
      const last = out.at(-1);
      if (last && last.polygons === plan && polygons === plan) out[out.length - 1] = { ...last, z1 };
      else if (polygons.length) out.push({ z0, z1, polygons });
    }
  }
  return out;
}

/** Objem, který z desky s půdorysem `plan` zabraly základy (mm³). */
export function footingVolumeInSlab(m: Model, slab: Slab, plan: readonly PlanePolygon[]): number {
  const full = polygonsArea(plan);
  return slabPartsOverFootings(m, slab, plan).reduce(
    (v, p) => v - polygonsArea(p.polygons) * (p.z1 - p.z0),
    full * (slabLevels(m, slab).top - slabLevels(m, slab).bottom),
  );
}
