// Střešní okno v řezu a pohledu (návrh střešních oken 3.3, E2): rám, křídla a sklo jako konvexní tělesa
// ve sklonu střechy – průřez rovinou řezu a pohledové plochy za ní stejným mechanismem jako schodiště
// (section/convex-solids.ts). Prstenec rámu a křídla se dělí na čtyři konvexní pásy. Nic se neukládá.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ConvexSolid } from '../section/convex-solids.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { FillPrism } from '../window/prisms.ts';
import { roofWindowPrisms, type RoofMap3 as Map3 } from './solids.ts';

/** Konvexní hranol z obrysu (x, z) v hloubce v0–v1. */
function convexPrism(map: Map3, ring: readonly Vec2[], v0: number, v1: number): ConvexSolid {
  const a = ring.map((q) => map(q.x, v0, q.y));
  const b = ring.map((q) => map(q.x, v1, q.y));
  const sides = ring.map((_, i) => {
    const j = (i + 1) % ring.length;
    return [a[i], a[j], b[j], b[i]] as Vec3[];
  });
  return { faces: [a, [...b].reverse(), ...sides] };
}

/** Těleso dílu okna: konvexní hranol, prstenec (rám, křídlo) jako pásy mezi vnějším a vnitřním obrysem. */
function convexParts(map: Map3, p: FillPrism): ConvexSolid[] {
  const inner = p.inner;
  if (!inner) return [convexPrism(map, p.outer, p.v0, p.v1)];
  return p.outer.map((o, i) => {
    const j = (i + 1) % p.outer.length;
    const band = [o, p.outer[j], inner[j], inner[i]] as Vec2[];
    return convexPrism(map, band, p.v0, p.v1);
  });
}

export interface RoofWindowSolid extends ConvexSolid {
  readonly role: FillPrism['role'];
}

/** Konvexní tělesa střešního okna (prázdné bez výplně nebo hostitele). */
export function roofWindowConvex(model: Model, o: SlabOpening): RoofWindowSolid[] {
  const r = roofWindowPrisms(model, o);
  if (!r) return [];
  return r.prisms.flatMap((x) => convexParts(r.map, x).map((s) => ({ ...s, role: x.role })));
}
