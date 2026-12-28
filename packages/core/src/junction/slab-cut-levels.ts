// Výřezy stěn v desce po výškách (fronta R1225-2): deska přes hranici soklu a hlavního pásu stěny má v každém
// úseku tloušťky jiné výřezy. Jeden zdroj pro řez, výkaz a IFC (3D čte výšky výřezů přímo).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { slabCutsByWalls, type PlanCut } from './slab-wall.ts';

/** Úsek tloušťky desky se stejnými výřezy (mm nad ±0,000). */
export interface SlabCutLevel {
  readonly z0: number;
  readonly z1: number;
  readonly footprints: readonly (readonly Vec2[])[];
}

const EPS = 0.01;

/** Úseky tloušťky desky zdola; `keep` vybere výřezy, které se počítají. Bez pásů stěn je úsek jeden. */
export function slabCutLevels(
  m: Model,
  slab: Slab,
  keep: (c: PlanCut) => boolean = () => true,
): SlabCutLevel[] {
  const { bottom, top } = slabLevels(m, slab);
  const cuts = slabCutsByWalls(m, slab.id).filter(keep);
  const inner = cuts.flatMap((c) => [c.bottom, c.top]).filter((z) => z > bottom + EPS && z < top - EPS);
  const zs = [...new Set([bottom, ...inner, top])].sort((a, b) => a - b);
  return zs.slice(1).map((z1, i) => {
    const z0 = zs[i] as number;
    const at = cuts.filter((c) => c.bottom <= z0 + EPS && c.top >= z1 - EPS);
    return { z0, z1, footprints: at.map((c) => c.footprint) };
  });
}
