// Části napojeného stropu podle rovin střechy (revize 2026-12-24 RV-71). Pod sedlem, valbou i pultem stačí ořezat
// strop všemi rovinami najednou: nad stropem leží vždy ta nejnižší. Střecha s úžlabím (dům do L nebo do T) taková
// není – prodloužená rovina jednoho křídla by uřízla druhé. Strop se proto rozdělí půdorysem rovin a každou část
// ořezává její rovina a ty, které s ní tvoří nároží nebo hřeben.
import { insideRing } from '../covering/clip-line.ts';
import {
  clipRect,
  difference,
  intersectPolys,
  planePolygon,
  unionRings,
  type PlanePolygon,
} from '../covering/polygon.ts';
import { ringLength, snapRing } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { signedArea, slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { clipPrismExactAll } from './clip.ts';
import { blockedParts, reaches, withoutBlocked, type Stretch } from './extent.ts';
import type { RoofJoint } from './joint.ts';
import { stretchedOutline } from './stretch.ts';
import { planeZ, roofGeometry, type RoofGeometry, type RoofPlane } from '../roof/planes.ts';
import { findRoof } from '../roof/queries.ts';
import { distToSegment } from '../roof-frame/spec.ts';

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

/** Půdorys roviny střechy (index hrany obrysu). */
interface Region {
  readonly edge: number;
  readonly outline: readonly Vec2[];
  /** Pokračování roviny za štítem. */
  readonly strips: readonly (readonly Vec2[])[];
}

/** O kolik smí rovina ležet níž, než se bere jako jiné křídlo střechy (mm). */
const TOL = 1;

/** Neuřízne rovina `other` nic, co patří pod rovinu `own`? (nároží, hřeben – ne úžlabí) */
const convexWith = (g: RoofGeometry, own: number, other: number, area: readonly PlanePolygon[]): boolean =>
  area.every((p) => p.outer.every((q) => planeZ(g, other, q) >= planeZ(g, own, q) - TOL));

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
function reached(
  outline: readonly Vec2[],
  joints: readonly RoofJoint[],
): { area: PlanePolygon[]; parts: Stretch[] } {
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
  const area = unionRings(
    [pts, ...strips, ...corners].map((r) => snapRing(signedArea(r) < 0 ? [...r].reverse() : r)),
  );
  const parts = pts.flatMap((p, i): Stretch[] => {
    const down = outward(p, at(i + 1));
    const long = Math.hypot(move[i]?.x ?? 0, move[i]?.y ?? 0) > 1;
    return long
      ? [strips[i], corners[i], corners[(i + 1) % n]].map((ring) => ({ ring: ring ?? [], down }))
      : [];
  });
  return { area, parts: parts.filter((q) => Math.abs(signedArea(q.ring)) > 1) };
}

/** Část konvexního i nekonvexního obrysu, kde je g ≥ 0. */
function clip(ring: readonly Vec2[], g: (p: Vec2) => number): Vec2[] {
  return ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length] as Vec2;
    const [a, b] = [g(p), g(q)];
    const t = a / (a - b);
    const cut = a >= 0 !== b >= 0 ? [{ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }] : [];
    return a >= 0 ? [p, ...cut] : cut;
  });
}

/** Celý obrys prodloužený ke střeše: jen po stěnu, sousední strop a obrys střechy (extent.ts). */
function wholeOutline(
  model: Model,
  slab: Slab,
  joints: readonly RoofJoint[],
  roof: readonly (readonly Vec2[])[],
): readonly Vec2[] {
  const full = stretchedOutline(slab.outline, joints);
  const parts = joints.map((j): Stretch => {
    const max = Math.max(...slab.outline.map((p) => p.x * j.down.x + p.y * j.down.y));
    return { ring: clip(full, (p) => p.x * j.down.x + p.y * j.down.y - max), down: j.down };
  });
  const blocked = blockedParts(
    model,
    slab,
    parts.filter((p) => p.ring.length >= 3),
    roof,
    joints,
  );
  // Skutečné líce stropu po pokosu: když překážka leží až za nimi, prodloužení platí beze změny.
  const { bottom, top } = slabLevels(model, slab);
  const at = (z: number) => full.map((p) => ({ ...p, z }));
  const body = clipPrismExactAll(
    { bottom: at(bottom), top: at(top) },
    joints.map((j) => j.slabKeep),
  );
  const faces = body.flatMap((p) => [p.bottom, p.top]).flatMap(planePolygon);
  if (!faces.some((p) => reaches([p], blocked))) return full;
  return withoutBlocked(planePolygon(full), blocked, slab.outline)[0]?.outer ?? slab.outline;
}

/** Daleko za střechou (mm). */
const FAR = 1e5;

/** Pásy za štítem: rovina tam pokračuje rovnoběžně s okapem. */
function gableStrips(p: RoofPlane, outline: readonly Vec2[]): Vec2[][] {
  return outline.flatMap((a, i) => {
    const edge = p.bounds[i];
    if (edge?.kind !== 'gable' || edge.abut) return [];
    const b = outline[(i + 1) % outline.length] as Vec2;
    const o = outward(a, b);
    const far = (q: Vec2) => ({ x: q.x + o.x * FAR, y: q.y + o.y * FAR });
    return [[a, far(a), far(b), b]];
  });
}

type Part = readonly [Region, readonly PlanePolygon[]];

/** Plocha za okapem po trojúhelnících: každý patří k nejbližší rovině. */
function nearest(area: readonly PlanePolygon[], regions: readonly Region[]): Part[] {
  return area.flatMap((p) => {
    const pts = [p.outer, ...p.holes].flat();
    return triangulateShape(p.outer, p.holes).map((t): Part => {
      const tri = t.map((i) => pts[i] as Vec2);
      const mid = tri.reduce((a, q) => ({ x: a.x + q.x / 3, y: a.y + q.y / 3 }), { x: 0, y: 0 });
      const far = ({ outline: o }: Region) =>
        Math.min(...o.map((a, i) => distToSegment(mid, a, o[(i + 1) % o.length] as Vec2)));
      return [regions.reduce((a, b) => (far(b) < far(a) ? b : a)), [{ outer: tri, holes: [] }]];
    });
  });
}

/**
 * Strop mimo půdorys střechy: za štítem rovina pokračuje, za okapem ho ořezává nejbližší rovina. Proužky vzniklé
 * zaokrouhlením (pod 1 mm) se vynechají.
 */
function outside(outline: readonly PlanePolygon[], regions: readonly Region[]): Part[] {
  const wide = (p: PlanePolygon) => Math.abs(signedArea(p.outer)) > ringLength(p.outer) / 2;
  const minus = (a: readonly PlanePolygon[], cut: readonly (readonly Vec2[])[]) =>
    difference(a, cut).filter(wide);
  const rest = minus(
    outline,
    regions.map((r) => r.outline),
  );
  if (!rest.length) return [];
  const beside = regions.flatMap((r) => r.strips.map((s): Part => [r, clipRect(rest, s).filter(wide)]));
  return [
    ...beside,
    ...nearest(
      minus(
        rest,
        regions.flatMap((r) => r.strips),
      ),
      regions,
    ),
  ];
}

/** Půdorys stropu pro uložený prvek modelu jen jednou (kreslí ho řez, 3D, střecha i výkaz). */
export const ceilingPlan = (model: Model, slab: Slab, joints: readonly RoofJoint[]): CeilingPlan =>
  model.elements[slab.id] === slab ? planById(model, slab.id, joints) : computePlan(model, slab, joints);

const planById = modelMemo(
  (id: Id, _joints: readonly RoofJoint[]) => id,
  (model, id, joints) => computePlan(model, model.elements[id] as Slab, joints),
  40,
);

/** Rozdělení půdorysu stropu podle rovin; bez úžlabí jediná část ořezaná všemi rovinami. */
function computePlan(model: Model, slab: Slab, joints: readonly RoofJoint[]): CeilingPlan {
  const whole = (outline: readonly Vec2[] = slab.outline): CeilingPlan => ({
    split: false,
    zones: [{ polygons: [{ outer: outline, holes: [] }], joints }],
  });
  const roof = findRoof(model, slab.roofJoin?.roofId);
  if (!joints.length || !roof) return whole();
  const geo = roofGeometry(model, roof);
  const regions = geo.planes.map((p) => {
    const o = snapRing(p.polygon);
    return { edge: p.edge, outline: o, strips: gableStrips(p, o) };
  });
  // Roviny, které v ploše pod rovinou `r` neuříznou nic, co pod ni patří (i rovina, ke které strop napojený není).
  const cutting = (r: Region, area: readonly PlanePolygon[]) =>
    joints.filter((j) => j.plane === r.edge || convexWith(geo, r.edge, j.plane, area));
  const outline = planePolygon(slab.outline);
  const own = regions.map((r) => intersectPolys(outline, planePolygon(r.outline)));
  const roofPlan = regions.map((r) => r.outline);
  if (regions.every((r, i) => cutting(r, own[i] ?? []).length === joints.length))
    return whole(wholeOutline(model, slab, joints, roofPlan));
  const wide = reached(slab.outline, joints);
  const blocked = blockedParts(model, slab, wide.parts, roofPlan, joints);
  const area = reaches(wide.area, blocked) ? withoutBlocked(wide.area, blocked, slab.outline) : wide.area;
  const joined = new Set(joints.map((j) => j.plane));
  const under = regions.map((r, i): CeilingZone => {
    const polygons = joined.has(r.edge) ? intersectPolys(area, planePolygon(r.outline)) : (own[i] ?? []);
    return { polygons, joints: cutting(r, polygons) };
  });
  const over = outside(outline, regions).map(([r, polygons]): CeilingZone => ({
    polygons,
    joints: cutting(r, polygons),
  }));
  return { split: true, zones: [...under, ...over].filter((z) => z.polygons.length) };
}

/** Části půdorysu bez otvorů (řez). */
export const withoutHoles = (z: CeilingZone, holes: readonly (readonly Vec2[])[]): CeilingZone => ({
  ...z,
  polygons: difference(z.polygons, holes),
});
