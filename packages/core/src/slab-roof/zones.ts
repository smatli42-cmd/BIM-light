// Části napojeného stropu podle rovin střechy (revize 2026-12-24 RV-71). Pod sedlem, valbou i pultem stačí ořezat
// strop všemi rovinami najednou: nad stropem leží vždy ta nejnižší. Střecha s úžlabím (dům do L nebo do T) taková
// není – prodloužená rovina jednoho křídla by uřízla druhé. Strop se proto rozdělí půdorysem rovin a každou část
// ořezává její rovina a ty, které s ní tvoří nároží nebo hřeben.
import type { Vec3 } from '../covering/frame.ts';
import { insideRing } from '../covering/clip-line.ts';
import {
  difference,
  intersectPolys,
  planePolygon,
  unionRings,
  type PlanePolygon,
} from '../covering/polygon.ts';
import { snapRing } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import type { RoofJoint } from './joint.ts';
import { stretchedOutline } from './stretch.ts';
import { roofGeometry } from '../roof/planes.ts';
import { findRoof } from '../roof/queries.ts';

/** Část půdorysu stropu a roviny, které ji ořezávají. */
export interface CeilingZone {
  readonly polygons: readonly PlanePolygon[];
  readonly joints: readonly RoofJoint[];
}

/** Půdorys stropu: celý (`zones` má jedinou část), nebo rozdělený podle rovin. */
export interface CeilingPlan {
  readonly split: boolean;
  readonly zones: readonly CeilingZone[];
}

const flat = (pts: readonly Vec3[]): Vec2[] => pts.map((p) => ({ x: p.x, y: p.y }));
/** O kolik smí rovina ležet níž, než se bere jako jiné křídlo střechy (mm). */
const TOL = 1;

/** Výška referenční roviny střechy v bodě půdorysu. */
const zAt = (j: RoofJoint, q: Vec2) => (j.face.k - j.face.n.x * q.x - j.face.n.y * q.y) / j.face.n.z;

/** Neuřízne rovina `other` nic, co patří pod rovinu `own`? (nároží, hřeben – ne úžlabí) */
const convexWith = (own: RoofJoint, other: RoofJoint, area: readonly PlanePolygon[]): boolean =>
  area.every((p) => p.outer.every((q) => zAt(other, q) >= zAt(own, q) - TOL));

/** Vnější normála hrany a → b obrysu proti směru hodin. */
function outward(a: Vec2, b: Vec2): Vec2 {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.y - a.y) / l, y: -(b.x - a.x) / l };
}

/** O kolik se hrana posune k okapu své roviny; 0 = hrana s okapem žádné roviny neběží rovnoběžně. */
function reachOf(a: Vec2, b: Vec2, joints: readonly RoofJoint[]): number {
  const n = outward(a, b);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const same = joints.filter((j) => j.down.x * n.x + j.down.y * n.y > 0.9999);
  const own = same.find((j) => insideRing(mid, j.region)) ?? same[0];
  return own ? Math.max(0, own.reach - (mid.x * own.down.x + mid.y * own.down.y)) : 0;
}

/** Obrys prodloužený k okapům po hranách (křídla do L mají okap i uvnitř rohu, kam celý obrys nesahá). */
function reached(outline: readonly Vec2[], joints: readonly RoofJoint[]): PlanePolygon[] {
  const pts = signedArea(outline) < 0 ? [...outline].reverse() : outline;
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n] as Vec2;
  const move = pts.map((p, i) => {
    const d = reachOf(p, at(i + 1), joints);
    const o = outward(p, at(i + 1));
    return { x: o.x * d, y: o.y * d };
  });
  const by = (p: Vec2, ...v: (Vec2 | undefined)[]) =>
    v.reduce<Vec2>((q, w) => ({ x: q.x + (w?.x ?? 0), y: q.y + (w?.y ?? 0) }), p);
  const strips = pts.map((p, i) => [p, by(p, move[i]), by(at(i + 1), move[i]), at(i + 1)]);
  // Vypuklý roh mezi dvěma posunutými hranami; ve vnitřním rohu se pásy překryjí samy.
  const corners = pts.map((p, i) => {
    const before = move[(i + n - 1) % n];
    return [p, by(p, before), by(p, before, move[i]), by(p, move[i])];
  });
  return unionRings(
    [pts, ...strips, ...corners].map((r) => snapRing(signedArea(r) < 0 ? [...r].reverse() : r)),
  );
}

/** Rozdělení půdorysu stropu podle rovin; bez úžlabí jediná část ořezaná všemi rovinami. */
export function ceilingPlan(model: Model, slab: Slab, joints: readonly RoofJoint[]): CeilingPlan {
  const whole = (): CeilingPlan => ({
    split: false,
    zones: [{ polygons: [{ outer: stretchedOutline(slab.outline, joints), holes: [] }], joints }],
  });
  const roof = findRoof(model, slab.roofJoin?.roofId);
  if (joints.length < 2 || !roof) return whole();
  const own = joints.map((j) => intersectPolys(planePolygon(slab.outline), planePolygon(j.region)));
  const valley = joints.some((j, i) => joints.some((o) => o !== j && !convexWith(j, o, own[i] ?? [])));
  if (!valley) return whole();
  const area = reached(slab.outline, joints);
  const zones = joints.map((j): CeilingZone => {
    const polygons = intersectPolys(area, planePolygon(snapRing(j.region)));
    return { polygons, joints: joints.filter((o) => o === j || convexWith(j, o, polygons)) };
  });
  // Rovina, ke které strop napojený není, ho neořezává.
  const used = new Set(joints.map((j) => j.plane));
  const free = roofGeometry(model, roof).planes.filter((p) => !used.has(p.edge));
  const rest = free.map((p): CeilingZone => ({
    polygons: intersectPolys(planePolygon(slab.outline), planePolygon(snapRing(flat(p.polygon)))),
    joints: [],
  }));
  return { split: true, zones: [...zones, ...rest].filter((z) => z.polygons.length) };
}

/** Části půdorysu bez otvorů (řez). */
export const withoutHoles = (z: CeilingZone, holes: readonly (readonly Vec2[])[]): CeilingZone => ({
  ...z,
  polygons: difference(z.polygons, holes),
});
