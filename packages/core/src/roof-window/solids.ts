// 3D tělesa střešního okna (návrh střešních oken 3.2, 3.3; díly podle skutečnosti – parts.ts, Rozhodl
// Code 49): rám, křídlo, sklo, krycí profily, kování, lemování a vnitřní obložení v rovině střechy. Rám = stavební otvor zmenšený o spáru ze všech stran
// (označení 78/118 je rozměr rámu, STAV-okna-dvere 44). „Vnější líc“ = horní líc rámu, hloubka roste kolmo
// dovnitř střechy; x v pohledu zevnitř (zdola) roste proti ose u po okapu. Počítá se z modelu.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { FillBody, FillPrism } from '../window/prisms.ts';
import { roofHardware } from './hardware.ts';
import { part, type FillPart } from '../window/solids.ts';
import { prism, ring, type FillMap } from '../window/solid-geom.ts';
import { roofPoint, roofWindowFrame, roofWindowType } from './frame.ts';
import { roofWindowLiningParts } from './lining.ts';
import { flashingParts, windowBodyParts } from './parts.ts';

export type RoofMap3 = (x: number, v: number, z: number) => Vec3;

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
  const vTiles = f.wTop - (f.offsets.at(-1) ?? 0);
  return { prisms: [...windowBodyParts(body), ...flashingParts(body, vTiles)], map, body };
}

/** Tělesa střešního okna (prázdné, když otvor nemá výplň nebo hostitele). */
export function roofWindowSolids(model: Model, o: SlabOpening): FillPart[] {
  const r = roofWindowPrisms(model, o);
  if (!r) return [];
  const map: FillMap = (x, v, z) => {
    const q = r.map(x, v, z);
    return [q.x, q.y, q.z];
  };
  const parts = r.prisms.map((x) =>
    part(
      x.role,
      x.color,
      x.inner ? ring(map, x.outer, x.inner, x.v0, x.v1) : prism(map, x.outer, x.v0, x.v1),
      x.opacity,
    ),
  );
  return [...parts, ...roofHardware(r.body, map), ...roofWindowLiningParts(model, o)];
}
