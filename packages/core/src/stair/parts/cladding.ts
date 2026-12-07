// Stupnice a podstupnice (`tread`, `riser`, K2): desky na stupních rovného ramene. Na tělese jsou obkladem
// (hotové hrany na kostře, těleso pod nimi ustoupí – body.ts), na schodnicích samostatnými deskami. Stupnice
// má přesah přes nižší stupeň a může přesahovat do stran; mezi bočními schodnicemi končí na jejich líci.
// Podstupnice stojí na nižší stupnici a sahá pod vyšší; poslední vede k podestě nebo podlaze nad.
import type { StairLanding } from '../layout.ts';
import { slabParts } from '../prism.ts';
import type { StairSolid } from '../solids.ts';
import { box, extrude, type RunCtx } from './frame.ts';
import type { StairRiserPart, StairTreadPart } from './types.ts';

export function treadRun(c: RunCtx, p: StairTreadPart, materialId: string | null): StairSolid[] {
  const n = c.run.index + 1;
  const [l0, l1] = c.lat;
  const out: StairSolid[] = [];
  for (let k = 1; k <= c.run.treads; k++) {
    const top = c.top(k);
    const sec = box(c.edge(k - 1) - p.nosing, c.edge(k) + c.riser, top - p.thickness, top);
    if (sec.length)
      out.push({ faces: extrude(c.run, sec, l0, l1), key: `run:${n}:tread:${k}`, materialId, partId: p.id });
  }
  return out;
}

/**
 * Podstupnice k (1…výšek ramene) na hraně k − 1: od horního líce nižší stupnice (nástup ramene) k spodnímu
 * líci vyšší; poslední k úrovni výstupu ramene (pod pochozí vrstvou podesty, když ji stupnice má).
 */
export function riserRun(
  c: RunCtx,
  p: StairRiserPart,
  materialId: string | null,
  landingTread: number,
): StairSolid[] {
  const n = c.run.index + 1;
  const [l0, l1] = c.lat;
  const out: StairSolid[] = [];
  const count = Math.min(c.run.risers, c.run.treads + 1);
  for (let k = 1; k <= count; k++) {
    const below = c.top(k - 1);
    const above = k <= c.run.treads ? c.top(k) - c.tread : c.run.zEnd - (c.head ? 0 : landingTread);
    const u = c.edge(k - 1);
    const sec = box(u, u + p.thickness, below, above);
    if (sec.length)
      out.push({ faces: extrude(c.run, sec, l0, l1), key: `run:${n}:riser:${k}`, materialId, partId: p.id });
  }
  return out;
}

/** Pochozí vrstva podesty ze stupnice (deska tloušťky stupnice po obrysu podesty). */
export const treadLanding = (
  l: StairLanding,
  i: number,
  p: StairTreadPart,
  materialId: string | null,
): StairSolid[] =>
  slabParts(`landing:${i + 1}:tread`, l.outline, l.z - p.thickness, l.z).map((x) => ({
    ...x,
    materialId,
    partId: p.id,
  }));
