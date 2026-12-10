// Spodní líc střechy po rovinách (střechy S3): spodní plocha nejspodnější vrstvy skladby každé roviny
// (roof/solids.ts) jako mnohoúhelník v půdorysu + rovina z = a·x + b·y + c. Z něj se dořezávají stěny
// a počítá světlá výška podkroví. Jen výpočet, pamatuje se pro jeden stav modelu.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Vec3 } from '../roof/skeleton.ts';
import { roofSolids } from '../roof/solids.ts';
import { allRoofs, findRoof } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { signedArea } from '../slab/geometry.ts';

/** Rovina z = a·x + b·y + c (mm). */
export interface ZPlane {
  readonly a: number;
  readonly b: number;
  readonly c: number;
}

export interface RoofFace extends ZPlane {
  readonly roofId: Id;
  /** Půdorys spodní plochy roviny (proti směru hodin). */
  readonly polygon: readonly Vec2[];
}

export const zAt = (p: ZPlane, q: Vec2): number => p.a * q.x + p.b * q.y + p.c;
export const flatPlane = (z: number): ZPlane => ({ a: 0, b: 0, c: z });

/** Rovina mnohoúhelníku v prostoru (Newellova normála); svislá plocha → null. */
export function planeOf(pts: readonly Vec3[]): ZPlane | null {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec3;
    nx += (p.y - q.y) * (p.z + q.z);
    ny += (p.z - q.z) * (p.x + q.x);
    nz += (p.x - q.x) * (p.y + q.y);
  });
  if (Math.abs(nz) < 1e-9 * Math.hypot(nx, ny, nz) || !pts.length) return null;
  const n = pts.length;
  const m = pts.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n, z: s.z + p.z / n }), {
    x: 0,
    y: 0,
    z: 0,
  });
  const a = -nx / nz;
  const b = -ny / nz;
  return { a, b, c: m.z - a * m.x - b * m.y };
}

const cache = new WeakMap<Model, Map<string, RoofFace[]>>();

/** Líc střechy po rovinách: spodní líc vrstvy `at` (výchozí nejspodnější), nebo horní líc nejvyšší vrstvy. */
function roofFaces(model: Model, roof: Roof, side: 'bottom' | 'top', at = 0): RoofFace[] {
  let byRoof = cache.get(model);
  if (!byRoof) cache.set(model, (byRoof = new Map()));
  const key = `${roof.id}/${side}/${at}`;
  const hit = byRoof.get(key);
  if (hit) return hit;
  const solids = roofSolids(model, roof);
  const layer = side === 'bottom' ? at : Math.max(0, ...solids.map((x) => x.layer));
  const out: RoofFace[] = [];
  for (const s of solids.filter((x) => x.layer === layer)) {
    const plane = planeOf(s[side]);
    const polygon = s[side].map((p) => ({ x: p.x, y: p.y }));
    if (!plane || Math.abs(signedArea(polygon)) < 1) continue;
    out.push({ roofId: roof.id, polygon: signedArea(polygon) < 0 ? polygon.reverse() : polygon, ...plane });
  }
  byRoof.set(key, out);
  return out;
}

/** Spodní líc střechy po rovinách (mnohoúhelníky se v půdorysu nepřekrývají). */
export const roofUnderside = (model: Model, roof: Roof): RoofFace[] => roofFaces(model, roof, 'bottom');

/**
 * Spodní líc vrstvy `layer` (napojení obvodové stěny – roof-overhang/walls.ts: vrstvy pod ní končí na
 * vnitřním líci stěny, stěna dojde až k ní).
 */
export const roofLayerUnderside = (model: Model, roof: Roof, layer: number): RoofFace[] =>
  roofFaces(model, roof, 'bottom', layer);

/** Horní líc střechy po rovinách (spodek stěny vikýře, Revit „Attach Base“). */
export const roofTopside = (model: Model, roof: Roof): RoofFace[] => roofFaces(model, roof, 'top');

/** Horní líc střechy podle id (neznámá střecha = žádné plochy). */
export const roofTopsideOf = (model: Model, roofId: Id): RoofFace[] => {
  const r = findRoof(model, roofId);
  return r ? roofTopside(model, r) : [];
};

/** Spodní líc střechy podle id (neznámá střecha = žádné plochy). */
export const roofUndersideOf = (model: Model, roofId: Id): RoofFace[] => {
  const r = findRoof(model, roofId);
  return r ? roofUnderside(model, r) : [];
};

/** Spodní líc všech střech budovy daného podlaží. */
export function buildingUnderside(model: Model, storeyId: Id): RoofFace[] {
  const b = model.storeys[storeyId]?.buildingId;
  return allRoofs(model)
    .filter((r) => r.variant.kind === 'main' && model.storeys[r.storeyId]?.buildingId === b)
    .flatMap((r) => roofUnderside(model, r));
}
