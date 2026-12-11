// 3D tělesa střešního okna (návrh střešních oken 3.2, 3.3): stejné díly jako okno ve stěně (rám, křídla,
// sklo – window/prisms.ts), jen v rovině střechy. Rám = stavební otvor zmenšený o spáru ze všech stran
// (označení 78/118 je rozměr rámu, STAV-okna-dvere 44). „Vnější líc“ = horní líc rámu, hloubka roste kolmo
// dovnitř střechy; x v pohledu zevnitř (zdola) roste proti ose u po okapu. Počítá se z modelu.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { FILL_COLORS, fillPrisms, type FillBody, type FillPrism } from '../window/prisms.ts';
import { part, type FillPart } from '../window/solids.ts';
import { prism, ring, type FillMap } from '../window/solid-geom.ts';
import { roofPoint, roofWindowFrame, roofWindowType } from './frame.ts';

export type RoofMap3 = (x: number, v: number, z: number) => Vec3;

/** Lemování: přesah za stavební otvor po obvodu a výška nad horním lícem rámu (mm). */
export const FLASHING_REACH = 60;
const FLASHING_OVER = 10;

const box = (x0: number, z0: number, x1: number, z1: number) => [
  { x: x0, y: z0 },
  { x: x1, y: z0 },
  { x: x1, y: z1 },
  { x: x0, y: z1 },
];

/** Lemování (oplechování) jako prstenec kolem rámu od horního líce krytiny po horní líc rámu. */
function flashing(body: FillBody, joint: number, depth: number): FillPrism | null {
  if (body.type.roof?.flashing === 'none') return null;
  const e = joint + FLASHING_REACH;
  return {
    role: 'sill',
    color: FILL_COLORS.outerSill,
    opacity: 1,
    outer: box(-e, -e, body.width + e, body.height + e),
    inner: box(0, 0, body.width, body.height),
    v0: -FLASHING_OVER,
    v1: Math.max(depth, 0),
  };
}

/** Díly okna (rám, křídla, sklo) a převod (x, v, z) okna do prostoru; null bez výplně nebo hostitele. */
export function roofWindowPrisms(
  model: Model,
  o: SlabOpening,
): { prisms: FillPrism[]; map: RoofMap3; body: FillBody } | null {
  const f = roofWindowFrame(model, o);
  const type = roofWindowType(model, o);
  const p = o.roofPlace;
  if (!f || !type || !p || !o.fill) return null;
  const j = f.joint;
  const s1 = p.s + p.width / 2 - j;
  const map: RoofMap3 = (x, v, z) => roofPoint(f, s1 - x, p.t + j + z, f.wTop - v);
  const body: FillBody = {
    type,
    fill: o.fill,
    width: p.width - 2 * j,
    height: p.height - 2 * j,
    frameDepth: 0,
  };
  const collar = flashing(body, j, f.wTop - (f.offsets.at(-1) ?? 0));
  return { prisms: [...fillPrisms(body), ...(collar ? [collar] : [])], map, body };
}

/** Tělesa střešního okna (prázdné, když otvor nemá výplň nebo hostitele). */
export function roofWindowSolids(model: Model, o: SlabOpening): FillPart[] {
  const r = roofWindowPrisms(model, o);
  if (!r) return [];
  const map: FillMap = (x, v, z) => {
    const q = r.map(x, v, z);
    return [q.x, q.y, q.z];
  };
  return r.prisms.map((x) =>
    part(
      x.role,
      x.color,
      x.inner ? ring(map, x.outer, x.inner, x.v0, x.v1) : prism(map, x.outer, x.v0, x.v1),
      x.opacity,
    ),
  );
}
