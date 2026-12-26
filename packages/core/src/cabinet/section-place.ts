// Kde těleso skříně na výkrese řezu nebo pohledu leží: rozsah po výkrese, výškově a hloubka za rovinou.
import type { Vec2 } from '../geometry/index.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { CabinetSolid } from './solids.ts';

/** Bod v souřadnicích výkresu: u a hloubka za rovinou svého úseku (zalomený řez má úseky v různé hloubce). */
export function at(f: SectionFrame, p: Vec2): { u: number; d: number } {
  const { u, d } = toFrame(f, p);
  const part = f.parts.find((x) => u >= x.u0 - 0.5 && u <= x.u1 + 0.5) ?? f.parts[0];
  return { u, d: d - (part?.d0 ?? 0) };
}

/** Obdélník tělesa na výkrese (u, z) a jeho hloubka za rovinou (nejbližší a nejvzdálenější bod). */
export function onSheet(f: SectionFrame, x: CabinetSolid) {
  const pts = x.faces.flat();
  const us = pts.map((p) => at(f, p).u);
  const ds = pts.map((p) => at(f, p).d);
  const zs = pts.map((p) => p.z);
  return {
    u0: Math.min(...us),
    u1: Math.max(...us),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
    near: Math.min(...ds),
    far: Math.max(...ds),
  };
}
type SheetPlace = ReturnType<typeof onSheet>;

export const inFront = (f: SectionFrame, b: SheetPlace) => b.near >= -0.5 && b.near <= f.depth;
