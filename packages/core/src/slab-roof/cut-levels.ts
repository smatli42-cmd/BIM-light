// Vrstva stropu rozdělená po výšce podle výřezů stěn, které do ní sahají jen zčásti (junction/ceiling-wall.ts).
import { unionNear } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { PlanCut } from '../junction/slab-wall.ts';

/** Úsek tloušťky vrstvy a půdorysy stěn, které v něm jsou. */
export interface CutLevel {
  readonly from: number;
  readonly to: number;
  readonly rings: readonly (readonly Vec2[])[];
}

/** Bližší výšky jsou jen zaokrouhlení (mm). */
const EPS = 0.5;

/** Půdorys jedné stěny: vrstvy na sebe přesně navazují, slité mezi sebou nenechají třísku (kruhová stěna zůstane po nich). */
function wallRings(cuts: readonly PlanCut[], id: Id): (readonly Vec2[])[] {
  const own = cuts.filter((c) => c.by === id).map((c) => c.footprint);
  const one = own.length > 1 ? unionNear(own) : [];
  return one.length && one.every((p) => !p.holes.length) ? one.map((p) => p.outer) : own;
}

/** Úseky mezi výškami z0 a z1; bez stěn jediný. */
export function cutLevels(cuts: readonly PlanCut[], z0: number, z1: number): CutLevel[] {
  const own = cuts.filter((c) => c.bottom < z1 - EPS && c.top > z0 + EPS);
  if (!own.length) return [{ from: z0, to: z1, rings: [] }];
  const inner = own.flatMap((c) => [c.bottom, c.top]).filter((z) => z > z0 + EPS && z < z1 - EPS);
  const zs = [z0, ...inner.sort((a, b) => a - b), z1].filter((z, i, l) => !i || z - (l[i - 1] ?? 0) > EPS);
  return zs.slice(1).map((to, i) => {
    const from = zs[i] as number;
    const at = own.filter((c) => c.bottom <= from + EPS && c.top >= to - EPS);
    return { from, to, rings: [...new Set(at.map((c) => c.by))].flatMap((id) => wallRings(at, id)) };
  });
}
