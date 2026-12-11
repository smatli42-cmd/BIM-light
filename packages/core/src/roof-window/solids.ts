// 3D tělesa střešního okna (návrh střešních oken 3.2, 3.3): stejné díly jako okno ve stěně (rám, křídla,
// sklo – window/prisms.ts), jen v rovině střechy. „Vnější líc“ = horní líc rámu, hloubka roste kolmo dovnitř
// střechy; x v pohledu zevnitř (zdola) roste proti ose u po okapu. Počítá se z modelu, nic se neukládá.
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { fillPrisms } from '../window/prisms.ts';
import { part, type FillPart } from '../window/solids.ts';
import { prism, ring, type FillMap } from '../window/solid-geom.ts';
import { roofPoint, roofWindowFrame, roofWindowType } from './frame.ts';

/** Tělesa střešního okna (prázdné, když otvor nemá výplň nebo hostitele). */
export function roofWindowSolids(model: Model, o: SlabOpening): FillPart[] {
  const f = roofWindowFrame(model, o);
  const type = roofWindowType(model, o);
  const p = o.roofPlace;
  if (!f || !type || !p || !o.fill) return [];
  const s1 = p.s + p.width / 2;
  const map: FillMap = (x, v, z) => {
    const q = roofPoint(f, s1 - x, p.t + z, f.wTop - v);
    return [q.x, q.y, q.z];
  };
  const body = { type, fill: o.fill, width: p.width, height: p.height, frameDepth: 0 };
  return fillPrisms(body).map((x) =>
    part(
      x.role,
      x.color,
      x.inner ? ring(map, x.outer, x.inner, x.v0, x.v1) : prism(map, x.outer, x.v0, x.v1),
      x.opacity,
    ),
  );
}
