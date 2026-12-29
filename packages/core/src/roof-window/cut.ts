// Otvory střešních oken ve vrstvách střechy (návrh střešních oken 3.2): tělesa vrstev roviny okna se
// prořežou tělesem otvoru (hranol nad rámem, ostění pod ním – body.ts). Stejná tělesa čte 3D, řez i IFC
// (roof/solids.ts roofSolidsCut). Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { cutByPlanes } from '../roof/holes.ts';
import { dot3 } from '../roof/plane3.ts';
import type { RoofSolid } from '../roof/solids.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { coreOutline, roofOpeningBody, type RoofOpeningBody } from './body.ts';
import { roofPoint, roofWindowFrame } from './frame.ts';

/** Otvory kolmo ke střeše hostované střechou `roofId`. */
export const roofNormalOpenings = (model: Model, roofId: Id): SlabOpening[] =>
  allSlabOpenings(model).filter((o) => o.roofPlace && o.hostIds.includes(roofId));

/** Tělesa otvorů kolmo ke střeše. */
export const roofOpeningBodies = (model: Model, roofId: Id): RoofOpeningBody[] =>
  roofNormalOpenings(model, roofId).flatMap((o) => roofOpeningBody(model, o) ?? []);

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

/**
 * Kus vrstvy bez otvoru. Kus, kterým prochází spodní líc rámu (latě), se jím rozdělí: nad ním ho řeže hranol, pod
 * ním ostění (fronta-nalezu-2 SO-1). Poloha se bere ze skutečných bodů kusu – předchozí okno v téže rovině už mohlo
 * vrstvu rozdělit.
 */
function cutPiece<T extends Pick<RoofSolid, 'bottom' | 'top'>>(b: RoofOpeningBody, s: T): T[] {
  const { n, w0 } = b.frame;
  const face = dot3(n, roofPoint(b.frame, 0, 0, w0));
  // Výška bodu nad spodním lícem rámu, kolmo ke střeše.
  const above = (p: Vec3) => dot3(n, p) - face;
  if (!s.top.some((p) => above(p) > 1)) return cutByPlanes(s, b.reveal);
  if (!s.bottom.some((p) => above(p) < -1)) return cutByPlanes(s, b.prism);
  const mid = s.bottom.map((p, i) => {
    const q = s.top[i] as Vec3;
    const [lo, hi] = [above(p), above(q)];
    return lerp3(p, q, hi - lo > 1e-6 ? Math.min(1, Math.max(0, -lo / (hi - lo))) : 0);
  });
  const low = { ...s, top: mid };
  const high = { ...s, bottom: mid };
  const [below, over] = [cutByPlanes(low, b.reveal), cutByPlanes(high, b.prism)];
  // Kus, kterého se otvor netýká, zůstane celý.
  return below[0] === low && over[0] === high ? [s] : [...below, ...over];
}

/** Tělesa vrstev bez otvorů kolmo ke střeše. */
export function cutRoofWindows<T extends Pick<RoofSolid, 'bottom' | 'top' | 'plane'>>(
  model: Model,
  roofId: Id,
  solids: readonly T[],
): T[] {
  let out = [...solids];
  for (const b of roofOpeningBodies(model, roofId))
    out = out.flatMap((s) => (s.plane === b.place.edge ? cutPiece(b, s) : [s]));
  return out;
}

/**
 * Stavební otvory oken roviny `edge` promítnuté kolmo do referenční roviny střechy (půdorys): plocha / cos sklonu
 * = šířka × výška otvoru. Pro výkaz plochy roviny.
 */
export const roofWindowPlaneHoles = (model: Model, roofId: Id, edge: number): Vec2[][] =>
  roofNormalOpenings(model, roofId).flatMap((o) => {
    const [f, p] = [roofWindowFrame(model, o), o.roofPlace];
    if (!f || !p || p.edge !== edge) return [];
    const [s0, s1, t0, t1] = [p.s - p.width / 2, p.s + p.width / 2, p.t, p.t + p.height];
    const at = (s: number, t: number) => roofPoint(f, s, t, 0);
    return [[at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)].map(({ x, y }) => ({ x, y }))];
  });

/** Půdorysné obrysy otvorů kolmo ke střeše v úrovni krokví (výměny, přerušení čar v půdorysu). */
export const roofWindowHoleList = (model: Model, roofId: Id): { opening: SlabOpening; outline: Vec2[] }[] =>
  roofNormalOpenings(model, roofId).flatMap((opening) => {
    const body = roofOpeningBody(model, opening);
    return body ? [{ opening, outline: coreOutline(body) }] : [];
  });

export const roofWindowHoles = (model: Model, roofId: Id): Vec2[][] =>
  roofOpeningBodies(model, roofId).map(coreOutline);
