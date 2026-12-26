// Náraz výklopu a sklopných dvířek při otevírání (menu nábytku E7): dráha křídla před skříní po vrstvách proti
// sousedním kusům a stěnám. Dvířka s pantem na boku se nehlídají, jako dřív.
import { boxOfPts, type SolidPlan } from '../stair/clash-geom.ts';
import { planHit, type Obstacle } from './fitting-clash.ts';
import { flapOf } from './door-types.ts';
import { boardBox, boxOutline, type CabinetFrame } from './frame.ts';
import type { PartClash } from './part-clash.ts';
import { isSlideWing } from './sliding.ts';
import type { Board, Cabinet } from './types.ts';

const LAYERS = 16;

export const flapsOf = (c: Cabinet): Board[] =>
  c.boards.filter((b) => b.role === 'door' && flapOf(b) && !isSlideWing(b));

/** Čtvrtkruh, kterým křídlo projede, po vodorovných vrstvách od závěsů; dosah vrstvy je největší v ní. */
function sweep(f: CabinetFrame, b: Board): Omit<SolidPlan, 'solid'>[] {
  const k = boardBox(b);
  const top = flapOf(b) === 'top';
  const step = k.dz / LAYERS;
  return Array.from({ length: LAYERS }, (_, i) => {
    const reach = Math.sqrt(Math.max(0, k.dz ** 2 - (i * step) ** 2));
    const hull = boxOutline(f, { ...k, y: k.y - reach, dy: reach });
    const z0 = f.z0 + (top ? k.z + k.dz - (i + 1) * step : k.z + i * step);
    return { hull, box: boxOfPts(hull), z0, z1: z0 + step };
  });
}

/** Za každé křídlo a překážku jedna hláška s největší hloubkou. */
export function flapHits(c: Cabinet, f: CabinetFrame, obstacles: readonly Obstacle[]): PartClash[] {
  return flapsOf(c).flatMap((b) => {
    const layers = sweep(f, b);
    const by = new Map<string, PartClash>();
    for (const o of obstacles)
      for (const p of layers) {
        const h = planHit(p, o, [f.ex, f.ey]);
        const depth = Math.round(h?.depth ?? 0);
        if (!h || (by.get(o.otherId)?.depth ?? 0) >= depth) continue;
        const what = flapOf(b) === 'top' ? 'výklop' : 'sklopná dvířka';
        const message = `${c.mark || c.name}: ${what} ${b.name} při otevírání narazí do ${o.name}`;
        by.set(o.otherId, {
          kind: 'partClash',
          cabinetId: c.id,
          otherId: o.otherId,
          depth,
          at: h.at,
          message,
        });
      }
    return [...by.values()];
  });
}
